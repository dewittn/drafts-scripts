import { afterAll, describe, expect, test } from "bun:test";
import { scratchActions } from "./test-kit";

const { action, simulate, cleanUp } = scratchActions();
afterAll(cleanUp);

const runtime = `require("shared/libraries/DraftsRuntime.js");`;
const ui = `require("shared/libraries/DraftsUI.js");`;

describe("DraftsRuntime in a run", () => {
  test("cancelling or failing skips later queues, and a queued action starts with the flag cleared", () => {
    ["cancel", "fail"].forEach((stop) => {
      const sim = simulate({
        ...action(`Stop ${stop}`, `
          ${runtime}
          DraftsRuntime.queueAction("Next", draft);
          DraftsRuntime.${stop}("no");
          DraftsRuntime.queueAction("Skipped", draft);
        `),
        ...action("Next", `${runtime} DraftsRuntime.queueAction("Last", draft);`),
        ...action("Skipped", `app.displayInfoMessage("Skipped ran");`),
        ...action("Last", `app.displayInfoMessage("Last ran");`),
      });
      sim.run(`Stop ${stop}`);
      expect(sim.events).toEqual([
        `run: Stop ${stop}`,
        "queue: Next",
        `context: ${stop}: no`,
        `warning: ${stop} after queueing Next. Queued actions still run and nothing can recall them, so queue after the work that can cancel or fail`,
        `script end: Stop ${stop}`,
        "run: Next",
        "queue: Last",
        "script end: Next",
        "run: Last",
        "message(info): Last ran",
        "script end: Last",
      ]);
      const outcome = stop == "cancel" ? "was cancelled" : "failed";
      expect(sim.actionLog).toEqual([`Skipped queueing "Skipped": the run ${outcome} (no).`]);
    });
  });

  test("an error shown through a DraftsUI instance cancels, so a later queue is skipped", () => {
    const sim = simulate({
      ...action("Error then queue", `
        ${ui}
        new DraftsUI().displayErrorMessage("Broken");
        DraftsRuntime.queueAction("Next", draft);
      `),
      ...action("Next", `app.displayInfoMessage("Next ran");`),
    });
    sim.run("Error then queue");
    expect(sim.events).toEqual([
      "run: Error then queue",
      "clipboard: Broken",
      "message(error): Broken",
      "context: cancel: Broken",
      "script end: Error then queue",
    ]);
    expect(sim.actionLog).toContain('Skipped queueing "Next": the run was cancelled (Broken).');
  });

  test("a missing action loads DraftsUI on demand to report it, and does not stop the run", () => {
    const sim = simulate({
      ...action("Queue missing", `
        ${runtime}
        DraftsRuntime.queueAction("No Such Action", draft);
        DraftsRuntime.queueAction("Next", draft);
      `),
      ...action("Next", `app.displayInfoMessage("Next ran");`),
    });
    sim.run("Queue missing");
    expect(sim.events).toEqual([
      "run: Queue missing",
      'clipboard: No Drafts action named "No Such Action". | - function: "DraftsRuntime.queueAction()"',
      'message(error): No Drafts action named "No Such Action".',
      "queue: Next",
      "script end: Queue missing",
      "run: Next",
      "message(info): Next ran",
      "script end: Next",
    ]);
  });
});
