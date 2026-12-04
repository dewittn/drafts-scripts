import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { transpileScript } from "./source-tree";

export const convertibleFolders = ["src/Scripts", "src/Actions", "Library/Tests"];

const isConvertedSource = (path: string) => path.endsWith(".ts") && !path.endsWith(".d.ts");

export function typeScriptSources(repo: string): string[] {
  return convertibleFolders.flatMap((folder) =>
    readdirSync(join(repo, folder), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && isConvertedSource(entry.name))
      .map((entry) => relative(repo, join(entry.parentPath, entry.name))),
  );
}

export const originalPathFor = (typeScriptPath: string) => typeScriptPath.replace(/\.ts$/, ".js");

export const isConversionSince = (path: string, existsAtBase: (path: string) => boolean) =>
  isConvertedSource(path) && existsAtBase(originalPathFor(path)) && !existsAtBase(path);

export type Mismatch = { line: number; original: string; converted: string };

export function firstMismatch(originalSource: string, convertedSource: string): Mismatch | undefined {
  const original = transpileScript(originalSource).split("\n");
  const converted = transpileScript(convertedSource).split("\n");
  const length = Math.max(original.length, converted.length);
  for (let index = 0; index < length; index++) {
    if (original[index] === converted[index]) continue;
    return { line: index + 1, original: original[index] ?? "(end of output)", converted: converted[index] ?? "(end of output)" };
  }
  return undefined;
}
