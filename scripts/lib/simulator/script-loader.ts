import { dirname, join } from "node:path";
import vm from "node:vm";
import { findSource, readScript, resolveDraftsRequire, sourceDir } from "../source-tree";

export const actionsDir = join(sourceDir(), "Actions");

export function resolveRequire(request: string, fromFile: string): string {
  const found = resolveDraftsRequire(request) ?? findSource(join(dirname(fromFile), request));
  if (found == undefined) throw new Error(`require("${request}") not found from ${fromFile}`);
  return found;
}

export type ScriptContext = { context: vm.Context; runFile: (file: string) => void };

export function createScriptContext(globals: Record<string, unknown>): ScriptContext {
  const context = vm.createContext({ ...globals });
  const loaded = new Set<string>();
  const stack: string[] = [];

  const runFile = (file: string) => {
    const source = findSource(file) ?? file;
    stack.push(source);
    try {
      vm.runInContext(readScript(source), context, { filename: source });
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
