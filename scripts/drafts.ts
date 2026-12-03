#!/usr/bin/env bun
import { existsSync, readFileSync, statSync } from "node:fs";
import { runDrafts } from "./lib/drafts-cli/run";
import { readStdinLine } from "./lib/drafts-cli/terminal";

const isFile = (path: string) => existsSync(path) && statSync(path).isFile();

const exitCode = runDrafts(process.argv.slice(2), {
  cwd: process.cwd(),
  write: (text) => process.stdout.write(text),
  writeError: (text) => process.stderr.write(text),
  exists: isFile,
  readFile: (path) => readFileSync(path, "utf8"),
  terminal: process.stdin.isTTY ? { readLine: readStdinLine, write: (text) => process.stdout.write(text) } : undefined,
  screen: process.stdout.isTTY ? { columns: process.stdout.columns } : undefined,
  env: process.env,
});
process.exit(exitCode);
