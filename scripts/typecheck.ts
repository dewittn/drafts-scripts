#!/usr/bin/env bun
import ts from "typescript";
import { existsSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import {
  describeFinding,
  settingsFinding,
  settingsJSON,
  settingsSources,
  virtualPathFor,
  virtualSettingsText,
  type SettingsFinding,
} from "./lib/settings-check";
import { findSource, resolveDraftsRequire, sourceDir } from "./lib/source-tree";

const root = resolve(import.meta.dir, "..");
const scriptsDir = join(sourceDir(root), "Scripts");
const actionsDir = join(sourceDir(root), "Actions");
const testsDir = join(root, "Library", "Tests");
const vendorDir = join(scriptsDir, "vendor");

function readConfig(path: string): ts.ParsedCommandLine {
  const parsed = ts.getParsedCommandLineOfConfigFile(path, undefined, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
      throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
    },
  });
  if (!parsed) throw new Error(`Could not read ${path}`);
  return parsed;
}

const config = readConfig(join(root, "tsconfig.json"));

const options = config.options;
const strictOptions: ts.CompilerOptions = { ...options, strict: true };
const typeFiles = config.fileNames.filter((file) => file.endsWith(".d.ts"));
const sourceFiles = config.fileNames.filter((file) => !file.endsWith(".d.ts"));

const isTest = (file: string) => /-test\.[jt]s$/.test(file);
const isEntry = (file: string) => file.startsWith(`${actionsDir}/`) || isTest(file);
const entries = sourceFiles.filter(isEntry);
const libraries = sourceFiles.filter((file) => !isEntry(file));

const thirdPartyFiles = [...new Bun.Glob("**/*.js").scanSync({ cwd: vendorDir, absolute: true })].filter(
  (file) => !sourceFiles.includes(file),
);

const rewrite = (text: string) =>
  text.replace(/\brequire(\s*\()/g, "Require$1").replace(/\bmodule\.exports\b/g, "module.Exports");

const isProjectScript = (file: string) =>
  /\.[jt]s$/.test(file) && !file.endsWith(".d.ts") && [scriptsDir, actionsDir, testsDir].some((dir) => file.startsWith(`${dir}/`));

const isStrict = (file: string) =>
  file.endsWith(".ts") && [scriptsDir, actionsDir, testsDir].some((dir) => file.startsWith(`${dir}/`));
const optionsFor = (file: string) => (isStrict(file) ? strictOptions : options);

const settingsChecks = settingsSources(root).map((source) => ({
  ...source,
  virtualPath: virtualPathFor(root, source.file),
  text: virtualSettingsText(settingsJSON(root, source.file), source.type),
}));
const settingsTexts = new Map(settingsChecks.map((check) => [check.virtualPath, check.text]));

const parsed = new Map<string, ts.SourceFile>();
const host = ts.createCompilerHost(options);
const defaultGetSourceFile = host.getSourceFile;
const defaultFileExists = host.fileExists;
host.fileExists = (fileName) => settingsTexts.has(fileName) || defaultFileExists(fileName);
host.getSourceFile = (fileName, languageVersion, onError, shouldCreate) => {
  const cached = parsed.get(fileName);
  if (cached) return cached;
  const settingsText = settingsTexts.get(fileName);
  if (settingsText != undefined) {
    const settingsFile = ts.createSourceFile(fileName, settingsText, languageVersion, true);
    parsed.set(fileName, settingsFile);
    return settingsFile;
  }
  const sourceFile = isProjectScript(fileName)
    ? ts.createSourceFile(fileName, rewrite(ts.sys.readFile(fileName) ?? ""), languageVersion, true)
    : defaultGetSourceFile(fileName, languageVersion, onError, shouldCreate);
  sourceFile && parsed.set(fileName, sourceFile);
  return sourceFile;
};

function requiresOf(file: string): string[] {
  const text = ts.sys.readFile(file) ?? "";
  const found: string[] = [];
  for (const match of text.matchAll(/\brequire\(\s*["'`]([^"'`]+)["'`]\s*\)/g)) {
    const target = resolveDraftsRequire(match[1], root) ?? findSource(join(dirname(file), match[1]));
    target && found.push(resolve(target));
  }
  return found;
}

function loadedBy(entry: string): string[] {
  const seen = new Set<string>([entry]);
  const pending = [entry];
  while (pending.length > 0) {
    for (const target of requiresOf(pending.pop()!)) {
      if (seen.has(target)) continue;
      seen.add(target);
      pending.push(target);
    }
  }
  return [...seen];
}

const fileDiagnostics = (program: ts.Program, file: string) => {
  const sourceFile = program.getSourceFile(file);
  return sourceFile
    ? [...program.getSyntacticDiagnostics(sourceFile), ...program.getSemanticDiagnostics(sourceFile)]
    : [];
};

const diagnostics: ts.Diagnostic[] = [...ts.getConfigFileParsingDiagnostics(config)];

const libraryRoots = [...typeFiles, ...thirdPartyFiles, ...libraries];
const libraryProgram = ts.createProgram(libraryRoots, options, host);
diagnostics.push(...libraryProgram.getOptionsDiagnostics(), ...libraryProgram.getGlobalDiagnostics());
for (const file of [...typeFiles, ...libraries].filter((file) => !isStrict(file))) {
  diagnostics.push(...fileDiagnostics(libraryProgram, file));
}

const strictFiles = [...typeFiles, ...libraries].filter(isStrict);
const strictProgram = ts.createProgram([...libraryRoots, ...settingsTexts.keys()], strictOptions, host);
for (const file of strictFiles) diagnostics.push(...fileDiagnostics(strictProgram, file));

const settingsFindings = new Map<ts.Diagnostic, SettingsFinding>();
for (const check of settingsChecks) {
  for (const diagnostic of fileDiagnostics(strictProgram, check.virtualPath)) {
    const finding = settingsFinding(diagnostic, check.file);
    const reportable: ts.Diagnostic = {
      category: ts.DiagnosticCategory.Error,
      code: finding.code,
      file: undefined,
      start: undefined,
      length: undefined,
      messageText: describeFinding(finding),
    };
    settingsFindings.set(reportable, finding);
    diagnostics.push(reportable);
  }
}

const nameNotFound = new Set([2304, 2552]);
const isAction = (file: string) => file.startsWith(`${actionsDir}/`) && !isTest(file);
const isLibraryFile = (file: string) =>
  file.startsWith(`${scriptsDir}/`) && !thirdPartyFiles.includes(file) && !file.endsWith(".d.ts");

const positionOf = (diagnostic: ts.Diagnostic) => `${diagnostic.file!.fileName}:${diagnostic.start}`;
const seenNotFound = new Set(diagnostics.filter((d) => d.file && nameNotFound.has(d.code)).map(positionOf));

const loadedVia = new Map<ts.Diagnostic, string>();

function requireCheck(program: ts.Program, action: string) {
  for (const file of program.getRootFileNames().filter(isLibraryFile)) {
    for (const diagnostic of fileDiagnostics(program, file)) {
      if (!nameNotFound.has(diagnostic.code) || seenNotFound.has(positionOf(diagnostic))) continue;
      seenNotFound.add(positionOf(diagnostic));
      loadedVia.set(diagnostic, relative(root, action));
      diagnostics.push(diagnostic);
    }
  }
}

for (const entry of entries.toSorted()) {
  const program = ts.createProgram([...typeFiles, ...loadedBy(entry)], optionsFor(entry), host);
  diagnostics.push(...fileDiagnostics(program, entry));
  isAction(entry) && requireCheck(program, entry);
}

const toolingConfig = readConfig(join(import.meta.dir, "tsconfig.json"));
const toolingDiagnostics = [
  ...ts.getConfigFileParsingDiagnostics(toolingConfig),
  ...ts.getPreEmitDiagnostics(ts.createProgram(toolingConfig.fileNames, toolingConfig.options)),
];

type BaselineEntry = { file: string; code: number; message: string; line: string; count: number };

const baselinePath = join(import.meta.dir, "typecheck-baseline.json");
const args = new Set(process.argv.slice(2));

const describe = (diagnostic: ts.Diagnostic) => {
  const finding = settingsFindings.get(diagnostic);
  if (finding != undefined) {
    return { file: finding.file, code: finding.code, message: `${finding.path}: ${finding.message}`, line: finding.path };
  }
  const file = diagnostic.file!;
  const { line } = file.getLineAndCharacterOfPosition(diagnostic.start ?? 0);
  return {
    file: relative(root, file.fileName),
    code: diagnostic.code,
    message: ts.flattenDiagnosticMessageText(diagnostic.messageText, " "),
    line: (ts.sys.readFile(file.fileName) ?? "").split("\n")[line]?.trim() ?? "",
  };
};
const keyOf = (entry: Omit<BaselineEntry, "count">) =>
  JSON.stringify([entry.file, entry.code, entry.message, entry.line]);

if (args.has("--update-baseline")) {
  const counts = new Map<string, BaselineEntry>();
  for (const diagnostic of diagnostics.filter((d) => d.file || settingsFindings.has(d))) {
    const entry = describe(diagnostic);
    const existing = counts.get(keyOf(entry));
    existing ? existing.count++ : counts.set(keyOf(entry), { ...entry, count: 1 });
  }
  const entries = [...counts.values()].sort((a, b) => a.file.localeCompare(b.file) || a.code - b.code);
  await Bun.write(baselinePath, JSON.stringify(entries, null, 2) + "\n");
  console.log(`Wrote ${entries.length} entries (${diagnostics.length} errors) to ${relative(root, baselinePath)}`);
  process.exit(0);
}

const remaining = new Map<string, number>();
if (!args.has("--all") && existsSync(baselinePath)) {
  for (const entry of JSON.parse(ts.sys.readFile(baselinePath)!) as BaselineEntry[]) {
    remaining.set(keyOf(entry), (remaining.get(keyOf(entry)) ?? 0) + entry.count);
  }
}

const reported = diagnostics.filter((diagnostic) => {
  if (!diagnostic.file && !settingsFindings.has(diagnostic)) return true;
  const key = keyOf(describe(diagnostic));
  const left = remaining.get(key) ?? 0;
  if (left == 0) return true;
  remaining.set(key, left - 1);
  return false;
});
const baselined = diagnostics.length - reported.length;
reported.push(...toolingDiagnostics);
const stale = [...remaining.values()].reduce((sum, count) => sum + count, 0);

const formatHost: ts.FormatDiagnosticsHost = {
  getCanonicalFileName: (file) => file,
  getCurrentDirectory: () => root,
  getNewLine: () => "\n",
};
const format = process.stdout.isTTY ? ts.formatDiagnosticsWithColorAndContext : ts.formatDiagnostics;

const withAction = (diagnostic: ts.Diagnostic): ts.Diagnostic => {
  const action = loadedVia.get(diagnostic);
  if (action == undefined) return diagnostic;
  const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, " ");
  return { ...diagnostic, messageText: `${message} (loaded by ${action})` };
};
reported.length > 0 && console.log(format(reported.map(withAction), formatHost));

console.log(
  `Checked ${libraries.length} library files, ${entries.length} entry points, and ` +
    `${toolingConfig.fileNames.length} tooling scripts, and ${settingsChecks.length} settings sources: ` +
    `${reported.length} error(s) not in the baseline, ${baselined} baselined.`,
);
stale > 0 &&
  console.log(
    `${stale} baselined error(s) no longer occur. Run \`bun run typecheck --update-baseline\` ` +
      "and update docs/reference/typecheck-findings.md.",
  );
process.exit(reported.length > 0 ? 1 : 0);
