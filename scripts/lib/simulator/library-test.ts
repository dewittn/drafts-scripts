import { join } from "node:path";
import { repoRoot } from "../drafts-paths";
import { createFixtureContext } from "./fixture-context";
import { recordedFlowAssertion } from "./recorded-flow";
import { Simulation } from "./simulation";

export const libraryTestsDir = join(repoRoot, "Library", "Tests");

export const libraryTestFiles = (): string[] =>
  [...new Bun.Glob("**/*-test.js").scanSync({ cwd: libraryTestsDir })].sort();

const isFailedAssertion = (line: string) => line.startsWith("❌ ") && !line.startsWith("❌ Failed:");
const calledSummary = (lines: string[]) => lines.some((line) => line.startsWith("Test Summary:"));

function capturingConsole() {
  const lines: string[] = [];
  const capture = (...parts: unknown[]) => void lines.push(parts.join(" "));
  return { lines, console: { log: capture, error: capture, warn: capture } };
}

export function runLibraryTest(file: string, { record }: { record: boolean }): void {
  const { lines, console } = capturingConsole();
  const { context, runFile } = createFixtureContext({ console, DraftsSimulator: Simulation });
  context.assertRecordedFlow = recordedFlowAssertion({ record });

  try {
    runFile(file);
  } catch (error) {
    const failures = lines.filter(isFailedAssertion);
    if (failures.length == 0) throw error;
    const stoppedBy = calledSummary(lines) ? [] : [(error as Error).message];
    throw new Error([...failures, ...stoppedBy].join("\n"));
  }
  if (!calledSummary(lines)) {
    throw new Error("The test never called test.summary(), so its failed assertions would go unreported");
  }
}
