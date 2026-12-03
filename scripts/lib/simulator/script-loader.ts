import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import vm from "node:vm";
import { repoRoot } from "../drafts-paths";

export const scriptsDir = join(repoRoot, "Library", "Scripts");
export const actionsDir = join(repoRoot, "Library", "Actions");

const isFile = (path: string) => {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
};

export function resolveRequire(request: string, fromFile: string): string {
  const candidates = [join(scriptsDir, request), join(dirname(fromFile), request)];
  const found = candidates.find(isFile);
  if (found == undefined) throw new Error(`require("${request}") not found from ${fromFile}`);
  return found;
}

export type ScriptContext = { context: vm.Context; runFile: (file: string) => void };

export function createScriptContext(globals: Record<string, unknown>): ScriptContext {
  const context = vm.createContext({ ...globals });
  const loaded = new Set<string>();
  const stack: string[] = [];

  const runFile = (file: string) => {
    stack.push(file);
    try {
      vm.runInContext(readFileSync(file, "utf8"), context, { filename: file });
    } finally {
      stack.pop();
    }
  };

  context.require = (request: string) => {
    const target = resolveRequire(request, stack[stack.length - 1]);
    if (loaded.has(target)) return true;
    loaded.add(target);
    runFile(target);
    return true;
  };

  return { context, runFile };
}

export function evaluateIn<T>(context: vm.Context, source: string): T {
  return vm.runInContext(source, context) as T;
}
