#!/usr/bin/env bun
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fullMessage, runBunCheck, type CheckError } from "./lib/bun-check";
import {
  describeFinding,
  settingsFinding,
  settingsJSON,
  settingsSources,
  virtualPathFor,
  virtualSettingsText,
} from "./lib/settings-check";
import { findSource, resolveDraftsRequire, sourceDir } from "./lib/source-tree";

const root = resolve(import.meta.dir, "..");
const fromRoot = (path: string) => relative(root, path);
const scriptsDir = fromRoot(join(sourceDir(root), "Scripts"));
const actionsDir = fromRoot(join(sourceDir(root), "Actions"));
const testsDir = "Library/Tests";
const vendorDir = `${scriptsDir}/vendor`;

const readSource = (file: string) => readFileSync(join(root, file), "utf8");
const filesIn = (dir: string, pattern = "**/*.{js,ts}") => [...new Bun.Glob(`${dir}/${pattern}`).scanSync({ cwd: root })];

type ProjectConfig = { files: string[]; include: string[]; exclude: string[] };
const readConfig = (file: string) => Bun.JSONC.parse(readSource(file)) as ProjectConfig;
const config = readConfig("tsconfig.json");

const isUnder = (dirs: string[], file: string) => dirs.some((dir) => file.startsWith(`${dir}/`));
const isDeclaration = (file: string) => file.endsWith(".d.ts");
const isTest = (file: string) => /-test\.[jt]s$/.test(file);
const isEntry = (file: string) => isUnder([actionsDir], file) || isTest(file);
const isAction = (file: string) => isUnder([actionsDir], file) && !isTest(file);
const isProjectFile = (file: string) => isUnder([scriptsDir, actionsDir, testsDir], file);
const isStrict = (file: string) => file.endsWith(".ts") && isProjectFile(file);

const included = config.include.flatMap((dir) => filesIn(dir)).filter((file) => !isUnder(config.exclude, file));
const configFiles = [...new Set([...config.files, ...included])].sort();
const typeFiles = configFiles.filter(isDeclaration);
const sourceFiles = configFiles.filter((file) => !isDeclaration(file));
const entries = sourceFiles.filter(isEntry);
const libraries = sourceFiles.filter((file) => !isEntry(file));
const thirdPartyFiles = filesIn(vendorDir, "**/*.js").filter((file) => !sourceFiles.includes(file));
const isLibraryFile = (file: string) =>
  isUnder([scriptsDir], file) && !thirdPartyFiles.includes(file) && !isDeclaration(file);

const settingsChecks = settingsSources(root).map((source) => ({
  ...source,
  virtualPath: fromRoot(virtualPathFor(root, source.file)),
  text: virtualSettingsText(settingsJSON(root, source.file), source.type),
}));

const asScript = (text: string) =>
  text.replace(/\brequire(\s*\()/g, "Require$1").replace(/\bmodule\.exports\b/g, "module.Exports");

const copyDir = realpathSync(mkdtempSync(join(tmpdir(), "drafts-typecheck-")));
process.on("exit", () => rmSync(copyDir, { recursive: true, force: true }));

function writeCopy(file: string, text: string) {
  const path = join(copyDir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

for (const file of [...configFiles, ...thirdPartyFiles]) {
  const text = readSource(file);
  writeCopy(file, isProjectFile(file) && !isDeclaration(file) ? asScript(text) : text);
}
settingsChecks.forEach(({ virtualPath, text }) => writeCopy(virtualPath, text));

function requiresOf(file: string): string[] {
  const requests = [...readSource(file).matchAll(/\brequire\(\s*["'`]([^"'`]+)["'`]\s*\)/g)].map((match) => match[1]);
  return requests
    .map((request) => resolveDraftsRequire(request, root) ?? findSource(join(root, dirname(file), request)))
    .filter((target) => target != undefined)
    .map((target) => fromRoot(resolve(target)));
}

function loadedBy(entry: string): string[] {
  const loaded = new Set([entry]);
  for (const file of loaded) requiresOf(file).forEach((target) => loaded.add(target));
  return [...loaded];
}

type Finding = CheckError & { message: string; path?: string; loadedVia?: string };

const asFinding = (error: CheckError, folder: string): Finding => ({
  ...error,
  file: error.file && relative(folder, error.file),
  message: fullMessage(error),
});

const checksThatStopped: string[] = [];

async function check(name: string, files: string[], strict: boolean, threads?: number): Promise<Finding[]> {
  const project = `${name}.json`;
  writeCopy(project, JSON.stringify({ extends: join(root, "tsconfig.json"), compilerOptions: { strict }, files, include: [] }));
  const { errors, stoppedEarly } = await runBunCheck(copyDir, project, threads);
  if (stoppedEarly) checksThatStopped.push(name);
  return errors.map((error) => asFinding(error, copyDir));
}

async function checkEntries(): Promise<Finding[][]> {
  const threads = 2;
  const results: Finding[][] = [];
  const waiting = entries.map((entry, index) => ({ entry, index }));
  const work = async () => {
    for (let next = waiting.shift(); next != undefined; next = waiting.shift()) {
      const { entry, index } = next;
      results[index] = await check(`entry-${index}`, [...typeFiles, ...loadedBy(entry)], isStrict(entry), threads);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.floor(availableParallelism() / threads)) }, work));
  return results;
}

const libraryFiles = [...typeFiles, ...thirdPartyFiles, ...libraries];
const [looseFindings, strictFindings, entryFindings, tooling] = await Promise.all([
  check("loose", libraryFiles, false),
  check("strict", [...libraryFiles, ...settingsChecks.map(({ virtualPath }) => virtualPath)], true),
  checkEntries(),
  runBunCheck(import.meta.dir, "tsconfig.json"),
]);

const isReportedIn = (strict: boolean) => ({ file }: Finding) =>
  file != undefined && isStrict(file) == strict && !thirdPartyFiles.includes(file);

function settingsFindings(): Finding[] {
  return settingsChecks.flatMap(({ file, virtualPath, text }) =>
    strictFindings
      .filter((finding) => finding.file == virtualPath)
      .map((finding) => ({ ...finding, ...settingsFinding(finding, text, file) })),
  );
}

const nameNotFound = [2304, 2552];
const positionOf = ({ file, line, column }: Finding) => `${file}:${line}:${column}`;

function requireFindings(known: Finding[]): Finding[] {
  const seen = new Set(known.filter(({ code }) => nameNotFound.includes(code)).map(positionOf));
  const found: Finding[] = [];
  entries.forEach((entry, index) => {
    if (!isAction(entry)) return;
    for (const finding of entryFindings[index]) {
      if (finding.file == undefined || !isLibraryFile(finding.file) || !nameNotFound.includes(finding.code)) continue;
      if (seen.has(positionOf(finding))) continue;
      seen.add(positionOf(finding));
      found.push({ ...finding, loadedVia: entry });
    }
  });
  return found;
}

function projectFindings(): Finding[] {
  const everything = [...looseFindings, ...strictFindings, ...entryFindings.flat()];
  const withoutFile = new Map(everything.filter(({ file }) => file == undefined).map((finding) => [finding.message, finding]));
  const own = [
    ...withoutFile.values(),
    ...looseFindings.filter(isReportedIn(false)),
    ...strictFindings.filter(isReportedIn(true)),
    ...settingsFindings(),
    ...entries.flatMap((entry, index) => entryFindings[index].filter(({ file }) => file == entry)),
  ];
  return [...own, ...requireFindings(own)];
}

const findings = projectFindings();
const toolingFindings = tooling.errors.map((error) => asFinding(error, root));

type BaselineEntry = { file: string; code: number; message: string; line: string; count: number };

const baselinePath = join(import.meta.dir, "typecheck-baseline.json");
const args = new Set(process.argv.slice(2));

const describe = ({ file = "", path, line, code, message }: Finding) =>
  path == undefined
    ? { file, code, message, line: readSource(file).split("\n")[line - 1]?.trim() ?? "" }
    : { file, code, message: `${path}: ${message}`, line: path };
const keyOf = (entry: Omit<BaselineEntry, "count">) =>
  JSON.stringify([entry.file, entry.code, entry.message, entry.line]);

if (args.has("--update-baseline")) {
  if (checksThatStopped.length > 0) {
    console.error("A syntax error stopped the check early, so the baseline was left alone. Run `bun run typecheck` to see it.");
    process.exit(1);
  }
  const counts = new Map<string, BaselineEntry>();
  for (const finding of findings.filter(({ file }) => file != undefined)) {
    const entry = describe(finding);
    const existing = counts.get(keyOf(entry));
    existing ? existing.count++ : counts.set(keyOf(entry), { ...entry, count: 1 });
  }
  const baseline = [...counts.values()].sort((a, b) => a.file.localeCompare(b.file) || a.code - b.code);
  await Bun.write(baselinePath, JSON.stringify(baseline, null, 2) + "\n");
  console.log(`Wrote ${baseline.length} entries (${findings.length} errors) to ${fromRoot(baselinePath)}`);
  process.exit(0);
}

const remaining = new Map<string, number>();
if (!args.has("--all") && existsSync(baselinePath)) {
  for (const entry of JSON.parse(readFileSync(baselinePath, "utf8")) as BaselineEntry[]) {
    remaining.set(keyOf(entry), (remaining.get(keyOf(entry)) ?? 0) + entry.count);
  }
}

const newFindings = findings.filter((finding) => {
  if (finding.file == undefined) return true;
  const key = keyOf(describe(finding));
  const left = remaining.get(key) ?? 0;
  if (left == 0) return true;
  remaining.set(key, left - 1);
  return false;
});
const baselined = findings.length - newFindings.length;
const reported = [...newFindings, ...toolingFindings];
const stale = [...remaining.values()].reduce((sum, count) => sum + count, 0);

function format({ file, path, line, column, code, message, loadedVia }: Finding): string {
  if (file == undefined) return `error TS${code}: ${message}`;
  if (path != undefined) return `error TS${code}: ${describeFinding({ file, path, code, message })}`;
  return `${file}(${line},${column}): error TS${code}: ${message}${loadedVia == undefined ? "" : ` (loaded by ${loadedVia})`}`;
}
reported.length > 0 && console.log(`${reported.map(format).join("\n")}\n`);

const toolingFiles = readConfig("scripts/tsconfig.json").include.flatMap((pattern) => filesIn("scripts", pattern));
console.log(
  `Checked ${libraries.length} library files, ${entries.length} entry points, ` +
    `${toolingFiles.length} tooling scripts and ${settingsChecks.length} settings sources: ` +
    `${reported.length} error(s) not in the baseline, ${baselined} baselined.`,
);
checksThatStopped.length > 0 && console.log("A syntax error stopped the check early. Fix it and run again to see the other errors.");
stale > 0 &&
  checksThatStopped.length == 0 &&
  console.log(
    `${stale} baselined error(s) no longer occur. Run \`bun run typecheck --update-baseline\` ` +
      "and update docs/reference/typecheck-findings.md.",
  );
process.exit(reported.length > 0 ? 1 : 0);
