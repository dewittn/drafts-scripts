import { afterAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { recordedFlowAssertion } from "./recorded-flow";
import { scratchActions } from "./test-kit";

const { dir, action, simulate, cleanUp } = scratchActions();
afterAll(cleanUp);

const promptAndQueue = action("Ask", `
  const prompt = Prompt.create();
  prompt.title = "Pick";
  prompt.message = "First line\\n\\nThird line";
  prompt.addTextField("note", "Note");
  prompt.addButton("Go", "go");
  prompt.show();
  const next = Draft.create();
  next.content = "# Next Draft";
  app.queueAction(Action.find("Later"), next);
`);

const runOnce = () => {
  const sim = simulate({ ...promptAndQueue, Later: { callbackApp: "Shortcuts" } }, { answers: { Pick: "go" } });
  sim.run("Ask");
  return sim;
};

describe("transcript", () => {
  test("indents a prompt's message, fields and buttons, and a queued action's draft, under the event", () => {
    expect(runOnce().transcript.slice(0, 7)).toEqual([
      "run: Ask",
      "prompt: Pick",
      "    message: First line",
      "",
      "             Third line",
      "    fields: note (textField)",
      "    buttons: Go",
    ]);
    expect(runOnce().transcript.slice(7, 9)).toEqual(["queue: Later", "    draft: Next Draft"]);
  });
});

type Check = { passed: boolean; message: string };

const fakeTest = () => {
  const checks: Check[] = [];
  return {
    checks,
    assert: (passed: boolean, message: string) => void checks.push({ passed, message }),
    assertLines: (actual: string[], expected: string[], message: string) =>
      void checks.push({ passed: JSON.stringify(actual) == JSON.stringify(expected), message }),
  };
};

describe("recorded flows", () => {
  const recordings = join(dir, "flows");
  const run = { transcript: ["run: Ask", "    message: Hi"] };

  test("a missing recording fails and says how to record it", () => {
    const test = fakeTest();
    recordedFlowAssertion({ record: false, dir: recordings })(test, "area/flow", run);
    expect(test.checks).toEqual([{ passed: false, message: expect.stringContaining('bun run test --record area/flow') }]);
  });

  test("--record writes the transcript, and later runs compare against it", () => {
    const recorder = fakeTest();
    recordedFlowAssertion({ record: true, dir: recordings })(recorder, "area/flow", run);
    expect(readFileSync(join(recordings, "area", "flow.events"), "utf8")).toBe("run: Ask\n    message: Hi\n");
    expect(recorder.checks[0].passed).toBe(true);

    const same = fakeTest();
    recordedFlowAssertion({ record: false, dir: recordings })(same, "area/flow", run);
    expect(same.checks[0].passed).toBe(true);

    const changed = fakeTest();
    recordedFlowAssertion({ record: false, dir: recordings })(changed, "area/flow", { transcript: ["run: Ask"] });
    expect(changed.checks[0].passed).toBe(false);
  });
});
