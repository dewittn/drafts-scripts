#!/usr/bin/env bun
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import vm from "node:vm";
import yaml from "js-yaml";
import { recordedFlowAssertion } from "./lib/simulator/recorded-flow";
import { createScriptContext } from "./lib/simulator/script-loader";
import { Simulation } from "./lib/simulator/simulation";

const root = resolve(import.meta.dir, "..");
const testsDir = join(root, "Library", "Tests");
const dataDir = join(root, "Library", "Data");

const args = process.argv.slice(2);
const runAll = args.includes("--all");
const record = args.includes("--record");
const filters = args.filter((arg) => !arg.startsWith("--"));

function findTests(dir) {
  const found = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      found.push(...findTests(full));
    } else if (entry.endsWith("-test.js")) {
      found.push(full);
    }
  }
  return found.sort();
}

function matchesFilter(file) {
  if (filters.length == 0) return true;
  return filters.some((filter) => file.includes(filter));
}

function createFileManagerStub() {
  const readString = (path) => {
    try {
      return readFileSync(join(root, path), "utf8");
    } catch {
      return undefined;
    }
  };
  const refuse = (method) => () => {
    throw new ReferenceError(`FileManager.${method} is not available outside Drafts`);
  };
  const instance = {
    readString,
    readJSON: (path) => {
      const content = readString(path);
      return content == undefined ? undefined : JSON.parse(content);
    },
    exists: (path) => readString(path) != undefined,
    writeString: refuse("writeString"),
    writeJSON: refuse("writeJSON"),
    lastError: undefined,
  };
  return { createCloud: () => instance, createLocal: () => instance, create: () => instance };
}

function createYAMLLoader(context) {
  const contextJSON = vm.runInContext("JSON", context);
  return (path) => {
    const full = join(dataDir, path);
    if (!path.endsWith(".yaml") || existsSync(`${full}.tpl`)) {
      throw new Error(`loadRepoYAML("${path}"): only plain committed .yaml files with no .yaml.tpl can be loaded`);
    }
    const data = yaml.load(readFileSync(full, "utf8"));
    return contextJSON.parse(JSON.stringify(data));
  };
}

function runTest(file) {
  const logs = [];
  const sandboxConsole = {
    log: (...parts) => logs.push(parts.join(" ")),
    error: (...parts) => logs.push(parts.join(" ")),
    warn: (...parts) => logs.push(parts.join(" ")),
  };

  const { context, runFile } = createScriptContext({
    console: sandboxConsole,
    FileManager: createFileManagerStub(),
    DraftsSimulator: Simulation,
  });
  context.loadRepoYAML = createYAMLLoader(context);
  context.assertRecordedFlow = recordedFlowAssertion({ record });

  try {
    runFile(file);
    return { status: "pass", logs };
  } catch (error) {
    const missingGlobal = /^(\w+) is not defined$/.exec(error.message);
    if (error instanceof ReferenceError || missingGlobal) {
      return { status: "needs-drafts", logs, detail: error.message };
    }
    return { status: "fail", logs, detail: error.message };
  }
}

const searchDirs = runAll ? [testsDir] : [join(testsDir, "unit"), join(testsDir, "flows")];
const files = searchDirs.flatMap(findTests).filter(matchesFilter);

if (files.length == 0) {
  console.log("No test files matched.");
  process.exit(1);
}

const results = { pass: [], fail: [], "needs-drafts": [] };
for (const file of files) {
  const relative = file.replace(`${root}/`, "");
  const result = runTest(file);
  results[result.status].push(relative);

  const icon = { pass: "✅", fail: "❌", "needs-drafts": "⏭️ " }[result.status];
  console.log(`${icon} ${relative}${result.detail ? ` — ${result.detail}` : ""}`);
  if (result.status == "fail") {
    console.log(result.logs.filter((line) => line.includes("❌")).map((line) => `     ${line}`).join("\n"));
  }
}

console.log("");
console.log(`Passed: ${results.pass.length}   Failed: ${results.fail.length}   Needs Drafts: ${results["needs-drafts"].length}`);
process.exit(results.fail.length > 0 ? 1 : 0);
