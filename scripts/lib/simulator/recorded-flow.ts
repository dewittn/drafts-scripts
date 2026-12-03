import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { repoRoot } from "../drafts-paths";

export const flowsDir = join(repoRoot, "Library", "Tests", "flows");

type FlowTest = {
  assert(condition: boolean, message: string): void;
  assertLines(actual: string[], expected: string[], message: string): void;
};

type RecordedRun = { transcript: string[] };

type RecordingOptions = { record: boolean; dir?: string };

const toText = (lines: string[]) => `${lines.join("\n")}\n`;

const fromText = (text: string) => text.replace(/\n$/, "").split("\n");

export function recordedFlowAssertion({ record, dir = flowsDir }: RecordingOptions) {
  return (test: FlowTest, name: string, sim: RecordedRun): void => {
    const file = join(dir, `${name}.events`);
    const shown = relative(repoRoot, file);

    if (record) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, toText(sim.transcript));
      return test.assert(true, `recorded ${shown}`);
    }
    if (!existsSync(file)) {
      return test.assert(false, `${shown} does not exist. Run "bun run test --record ${name}" to record this flow, then read the recording.`);
    }
    test.assertLines(
      sim.transcript,
      fromText(readFileSync(file, "utf8")),
      `the run matches ${shown} (if the change is intended, run "bun run test --record ${name}" and read the diff)`,
    );
  };
}
