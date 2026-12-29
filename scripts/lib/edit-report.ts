import type { Finding } from "./typecheck";
import { formatFinding } from "./typecheck-baseline";

const otherFilesShown = 10;

export function editReport(edited: string, findings: Finding[], stoppedEarly: boolean): string {
  const own = findings.filter(({ file }) => file == edited);
  const elsewhere = findings.filter(({ file }) => file != edited);
  const hidden = elsewhere.length - otherFilesShown;
  return [
    ...(own.length > 0 ? [`Type errors in ${edited}:`, ...own.map(formatFinding)] : []),
    ...(elsewhere.length > 0 ? ["Type errors in files this edit can affect:"] : []),
    ...elsewhere.slice(0, otherFilesShown).map(formatFinding),
    ...(hidden > 0 ? [`...and ${hidden} more. \`bun run typecheck\` lists them all.`] : []),
    ...(stoppedEarly ? ["A syntax error stopped the check early, so there may be more once it is fixed."] : []),
  ].join("\n");
}
