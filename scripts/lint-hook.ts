#!/usr/bin/env bun
import { existsSync } from "node:fs";
import { join } from "node:path";
import { repoRoot as root } from "./lib/drafts-paths";
import { editedFile } from "./lib/edited-file";

const lintedPaths = [/^src\/Scripts\/.+\.[jt]s$/, /^src\/Actions\/.+\.[jt]s$/, /^Library\/Tests\/.+\.[jt]s$/, /^scripts\/.+\.ts$/];
const buildOutput = /^Library\/(Scripts|Actions)\//;

const isLinted = (file: string) => existsSync(join(root, file)) && lintedPaths.some((pattern) => pattern.test(file));

const file = editedFile(await Bun.stdin.text());
if (file == undefined) process.exit(0);
if (buildOutput.test(file)) {
  const source = file.replace(/^Library\//, "src/");
  process.stderr.write(`${file} is build output and the next build overwrites it. Make the change in ${source} (or its .ts) instead.\n`);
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
