import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fullMessage, runBunCheck, type CheckError } from "./bun-check";
import { repoRoot as root } from "./drafts-paths";
import { settingsFinding } from "./settings-check";
import {
  isAction,
  isDeclaration,
  isLibraryFile,
  isProjectFile,
  isStrict,
  libraries,
  loadedBy,
  readSource,
  settingsCopies,
  thirdPartyFiles,
  typeFiles,
  type CheckPlan,
  type SettingsCopy,
} from "./typecheck-files";

export type Finding = CheckError & { message: string; path?: string; loadedVia?: string };
export type TypecheckResult = { findings: Finding[]; toolingFindings: Finding[]; stoppedEarly: boolean };
type EntryFindings = { entry: string; findings: Finding[] };

const threadsPerEntry = 2;
const entriesAtOnce = Math.max(1, Math.floor(availableParallelism() / threadsPerEntry));

const asFinding = (error: CheckError, folder: string): Finding => ({
  ...error,
  file: error.file && relative(folder, error.file),
  message: fullMessage(error),
});

const asScript = (text: string) =>
  text.replace(/\brequire(\s*\()/g, "Require$1").replace(/\bmodule\.exports\b/g, "module.Exports");

const checkedText = (file: string) =>
  isProjectFile(file) && !isDeclaration(file) ? asScript(readSource(file)) : readSource(file);

class ScriptCopy {
  readonly #folder = realpathSync(mkdtempSync(join(tmpdir(), "drafts-typecheck-")));
  readonly #copied = new Set<string>();
  stoppedEarly = false;

  write(file: string, text: string) {
    const path = join(this.#folder, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
    this.#copied.add(file);
  }

  async check(name: string, files: string[], strict: boolean, threads?: number): Promise<Finding[]> {
    files.filter((file) => !this.#copied.has(file)).forEach((file) => this.write(file, checkedText(file)));
    const config = { extends: join(root, "tsconfig.json"), compilerOptions: { strict }, files, include: [] };
    writeFileSync(join(this.#folder, `${name}.json`), JSON.stringify(config));

    const { errors, stoppedEarly } = await runBunCheck(this.#folder, `${name}.json`, threads);
    if (stoppedEarly) this.stoppedEarly = true;
    return errors.map((error) => asFinding(error, this.#folder));
  }

  remove() {
    rmSync(this.#folder, { recursive: true, force: true });
  }
}

// --- Library files and settings ---

const settingsFindings = (strictFindings: Finding[], settings: SettingsCopy[]): Finding[] =>
  settings.flatMap(({ file, virtualPath, text }) =>
    strictFindings
      .filter((finding) => finding.file == virtualPath)
      .map((finding) => ({ ...finding, ...settingsFinding(finding, text, file) })),
  );

async function checkLibrary(copy: ScriptCopy): Promise<Finding[]> {
  const settings = settingsCopies();
  settings.forEach(({ virtualPath, text }) => copy.write(virtualPath, text));
  const files = [...typeFiles, ...thirdPartyFiles, ...libraries];
  const [loose, strict] = await Promise.all([
    copy.check("loose", files, false),
    copy.check("strict", [...files, ...settings.map(({ virtualPath }) => virtualPath)], true),
  ]);

  const isOwn = ({ file }: Finding) => file == undefined || !thirdPartyFiles.includes(file);
  const isStrictFinding = ({ file }: Finding) => file != undefined && isStrict(file);
  return [
    ...loose.filter((finding) => isOwn(finding) && !isStrictFinding(finding)),
    ...strict.filter((finding) => isStrictFinding(finding) || finding.file == undefined),
    ...settingsFindings(strict, settings),
  ];
}

// --- Actions and tests ---

async function checkEntries(copy: ScriptCopy, entries: string[]): Promise<EntryFindings[]> {
  const results: EntryFindings[] = [];
  const waiting = [...entries.entries()];
  const work = async () => {
    for (let next = waiting.shift(); next != undefined; next = waiting.shift()) {
      const [index, entry] = next;
      const files = [...typeFiles, ...loadedBy(entry)];
      results[index] = { entry, findings: await copy.check(`entry-${index}`, files, isStrict(entry), threadsPerEntry) };
    }
  };
  await Promise.all(Array.from({ length: entriesAtOnce }, work));
  return results;
}

const positionOf = ({ file, line, column }: Finding) => `${file}:${line}:${column}`;
const isNameNotFound = ({ code }: Finding) => [2304, 2552].includes(code);
const isMissingInLibrary = (finding: Finding) =>
  finding.file != undefined && isLibraryFile(finding.file) && isNameNotFound(finding);

function missingRequires(results: EntryFindings[], known: Finding[]): Finding[] {
  const found = new Map<string, Finding>();
  const seen = new Set(known.filter(isNameNotFound).map(positionOf));
  for (const { entry, findings } of results.filter(({ entry }) => isAction(entry))) {
    for (const finding of findings.filter(isMissingInLibrary)) {
      const position = positionOf(finding);
      if (!seen.has(position) && !found.has(position)) found.set(position, { ...finding, loadedVia: entry });
    }
  }
  return [...found.values()];
}

// --- The whole check ---

function withoutRepeatedGlobalErrors(findings: Finding[]): Finding[] {
  const seen = new Set<string>();
  return findings.filter(({ file, message }) => {
    if (file != undefined) return true;
    if (seen.has(message)) return false;
    seen.add(message);
    return true;
  });
}

export async function typecheck(plan: CheckPlan): Promise<TypecheckResult> {
  const copy = new ScriptCopy();
  try {
    const [library, results, tooling] = await Promise.all([
      plan.library ? checkLibrary(copy) : [],
      checkEntries(copy, plan.entries),
      plan.tooling ? runBunCheck(join(root, "scripts"), "tsconfig.json") : { errors: [], stoppedEarly: false },
    ]);
    const own = results.flatMap(({ entry, findings }) => findings.filter(({ file }) => file == undefined || file == entry));
    const known = [...library, ...own];
    return {
      findings: withoutRepeatedGlobalErrors([...known, ...missingRequires(results, known)]),
      toolingFindings: tooling.errors.map((error) => asFinding(error, root)),
      stoppedEarly: copy.stoppedEarly,
    };
  } finally {
    copy.remove();
  }
}
