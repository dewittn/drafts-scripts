#!/usr/bin/env bun
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { repoRoot as root } from "./lib/drafts-paths";
import { firstMismatch, isConversionSince, originalPathFor, typeScriptSources } from "./lib/equivalence";

const args = process.argv.slice(2);
const baseFlag = args.indexOf("--base");
const requestedBase = baseFlag == -1 ? undefined : args[baseFlag + 1];
const requestedFiles = args.filter((arg, index) => !arg.startsWith("--") && (baseFlag == -1 || index != baseFlag + 1));

function git(...gitArgs: string[]): { ok: boolean; text: string } {
  const result = Bun.spawnSync(["git", ...gitArgs], { cwd: root, stdout: "pipe", stderr: "pipe" });
  return { ok: result.exitCode == 0, text: result.stdout.toString() };
}

const base = requestedBase ?? "HEAD";
const existsAtBase = (path: string) => git("cat-file", "-e", `${base}:${path}`).ok;
const originalAtBase = (path: string) => {
  const shown = git("show", `${base}:${originalPathFor(path)}`);
  return shown.ok ? shown.text : undefined;
};

const converted = () => typeScriptSources(root).filter((path) => isConversionSince(path, existsAtBase));
const candidates = requestedFiles.length > 0 ? requestedFiles : converted();
const pairs = candidates.flatMap((path) => {
  const original = originalAtBase(path);
  return original == undefined ? [] : [{ path, original }];
});

const failures = pairs.flatMap(({ path, original }) => {
  const mismatch = firstMismatch(original, readFileSync(join(root, path), "utf8"));
  return mismatch == undefined ? [] : [{ path, mismatch }];
});

for (const { path, mismatch } of failures) {
  console.log(`${path}: output differs from ${originalPathFor(path)} at ${base.slice(0, 7)}, line ${mismatch.line}`);
  console.log(`  from .js: ${mismatch.original}`);
  console.log(`  from .ts: ${mismatch.converted}`);
}

const skipped = candidates.length - pairs.length;
const scope = requestedFiles.length > 0 ? "requested file(s) with their .js at" : "file(s) renamed from .js since";
console.log(`Compared ${pairs.length} ${scope} ${base.slice(0, 7)}: ${failures.length} differ.`);
if (requestedFiles.length > 0 && skipped > 0) {
  console.log(`${skipped} requested file(s) have no .js at ${base.slice(0, 7)}.`);
  process.exit(1);
}
process.exit(failures.length > 0 ? 1 : 0);
