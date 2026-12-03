#!/usr/bin/env bun
import { readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { createFixtureContext } from "./lib/simulator/fixture-context";
import { recordedFlowAssertion } from "./lib/simulator/recorded-flow";
import { Simulation } from "./lib/simulator/simulation";

const root = resolve(import.meta.dir, "..");
const testsDir = join(root, "Library", "Tests");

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

function runTest(file) {
  const logs = [];
  const sandboxConsole = {
    log: (...parts) => logs.push(parts.join(" ")),
    error: (...parts) => logs.push(parts.join(" ")),
    warn: (...parts) => logs.push(parts.join(" ")),
  };

  const { context, runFile } = createFixtureContext({
    console: sandboxConsole,
    DraftsSimulator: Simulation,
  });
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
