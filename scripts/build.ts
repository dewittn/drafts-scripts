#!/usr/bin/env bun
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync, watch, writeFileSync } from "node:fs";
import { copyFile, mkdir, unlink, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { draftsDest } from "./lib/drafts-paths";
import { buildOutput, buildSourceTree, sourceDir, sourceFolders, sourcePathOf } from "./lib/source-tree";
import { convertYamlTree, jsonPathFor } from "./lib/yaml-data";

const root = resolve(import.meta.dir, "..");
const libraryDir = join(root, "Library");
const srcDir = sourceDir(root);
const dataDir = join(libraryDir, "Data");
const excludeFile = join(root, "exclude-file.txt");
const destDir = draftsDest();

const force = process.argv.includes("--force");

// --- rendered templates ------------------------------------------------------

const manifestFile = join(root, ".build", "inject-manifest.json");

interface ManifestEntry {
  template: string;
  output?: string;
}
type Manifest = Record<string, ManifestEntry>;

function templates(): string[] {
  return [...new Bun.Glob("**/*.yaml.tpl").scanSync({ cwd: libraryDir, absolute: true })].sort();
}

const renderedYamlPath = (tpl: string) => tpl.replace(/\.yaml\.tpl$/, ".yaml");
const renderedJsonPath = (tpl: string) => tpl.replace(/\.yaml\.tpl$/, ".json");
const isRenderedYaml = (path: string) => path.endsWith(".yaml") && existsSync(`${path}.tpl`);

const hashFile = (path: string) => createHash("sha256").update(readFileSync(path, "utf8")).digest("hex");

function loadManifest(): Manifest {
  if (!existsSync(manifestFile)) return {};
  try {
    const raw = JSON.parse(readFileSync(manifestFile, "utf8"));
    return Object.fromEntries(
      Object.entries(raw).map(([key, value]) => [key, typeof value == "string" ? { template: value } : (value as ManifestEntry)]),
    );
  } catch {
    return {};
  }
}

function saveManifest(manifest: Manifest) {
  writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + "\n");
}

function outputIsCurrent(tpl: string, entry: ManifestEntry | undefined): boolean {
  const json = renderedJsonPath(tpl);
  return entry?.output != undefined && existsSync(json) && hashFile(json) == entry.output;
}

function builtOrTrackedJson(): string[] {
  const built = [...new Bun.Glob("**/*.{yaml.tpl,yaml}").scanSync({ cwd: dataDir })]
    .map((source) => join("Data", source.replace(/(\.yaml\.tpl|\.yaml)$/, ".json")));
  const tracked = Bun.spawnSync(["git", "ls-files", "-z", "--", "Library/*.json"], { cwd: root })
    .stdout.toString().split("\0").filter((path) => path != "")
    .map((path) => relative(libraryDir, join(root, path)));
  return [...new Set([...built, ...tracked])].sort();
}

async function ensureBuildDir() {
  await mkdir(dirname(manifestFile), { recursive: true });
}

const timestamp = () => new Date().toTimeString().slice(0, 8);
const log = (...parts: unknown[]) => console.log(`[${timestamp()}]`, ...parts);
const logError = (...parts: unknown[]) => console.error(`[${timestamp()}]`, ...parts);

async function run(cmd: string[], options: { capture?: boolean } = {}): Promise<string> {
  const proc = Bun.spawn(cmd, {
    cwd: root,
    stdout: options.capture ? "pipe" : "inherit",
    stderr: options.capture ? "pipe" : "inherit",
  });
  const [stdout, stderr, code] = await Promise.all([
    options.capture ? new Response(proc.stdout).text() : "",
    options.capture ? new Response(proc.stderr).text() : "",
    proc.exited,
  ]);
  if (code != 0) {
    const detail = stderr.trim() ? `\n${stderr.trim()}` : "";
    throw new Error(`${cmd[0]} exited with code ${code}${detail}`);
  }
  return stdout;
}

function debug() {
  log("./src/Scripts, ./src/Actions → ./Library/Scripts, ./Library/Actions");
  log("./Library/*");
  log(`${destDir}/`);
}

function build() {
  const result = buildSourceTree(root);
  result.written.forEach((path) => log(`Built: ${path}`));
  result.deleted.forEach((path) => log(`Deleted: ${path}`));
  return result;
}

async function data() {
  const keepLocal = builtOrTrackedJson().map((path) => `--exclude=/${path}`);
  await run([
    "rsync", "-r", "--progress",
    ...keepLocal,
    ...sourceFolders.map((folder) => `--exclude=/${folder}/`),
    "--include=*/", "--include=*.json",
    `--exclude-from=${excludeFile}`, "--exclude=*",
    `${destDir}/Library/`, "Library",
  ]);
}

async function inject() {
  const previous = loadManifest();
  const current: Manifest = {};

  for (const tpl of templates()) {
    const key = relative(root, tpl);
    const hash = hashFile(tpl);
    const isCurrent = previous[key]?.template == hash && outputIsCurrent(tpl, previous[key]);
    if (!force && isCurrent) {
      current[key] = previous[key];
      continue;
    }
    current[key] = { template: hash };

    const yamlPath = renderedYamlPath(tpl);
    let rendered: string;
    try {
      rendered = await run(["op", "inject", "-i", tpl], { capture: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const hint = /socket|desktop app|connect/i.test(message)
        ? "\nThe 1Password desktop app is probably not running, or the sandbox is on. Launch it and retry."
        : "";
      throw new Error(`op inject failed for ${relative(root, tpl)}: ${message}${hint}`);
    }
    await writeFile(yamlPath, rendered);
    log(`Injected: ${key} → ${relative(root, yamlPath)}`);
  }

  await ensureBuildDir();
  saveManifest(current);
}

function yaml2json() {
  const manifest = loadManifest();
  const { converted, failures } = convertYamlTree(dataDir);

  let renderedOutputs = 0;
  for (const yamlPath of converted) {
    log(`Converted: ${relative(root, yamlPath)} → ${relative(root, jsonPathFor(yamlPath))}`);
    const entry = manifest[relative(root, `${yamlPath}.tpl`)];
    if (!isRenderedYaml(yamlPath) || entry == undefined) continue;
    entry.output = hashFile(jsonPathFor(yamlPath));
    renderedOutputs++;
  }
  if (renderedOutputs > 0) saveManifest(manifest);

  if (failures.length == 0) return;
  const lines = failures.map(({ path, reason }) => `  ${relative(root, path)}: ${reason}`);
  throw new Error(`YAML conversion failed, so nothing was pushed:\n${lines.join("\n")}`);
}

async function push() {
  build();
  log(destDir);
  await run([
    "rsync", "-crRv",
    "--exclude=*.tpl", "--exclude=*.yaml", "--exclude=.DS_Store",
    "--exclude=/Library/Data/bvr/teams/***",
    "--exclude=/Library/Data/bvr/formLinks.json",
    "--exclude=/Library/Data/bvr/tests/***",
    "--progress", "--delete",
    "Library", destDir,
  ]);
}

async function clean() {
  for (const tpl of templates()) {
    const yamlPath = renderedYamlPath(tpl);
    if (!existsSync(yamlPath)) continue;
    try {
      await unlink(yamlPath);
      log(`Deleted: ${relative(root, yamlPath)}`);
    } catch (error) {
      logError(`Error deleting ${relative(root, yamlPath)}: ${(error as Error).message}`);
    }
  }
}

async function sync() {
  try {
    await data();
    await inject();
    yaml2json();
    await push();
  } finally {
    await clean();
  }
}

// --- watch -----------------------------------------------------------------

const isDotPath = (path: string) => path.split(sep).some((part) => part.startsWith("."));

function isIgnored(path: string): boolean {
  if (isDotPath(path)) return true;
  const [folder] = path.split(sep);
  if (sourceFolders.includes(folder)) return true;
  if (folder != "Data") return false;
  return path.endsWith(".json") || isRenderedYaml(join(libraryDir, path));
}

function listFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

const isFile = (path: string) => existsSync(path) && statSync(path).isFile();

async function copyOne(file: string) {
  const target = join(destDir, relative(root, file));
  await mkdir(dirname(target), { recursive: true });
  await copyFile(file, target);
}

function watchTree(dir: string, ignored: (path: string) => boolean, handle: (file: string) => void) {
  const pending = new Map<string, Timer>();
  const watcher = watch(dir, { recursive: true }, (_event, filename) => {
    if (!filename || ignored(filename)) return;
    const file = join(dir, filename);
    clearTimeout(pending.get(file));
    pending.set(
      file,
      setTimeout(() => {
        pending.delete(file);
        try {
          handle(file);
        } catch (error) {
          logError(`Watcher could not handle ${relative(root, file)}: ${(error as Error).message}`);
        }
      }, 100),
    );
  });
  watcher.on("error", (error) => logError(`Watcher error: ${error.message}`));
  log(`Watching ${relative(root, dir)}/ for changes`);
}

async function watchFiles() {
  let queue = Promise.resolve();
  const enqueue = (label: string, task: () => unknown) => {
    queue = queue.then(async () => {
      log(`Rebuilding: ${label}`);
      try {
        await task();
      } catch (error) {
        logError(`Rebuild failed for ${label}: ${(error as Error).message}`);
      }
    });
  };

  const rebuildFromTpl = sync;
  const pullThenPush = async () => {
    await data();
    await push();
  };
  const rebuildFromYaml = async () => {
    await data();
    yaml2json();
    await push();
  };
  const rebuildFromSource = async (file: string) => {
    const target = sourcePathOf(file, root);
    if (target == undefined || !isFile(file)) {
      const { written, deleted } = build();
      return written.length + deleted.length > 0 ? pullThenPush() : log("Nothing to build");
    }
    const change = buildOutput(target.folder, target.outputName, root);
    const output = join(libraryDir, target.folder, target.outputName);
    if (change == "written") return copyOne(output);
    if (change == "deleted") return pullThenPush();
    log(`Unchanged: ${relative(root, output)}`);
  };

  const known = new Set(listFiles(libraryDir));

  const handle = (file: string) => {
    const label = relative(root, file);
    if (!existsSync(file)) {
      const removed = [...known].filter((path) => path == file || path.startsWith(file + sep));
      if (removed.length == 0) return;
      removed.forEach((path) => known.delete(path));
      return enqueue(`${label} (removed)`, pullThenPush);
    }

    if (statSync(file).isDirectory()) {
      listFiles(file).forEach((path) => known.add(path));
      return enqueue(`${label}/`, pullThenPush);
    }

    known.add(file);
    if (file.endsWith(".tpl")) return enqueue(label, rebuildFromTpl);
    if (file.endsWith(".yaml")) return enqueue(label, rebuildFromYaml);
    return enqueue(label, () => copyOne(file));
  };

  const handleSource = (file: string) => enqueue(relative(root, file), () => rebuildFromSource(file));

  watchTree(libraryDir, isIgnored, handle);
  watchTree(srcDir, isDotPath, handleSource);
}

async function watchTask() {
  await sync();
  await watchFiles();
}

const tasks: Record<string, () => unknown> = {
  sync,
  default: sync,
  watch: watchTask,
  data,
  inject,
  yaml2json,
  build,
  push,
  clean,
  debug,
};

const name = process.argv.slice(2).find((arg) => !arg.startsWith("--")) ?? "default";
const task = tasks[name];
if (!task) {
  console.error(`Unknown task "${name}". Tasks: ${Object.keys(tasks).join(", ")}`);
  process.exit(1);
}

try {
  log(`Starting '${name}'...`);
  const started = performance.now();
  await task();
  name != "watch" && log(`Finished '${name}' after ${Math.round(performance.now() - started)} ms`);
} catch (error) {
  logError((error as Error).message);
  process.exit(1);
}
