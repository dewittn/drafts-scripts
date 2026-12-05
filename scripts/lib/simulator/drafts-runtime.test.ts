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

  test("a cancel with no message notes the skipped action without one", () => {
    const sim = simulate({
      ...action("Cancel quietly", `
        ${runtime}
        DraftsRuntime.cancel();
        DraftsRuntime.queueAction("Skipped", draft);
      `),
      ...action("Skipped", `app.displayInfoMessage("Skipped ran");`),
    });
    sim.run("Cancel quietly");
    expect(sim.events).not.toContain("run: Skipped");
    expect(sim.actionLog).toEqual(['Skipped queueing "Skipped": the run was cancelled.']);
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

describe("production code queueing through DraftsRuntime", () => {
  const linkTools = (options = {}) => {
    const sim = simulate(
      {
        "Link Tools": { file: "nr/link-tools.js" },
        ...action("Markdown Link", `app.displayInfoMessage("Markdown Link ran");`),
        ...action("Clear Clipboard", `app.setClipboard("");`),
      },
      { clipboard: "https://example.com/post", ...options },
    );
    sim.addDraft({ uuid: "NOTE", content: "# Note" });
    return sim;
  };

  test("Link Tools with a URL on the clipboard queues the group's Markdown Link, then Clear Clipboard", () => {
    const sim = linkTools({ actionGroups: { "Link Actions": ["Markdown Link"] } });
    expect(sim.run("Link Tools", "NOTE")).toEqual([
      "run: Link Tools",
      "queue: Markdown Link",
      "queue: Clear Clipboard",
      "script end: Link Tools",
      "run: Markdown Link",
      "message(info): Markdown Link ran",
      "script end: Markdown Link",
      "run: Clear Clipboard",
      "clipboard",
      "script end: Clear Clipboard",
    ]);
    expect(sim.clipboard).toBe("");
  });

  test("Link Tools with the Link Actions group missing cancels, so Clear Clipboard is not queued", () => {
    const sim = linkTools();
    const missingGroup = `Action Group 'Link Actions' was not found!"`;
    expect(sim.run("Link Tools", "NOTE")).toEqual([
      "run: Link Tools",
      `clipboard: ${missingGroup}`,
      `message(error): ${missingGroup}`,
      `context: cancel: ${missingGroup}`,
      "script end: Link Tools",
    ]);
    expect(sim.actionLog).toContain('Skipped queueing "Clear Clipboard": the run was cancelled (' + missingGroup + ").");
  });

  const template = (settings: string) => `
    require("modules/cp/templates/Template.js");
    new Template(${settings}).queueNextAction();
  `;

  test("a template queues its nextAction, reports one that does not exist, and queues nothing without one", () => {
    const sim = simulate({
      ...action("With next", template(`{ nextAction: "Next" }`)),
      ...action("Missing next", template(`{ nextAction: "No Such Action" }`)),
      ...action("No next", template("{}")),
      ...action("Next", `app.displayInfoMessage("Next ran");`),
    });
    expect(sim.run("With next")).toContain("message(info): Next ran");
    expect(sim.run("Missing next")).toContain('message(error): No Drafts action named "No Such Action".');
    const before = sim.events.length;
    sim.run("No next");
    expect(sim.events.slice(before)).toEqual(["run: No next", "script end: No next"]);
  });
});
