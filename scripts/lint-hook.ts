#!/usr/bin/env bun
import { ESLint } from "eslint";
import { existsSync } from "node:fs";
import { relative, resolve } from "node:path";
import { repoRoot as root } from "./lib/drafts-paths";

const lintedPaths = [/^Library\/Scripts\/(?!vendor\/).+\.js$/, /^Library\/Actions\/.+\.js$/, /^Library\/Tests\/.+\.js$/];

function editedFile(input: string): unknown {
  try {
    return JSON.parse(input)?.tool_input?.file_path;
  } catch {
    return undefined;
  }
}

const isLinted = (file: unknown): file is string =>
  typeof file == "string" &&
  existsSync(file) &&
  lintedPaths.some((pattern) => pattern.test(relative(root, resolve(root, file))));

const file = editedFile(await Bun.stdin.text());
if (!isLinted(file)) process.exit(0);

const eslint = new ESLint({ cwd: root, applySuppressions: true, warnIgnored: false });
const results = await eslint.lintFiles([file]);
if (ESLint.getErrorResults(results).length == 0) process.exit(0);

const formatter = await eslint.loadFormatter("stylish");
process.stderr.write(await formatter.format(results));
process.exit(2);
