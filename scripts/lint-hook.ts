#!/usr/bin/env bun
import { existsSync } from "node:fs";
import { relative, resolve } from "node:path";
import { repoRoot as root } from "./lib/drafts-paths";

const lintedPaths = [/^src\/Scripts\/.+\.[jt]s$/, /^src\/Actions\/.+\.[jt]s$/, /^Library\/Tests\/.+\.[jt]s$/, /^scripts\/.+\.ts$/];
const buildOutput = /^Library\/(Scripts|Actions)\//;

function editedFile(input: string): unknown {
  try {
    return JSON.parse(input)?.tool_input?.file_path;
  } catch {
    return undefined;
  }
}

const repoPath = (file: string) => relative(root, resolve(root, file));

const isLinted = (file: unknown): file is string =>
  typeof file == "string" && existsSync(file) && lintedPaths.some((pattern) => pattern.test(repoPath(file)));

const file = editedFile(await Bun.stdin.text());
if (typeof file == "string" && buildOutput.test(repoPath(file))) {
  const source = repoPath(file).replace(/^Library\//, "src/");
  process.stderr.write(`${repoPath(file)} is build output and the next build overwrites it. Make the change in ${source} (or its .ts) instead.\n`);
  process.exit(2);
}
if (!isLinted(file)) process.exit(0);

const lint = Bun.spawnSync(
  [process.execPath, "lint", "--no-script", "--format", "stylish", "--quiet", "--pass-on-unpruned-suppressions", "--no-warn-ignored", file],
  { cwd: root, stdout: "pipe", stderr: "pipe" },
);
if (lint.exitCode == 0) process.exit(0);

process.stderr.write(`${lint.stdout}${lint.stderr}`);
process.exit(2);
