import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { repoRoot as root } from "./drafts-paths";
import { settingsJSON, settingsSources, virtualPathFor, virtualSettingsText } from "./settings-check";
import { findSource, resolveDraftsRequire, sourceDir } from "./source-tree";

export const fromRoot = (path: string) => relative(root, path);
const scriptsDir = fromRoot(join(sourceDir(root), "Scripts"));
const actionsDir = fromRoot(join(sourceDir(root), "Actions"));
const testsDir = "Library/Tests";
const vendorDir = `${scriptsDir}/vendor`;

export const readSource = (file: string) => readFileSync(join(root, file), "utf8");
const filesIn = (dir: string, pattern = "**/*.{js,ts}") => [...new Bun.Glob(`${dir}/${pattern}`).scanSync({ cwd: root })];

type ProjectConfig = { files: string[]; include: string[]; exclude: string[] };
const readConfig = (file: string) => Bun.JSONC.parse(readSource(file)) as ProjectConfig;
const config = readConfig("tsconfig.json");

const isUnder = (dirs: string[], file: string) => dirs.some((dir) => file.startsWith(`${dir}/`));
export const isDeclaration = (file: string) => file.endsWith(".d.ts");
const isTest = (file: string) => /-test\.[jt]s$/.test(file);
const isEntry = (file: string) => isUnder([actionsDir], file) || isTest(file);
export const isAction = (file: string) => isUnder([actionsDir], file) && !isTest(file);
export const isProjectFile = (file: string) => isUnder([scriptsDir, actionsDir, testsDir], file);
export const isStrict = (file: string) => file.endsWith(".ts") && isProjectFile(file);

const included = config.include.flatMap((dir) => filesIn(dir)).filter((file) => !isUnder(config.exclude, file));
const configFiles = [...new Set([...config.files, ...included])].sort();
const sourceFiles = configFiles.filter((file) => !isDeclaration(file));
export const typeFiles = configFiles.filter(isDeclaration);
export const entries = sourceFiles.filter(isEntry);
export const libraries = sourceFiles.filter((file) => !isEntry(file));
export const thirdPartyFiles = filesIn(vendorDir, "**/*.js").filter((file) => !sourceFiles.includes(file));
export const toolingFiles = readConfig("scripts/tsconfig.json").include.flatMap((pattern) => filesIn("scripts", pattern));
export const isLibraryFile = (file: string) =>
  isUnder([scriptsDir], file) && !thirdPartyFiles.includes(file) && !isDeclaration(file);

export type SettingsCopy = { file: string; virtualPath: string; text: string };

export const settingsCopies = (): SettingsCopy[] =>
  settingsSources(root).map(({ file, type }) => ({
    file,
    virtualPath: fromRoot(virtualPathFor(root, file)),
    text: virtualSettingsText(settingsJSON(root, file), type),
  }));

function requiresOf(file: string): string[] {
  const requests = [...readSource(file).matchAll(/\brequire\(\s*["'`]([^"'`]+)["'`]\s*\)/g)].map((match) => match[1]);
  return requests
    .map((request) => resolveDraftsRequire(request, root) ?? findSource(join(root, dirname(file), request)))
    .filter((target) => target != undefined)
    .map((target) => fromRoot(resolve(target)));
}

const requires = new Map<string, string[]>();
function knownRequiresOf(file: string): string[] {
  const known = requires.get(file) ?? requiresOf(file);
  requires.set(file, known);
  return known;
}

export function loadedBy(entry: string): string[] {
  const loaded = new Set([entry]);
  for (const file of loaded) knownRequiresOf(file).forEach((target) => loaded.add(target));
  return [...loaded];
}

export type CheckPlan = { library: boolean; entries: string[]; tooling: boolean };

export const fullPlan: CheckPlan = { library: true, entries, tooling: true };

export function planFor(edited: string): CheckPlan | undefined {
  if (!existsSync(join(root, edited))) return undefined;
  if (toolingFiles.includes(edited)) return { library: false, entries: [], tooling: true };
  if (entries.includes(edited)) return { library: false, entries: [edited], tooling: false };
  if (typeFiles.includes(edited)) return { library: true, entries, tooling: false };
  if (settingsSources(root).some(({ file }) => file == edited)) return { library: true, entries: [], tooling: false };
  if (!libraries.includes(edited)) return undefined;
  return { library: true, entries: entries.filter((entry) => loadedBy(entry).includes(edited)), tooling: false };
}
