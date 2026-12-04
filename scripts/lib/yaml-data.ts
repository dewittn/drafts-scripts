import yaml from "js-yaml";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface YamlConversion {
  converted: string[];
  failures: { path: string; reason: string }[];
}

export const jsonPathFor = (yamlPath: string) => yamlPath.replace(/\.yaml$/, ".json");

export function yamlFiles(dir: string): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code == "ENOENT") return [];
    throw error;
  }
  return entries.flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return yamlFiles(path);
    return entry.endsWith(".yaml") ? [path] : [];
  });
}

export const yamlToJSON = (yamlText: string): string => JSON.stringify(yaml.load(yamlText), null, 2);

export function convertYamlFile(yamlPath: string): string {
  const jsonPath = jsonPathFor(yamlPath);
  writeFileSync(jsonPath, yamlToJSON(readFileSync(yamlPath, "utf8")));
  return jsonPath;
}

export function conversionReason(error: unknown): string {
  if (error instanceof yaml.YAMLException) {
    const { mark } = error;
    const where = mark == undefined ? "" : ` (line ${mark.line + 1}, column ${mark.column + 1})`;
    return `${error.reason}${where}`;
  }
  return error instanceof Error ? error.message : String(error);
}

export function convertYamlTree(dir: string): YamlConversion {
  const result: YamlConversion = { converted: [], failures: [] };
  for (const path of yamlFiles(dir)) {
    try {
      convertYamlFile(path);
      result.converted.push(path);
    } catch (error) {
      result.failures.push({ path, reason: conversionReason(error) });
    }
  }
  return result;
}
