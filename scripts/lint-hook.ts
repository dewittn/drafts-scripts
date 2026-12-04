#!/usr/bin/env bun
import { ESLint } from "eslint";
import { existsSync } from "node:fs";
import { relative, resolve } from "node:path";
import { repoRoot as root } from "./lib/drafts-paths";

const lintedPaths = [/^src\/Scripts\/(?!vendor\/).+\.[jt]s$/, /^src\/Actions\/.+\.[jt]s$/, /^Library\/Tests\/.+\.[jt]s$/];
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

const eslint = new ESLint({ cwd: root, applySuppressions: true, warnIgnored: false });
const results = await eslint.lintFiles([file]);
if (ESLint.getErrorResults(results).length == 0) process.exit(0);

const formatter = await eslint.loadFormatter("stylish");
process.stderr.write(await formatter.format(results));
process.exit(2);
