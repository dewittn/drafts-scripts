import { readFileSync } from "node:fs";
import { join } from "node:path";

const requireLine = /^\s*require\(\s*["']([^"']+)["']\s*\);?\s*$/;

export function bundle(source: string, scriptsDir: string, seen = new Set<string>()): string {
  return source
    .split("\n")
    .map((line) => {
      const path = line.match(requireLine)?.[1];
      if (!path) return line;
      if (seen.has(path)) return `// ${path} is included above`;
      seen.add(path);
      const contents = readFileSync(join(scriptsDir, path), "utf8").trimEnd();
      return `// --- ${path} ---\n${bundle(contents, scriptsDir, seen)}\n// --- end ${path} ---`;
    })
    .join("\n");
}
