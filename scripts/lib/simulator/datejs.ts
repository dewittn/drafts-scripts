import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import vm from "node:vm";

const dateJSDir = dirname(require.resolve("datejs-coolite/package.json"));
const draftsBuild = ["build/date.js", "build/extras.js"];

export function dateJSModuleFiles(): string[] {
  return draftsBuild.map((file) => join(dateJSDir, file));
}

let compiled: vm.Script[] | undefined;

function dateJSScripts(): vm.Script[] {
  compiled ??= dateJSModuleFiles().map((file) => new vm.Script(readFileSync(file, "utf8"), { filename: file }));
  return compiled;
}

export function installDateJS(context: vm.Context): void {
  dateJSScripts().forEach((script) => script.runInContext(context));
}
