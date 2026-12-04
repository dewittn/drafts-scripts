import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
import { repoRoot } from "./drafts-paths";

export const sourceFolders = ["Scripts", "Actions"];
const isSourceFolder = (folder: string) => sourceFolders.includes(folder);

export const sourceDir = (repo: string = repoRoot) => join(repo, "src");
export const libraryDir = (repo: string = repoRoot) => join(repo, "Library");

const isFile = (path: string) => existsSync(path) && statSync(path).isFile();
const isDeclaration = (path: string) => path.endsWith(".d.ts");
const isSkipped = (path: string) => basename(path) == ".DS_Store" || isDeclaration(path);
const toPosix = (path: string) => path.split(sep).join("/");

let transpiler: InstanceType<typeof Bun.Transpiler> | undefined;

export function transpileScript(source: string): string {
  transpiler ??= new Bun.Transpiler({ loader: "ts", target: "browser" });
  return transpiler.transformSync(source);
}

const isTypeScript = (file: string) => file.endsWith(".ts") && !isDeclaration(file);

export function readScript(file: string): string {
  const text = readFileSync(file, "utf8");
  return isTypeScript(file) ? transpileScript(text) : text;
}

function outputBytes(source: string): Uint8Array {
  if (isTypeScript(source)) return new TextEncoder().encode(readScript(source));
  return new Uint8Array(readFileSync(source));
}

export const outputNameFor = (sourceName: string) =>
  isTypeScript(sourceName) ? sourceName.replace(/\.ts$/, ".js") : sourceName;

function sourceNamesFor(outputName: string): string[] {
  if (outputName.endsWith(".ts")) return [];
  return outputName.endsWith(".js") ? [outputName, outputName.replace(/\.js$/, ".ts")] : [outputName];
}

export function findSource(path: string): string | undefined {
  return sourceNamesFor(path).find(isFile);
}

export function sourcePathFor(libraryPath: string, repo: string = repoRoot): string {
  const fromLibrary = relative(libraryDir(repo), libraryPath);
  const folder = fromLibrary.split(sep)[0];
  if (!isSourceFolder(folder)) return libraryPath;
  return join(sourceDir(repo), fromLibrary);
}

export function resolveDraftsRequire(request: string, repo: string = repoRoot): string | undefined {
  return findSource(sourcePathFor(join(libraryDir(repo), "Scripts", request), repo));
}

export class SourceConflictError extends Error {}

function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

function sourceFor(sourceRoot: string, outputName: string): string | undefined {
  const found = sourceNamesFor(outputName).filter((name) => isFile(join(sourceRoot, name)));
  if (found.length > 1) {
    const paths = found.map((name) => toPosix(join(basename(sourceRoot), name)));
    throw new SourceConflictError(`${paths.join(" and ")} both build ${outputName}. Keep one of them.`);
  }
  return found[0];
}

export type OutputChange = "written" | "unchanged" | "deleted" | "absent";

function writeOutput(source: string, output: string): OutputChange {
  const content = outputBytes(source);
  const mode = statSync(source).mode & 0o777;
  const current = isFile(output) ? readFileSync(output) : undefined;
  const sameMode = current != undefined && (statSync(output).mode & 0o777) == mode;
  if (current != undefined && current.equals(content) && sameMode) return "unchanged";
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, content);
  chmodSync(output, mode);
  return "written";
}

function removeEmptyFolders(dir: string, stopAt: string) {
  let current = dir;
  while (current.startsWith(stopAt + sep) && existsSync(current) && readdirSync(current).length == 0) {
    rmdirSync(current);
    current = dirname(current);
  }
}

function removeOutput(output: string, outputRoot: string): OutputChange {
  if (!isFile(output)) return "absent";
  unlinkSync(output);
  removeEmptyFolders(dirname(output), outputRoot);
  return "deleted";
}

export function buildOutput(folder: string, outputName: string, repo: string = repoRoot): OutputChange {
  const sourceRoot = join(sourceDir(repo), folder);
  const outputRoot = join(libraryDir(repo), folder);
  const output = join(outputRoot, outputName);
  const source = sourceFor(sourceRoot, outputName);
  return source == undefined ? removeOutput(output, outputRoot) : writeOutput(join(sourceRoot, source), output);
}

export type SourcePath = { folder: string; outputName: string };

export function sourcePathOf(path: string, repo: string = repoRoot): SourcePath | undefined {
  const fromSource = relative(sourceDir(repo), path);
  const [folder, ...rest] = fromSource.split(sep);
  if (!isSourceFolder(folder) || rest.length == 0 || isSkipped(path)) return undefined;
  return { folder, outputName: outputNameFor(rest.join(sep)) };
}

export type BuildResult = { written: string[]; deleted: string[] };

function plannedOutputs(sourceRoot: string): string[] {
  const names = listFiles(sourceRoot).filter((path) => !isSkipped(path)).map((path) => outputNameFor(relative(sourceRoot, path)));
  return [...new Set(names)].sort();
}

export function buildSourceTree(repo: string = repoRoot): BuildResult {
  const result: BuildResult = { written: [], deleted: [] };
  for (const folder of sourceFolders) {
    const sourceRoot = join(sourceDir(repo), folder);
    const outputRoot = join(libraryDir(repo), folder);
    const planned = plannedOutputs(sourceRoot);
    planned.forEach((name) => sourceFor(sourceRoot, name));

    const plannedNames = new Set(planned);
    const stale = listFiles(outputRoot)
      .map((path) => relative(outputRoot, path))
      .filter((name) => !isSkipped(name) && !plannedNames.has(name));
    for (const name of [...planned, ...stale]) {
      const change = buildOutput(folder, name, repo);
      const label = toPosix(join("Library", folder, name));
      if (change == "written") result.written.push(label);
      if (change == "deleted") result.deleted.push(label);
    }
  }
  return result;
}
