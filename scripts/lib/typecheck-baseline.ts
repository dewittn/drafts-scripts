import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { repoRoot as root } from "./drafts-paths";
import { describeFinding } from "./settings-check";
import type { Finding } from "./typecheck";
import { readSource } from "./typecheck-files";

export type BaselineEntry = { file: string; code: number; message: string; line: string; count: number };

export const baselineFile = "scripts/typecheck-baseline.json";
const baselinePath = join(root, baselineFile);

export const readBaseline = (): BaselineEntry[] =>
  existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, "utf8")) : [];

const describe = ({ file = "", path, line, code, message }: Finding) =>
  path == undefined
    ? { file, code, message, line: readSource(file).split("\n")[line - 1]?.trim() ?? "" }
    : { file, code, message: `${path}: ${message}`, line: path };

const keyOf = ({ file, code, message, line }: Omit<BaselineEntry, "count">) => JSON.stringify([file, code, message, line]);

export function writeBaseline(findings: Finding[]): number {
  const counts = new Map<string, BaselineEntry>();
  for (const entry of findings.filter(({ file }) => file != undefined).map(describe)) {
    const count = (counts.get(keyOf(entry))?.count ?? 0) + 1;
    counts.set(keyOf(entry), { ...entry, count });
  }
  const baseline = [...counts.values()].sort((a, b) => a.file.localeCompare(b.file) || a.code - b.code);
  writeFileSync(baselinePath, JSON.stringify(baseline, null, 2) + "\n");
  return baseline.length;
}

export function compareWithBaseline(findings: Finding[], baseline: BaselineEntry[]) {
  const remaining = new Map(baseline.map((entry) => [keyOf(entry), entry.count]));
  const newFindings = findings.filter((finding) => {
    if (finding.file == undefined) return true;
    const key = keyOf(describe(finding));
    const left = remaining.get(key) ?? 0;
    if (left == 0) return true;
    remaining.set(key, left - 1);
    return false;
  });
  const stale = [...remaining.values()].reduce((sum, count) => sum + count, 0);
  return { newFindings, baselined: findings.length - newFindings.length, stale };
}

export function formatFinding({ file, path, line, column, code, message, loadedVia }: Finding): string {
  if (file == undefined) return `error TS${code}: ${message}`;
  if (path != undefined) return `error TS${code}: ${describeFinding({ file, path, code, message })}`;
  const via = loadedVia == undefined ? "" : ` (loaded by ${loadedVia})`;
  return `${file}(${line},${column}): error TS${code}: ${message}${via}`;
}
