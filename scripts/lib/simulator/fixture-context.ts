import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import yaml from "js-yaml";
import { repoRoot } from "../drafts-paths";
import { yamlToJSON } from "../yaml-data";
import { installDateJS } from "./datejs";
import { createScriptContext, type ScriptContext } from "./script-loader";

const dataDir = join(repoRoot, "Library", "Data");

export const settingsFromSources: Record<string, string> = {
  "/Library/Data/error-draft.json": "Library/Data/error-draft.yaml",
};

function createFileManagerStub() {
  const readString = (path: string) => {
    const source = settingsFromSources[path];
    try {
      if (source != undefined) return yamlToJSON(readFileSync(join(repoRoot, source), "utf8"));
      return readFileSync(join(repoRoot, path), "utf8");
    } catch {
      return undefined;
    }
  };
  const refuse = (method: string) => () => {
    throw new ReferenceError(`FileManager.${method} is not available outside Drafts`);
  };
  const instance = {
    readString,
    readJSON: (path: string) => {
      const content = readString(path);
      return content == undefined ? undefined : JSON.parse(content);
    },
    exists: (path: string) => readString(path) != undefined,
    writeString: refuse("writeString"),
    writeJSON: refuse("writeJSON"),
    lastError: undefined,
  };
  return { createCloud: () => instance, createLocal: () => instance, create: () => instance };
}

function createYAMLLoader(context: vm.Context) {
  const contextJSON = vm.runInContext("JSON", context) as JSON;
  return (path: string) => {
    const full = join(dataDir, path);
    if (!path.endsWith(".yaml") || existsSync(`${full}.tpl`)) {
      throw new Error(`loadRepoYAML("${path}"): only plain committed .yaml files with no .yaml.tpl can be loaded`);
    }
    const data = yaml.load(readFileSync(full, "utf8"));
    return contextJSON.parse(JSON.stringify(data));
  };
}

export function createFixtureContext(globals: Record<string, unknown>): ScriptContext {
  const scriptContext = createScriptContext({ FileManager: createFileManagerStub(), ...globals });
  scriptContext.context.loadRepoYAML = createYAMLLoader(scriptContext.context);
  installDateJS(scriptContext.context);
  return scriptContext;
}
