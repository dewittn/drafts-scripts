import { join } from "node:path";
import { findSource, readScript } from "./source-tree";

const requireLine = /^\s*require\(\s*["']([^"']+)["']\s*\);?\s*$/;

export function bundle(source: string, scriptsDir: string, seen = new Set<string>()): string {
  return source
    .split("\n")
    .map((line) => {
      const path = line.match(requireLine)?.[1];
      if (!path) return line;
      if (seen.has(path)) return `// ${path} is included above`;
      seen.add(path);
      const file = findSource(join(scriptsDir, path));
      if (file == undefined) throw new Error(`require("${path}"): no such file in ${scriptsDir}`);
      const contents = readScript(file).trimEnd();
      return `// --- ${path} ---\n${bundle(contents, scriptsDir, seen)}\n// --- end ${path} ---`;
    })
    .join("\n");
}
