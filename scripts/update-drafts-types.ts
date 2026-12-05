#!/usr/bin/env bun
import { join, resolve } from "node:path";

const REPO = "agiletortoise/drafts-script-reference";
const FILE = "src/drafts.d.ts";

const root = resolve(import.meta.dir, "..");
const outPath = join(root, "types", "drafts.d.ts");

async function upstreamCommit(): Promise<{ sha: string; date: string }> {
  try {
    const url = `https://api.github.com/repos/${REPO}/commits?path=${FILE}&per_page=1`;
    const response = await fetch(url);
    const [latest] = (await response.json()) as Array<{ sha: string; commit: { committer: { date: string } } }>;
    return { sha: latest.sha, date: latest.commit.committer.date };
  } catch {
    return { sha: "unknown", date: "unknown" };
  }
}

async function loadSource(localPath?: string): Promise<{ text: string; origin: string }> {
  if (localPath) {
    return { text: await Bun.file(localPath).text(), origin: `local file ${localPath}` };
  }
  const { sha, date } = await upstreamCommit();
  const ref = sha == "unknown" ? "main" : sha;
  const response = await fetch(`https://raw.githubusercontent.com/${REPO}/${ref}/${FILE}`);
  if (!response.ok) throw new Error(`Download failed: HTTP ${response.status}`);
  return { text: await response.text(), origin: `${REPO} ${FILE} @ ${sha} (committed ${date})` };
}

const commentLine = /^\s*(\*|\/\*|\/\/)/;

function patchTypeLines(source: string, patch: (line: string) => string): string {
  return source
    .split("\n")
    .map((line) => (commentLine.test(line) ? line : patch(line)))
    .join("\n");
}

export function patchTupleArrays(source: string): string {
  return patchTypeLines(source, (line) => line.replace(/(:\s*)\[(\w+)\](?=[\s,)]|$)/g, "$1$2[]"));
}

export function patchStringMaps(source: string): string {
  return patchTypeLines(source, (line) => line.replace(/(:\s*)\{ string: any \}/g, "$1{ [x: string]: any }"));
}

if (import.meta.main) {
  const { text, origin } = await loadSource(process.argv[2]);
  const header = [
    `// Vendored from ${origin}.`,
    `// Retrieved ${new Date().toISOString().slice(0, 10)}. Do not edit by hand; see types/README.md.`,
    "",
  ].join("\n");
  const body = patchStringMaps(patchTupleArrays(text.replace(/^\/\/ Vendored from[^\n]*\n\/\/ Retrieved[^\n]*\n\n/, "")));
  await Bun.write(outPath, header + body);
  console.log(`Wrote ${outPath}`);
  console.log(`Source: ${origin}`);
}
