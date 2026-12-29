#!/usr/bin/env bun
import { typecheck } from "./lib/typecheck";
import { baselineFile, compareWithBaseline, formatFinding, readBaseline, writeBaseline } from "./lib/typecheck-baseline";
import { entries, fullPlan, libraries, settingsCopies, toolingFiles } from "./lib/typecheck-files";

const args = new Set(process.argv.slice(2));
const { findings, toolingFindings, stoppedEarly } = await typecheck(fullPlan);

if (args.has("--update-baseline")) {
  if (stoppedEarly) {
    console.error("A syntax error stopped the check early, so the baseline was left alone. Run `bun run typecheck` to see it.");
    process.exit(1);
  }
  console.log(`Wrote ${writeBaseline(findings)} entries (${findings.length} errors) to ${baselineFile}`);
  process.exit(0);
}

const { newFindings, baselined, stale } = compareWithBaseline(findings, args.has("--all") ? [] : readBaseline());
const reported = [...newFindings, ...toolingFindings];
if (reported.length > 0) console.log(`${reported.map(formatFinding).join("\n")}\n`);

console.log(
  `Checked ${libraries.length} library files, ${entries.length} entry points, ` +
    `${toolingFiles.length} tooling scripts and ${settingsCopies().length} settings sources: ` +
    `${reported.length} error(s) not in the baseline, ${baselined} baselined.`,
);
if (stoppedEarly) console.log("A syntax error stopped the check early. Fix it and run again to see the other errors.");
if (stale > 0 && !stoppedEarly) {
  console.log(
    `${stale} baselined error(s) no longer occur. Run \`bun run typecheck --update-baseline\` ` +
      "and update docs/reference/typecheck-findings.md.",
  );
}
process.exit(reported.length > 0 ? 1 : 0);
