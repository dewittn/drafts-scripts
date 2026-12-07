import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import vm from "node:vm";

const dateJSDir = dirname(require.resolve("datejs/package.json"));

export function dateJSModuleFiles(): string[] {
  const index = readFileSync(join(dateJSDir, "index.js"), "utf8");
  return [...index.matchAll(/require\("\.\/([\w/.-]+\.js)"\)/g)].map(([, file]) => join(dateJSDir, file));
}

let compiled: vm.Script[] | undefined;

function dateJSScripts(): vm.Script[] {
  compiled ??= dateJSModuleFiles().map((file) => new vm.Script(readFileSync(file, "utf8"), { filename: file }));
  return compiled;
}

export function installDateJS(context: vm.Context): void {
  dateJSScripts().forEach((script) => script.runInContext(context));
}
