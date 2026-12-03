import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { callbackSeconds } from "./clock";
import { Simulation, type SimulationOptions } from "./simulation";

const dir = mkdtempSync(join(tmpdir(), "drafts-sim-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const action = (name: string, source: string) => {
  const file = join(dir, `${name.replace(/\W+/g, "-")}.js`);
  writeFileSync(file, source);
  return { [name]: { file } };
};

const simulate = (actions: SimulationOptions["actions"], options: SimulationOptions = {}) =>
  new Simulation({ now: new Date(2026, 9, 14, 15, 0), ...options, actions });

describe("runs", () => {
  test("each run gets fresh globals and class statics, while drafts persist", () => {
    const sim = simulate({
      ...action("Count", `
        class Counter { static runs = 0; }
        Counter.runs++;
        globalThis.seen = (globalThis.seen ?? 0) + 1;
        draft.content = draft.content + "|" + Counter.runs + "," + seen;
        draft.update();
      `),
    });
    const uuid = sim.addDraft({ content: "Counts" });
    sim.run("Count", uuid);
    sim.run("Count", uuid);
    expect(sim.findDraft(uuid)?.content).toBe("Counts|1,1|1,1");
  });

  test("Draft.find returns a copy, so changes without update() are not saved", () => {
    const sim = simulate(action("Edit", `Draft.find(draft.uuid).content = "changed";`));
    const uuid = sim.addDraft({ content: "original" });
    sim.run("Edit", uuid);
    expect(sim.findDraft(uuid)?.content).toBe("original");
  });
});

describe("queue", () => {
  test("queued actions run in order after the script ends, callbacks leave and return", () => {
    const sim = simulate({
      ...action("First", `
        app.queueAction(Action.find("Callback"), draft);
        app.queueAction(Action.find("Second"), draft);
        app.displayInfoMessage("still in First");
      `),
      ...action("Second", `app.displayInfoMessage("Second ran");`),
      Callback: { callbackApp: "Shortcuts" },
    });
    sim.run("First");
    expect(sim.events).toEqual([
      "run: First",
      "queue: Callback",
      "queue: Second",
      "message(info): still in First",
      "script end: First",
      "run: Callback",
      "leave Drafts: Shortcuts (Callback)",
      "return to Drafts",
      "run: Second",
      "message(info): Second ran",
      "script end: Second",
    ]);
  });

  test("Action.find returns undefined for an unknown name, and queueing it does nothing", () => {
    const sim = simulate(action("Missing", `app.queueAction(Action.find("No Such Action"), draft);`));
    sim.run("Missing");
    expect(sim.events).toContain("queue: nothing (the action is undefined, so Drafts ignores the call)");
  });

  test("an action that keeps queueing itself is stopped", () => {
    const sim = simulate(action("Loop", `app.queueAction(Action.find("Loop"), draft);`), { maxRuns: 3 });
    expect(() => sim.run("Loop")).toThrow("More than 3 actions ran");
  });
});

describe("prompts", () => {
  const promptSource = (cancellable: boolean) => `
    const prompt = Prompt.create();
    prompt.title = "Pick";
    prompt.isCancellable = ${cancellable};
    prompt.addTextField("name", "Name", "initial");
    prompt.addButton("Go", "go");
    prompt.addButton("Stop");
    const shown = prompt.show();
    app.displayInfoMessage([shown, prompt.buttonPressed, prompt.fieldValues.name].join(" "));
  `;

  test("a scripted answer presses a button and fills fields", () => {
    const sim = simulate(action("Ask", promptSource(true)), { answers: { Pick: { button: "go", fields: { name: "Ana" } } } });
    sim.run("Ask");
    expect(sim.events).toContain("message(info): true go Ana");
  });

  test("unfilled fields keep their initial values, and a button can be named by its title", () => {
    const sim = simulate(action("Ask", promptSource(true)), { answers: { Pick: "Stop" } });
    sim.run("Ask");
    expect(sim.events).toContain("message(info): true Stop initial");
  });

  test("cancelling returns false", () => {
    const sim = simulate(action("Ask", promptSource(true)), { answers: { Pick: { cancel: true } } });
    sim.run("Ask");
    expect(sim.events).toContain("message(info): false  ");
  });

  test("cancelling a prompt that cannot be cancelled fails", () => {
    const sim = simulate(action("Ask", promptSource(false)), { answers: { Pick: { cancel: true } } });
    expect(() => sim.run("Ask")).toThrow('"Pick" cancels it, but it is not cancellable');
  });

  test("an unanswered prompt fails loudly, even when the script catches the error", () => {
    const sim = simulate(action("Ask", `try { ${promptSource(true)} } catch (error) {}`));
    expect(() => sim.run("Ask")).toThrow('No scripted answer for the prompt "Pick"');
  });

  test("an answer for a button or field the prompt lacks fails", () => {
    const button = simulate(action("Ask", promptSource(true)), { answers: { Pick: "maybe" } });
    expect(() => button.run("Ask")).toThrow('presses "maybe", but its buttons are: Go (go), Stop (Stop)');
    const field = simulate(action("Ask", promptSource(true)), { answers: { Pick: { button: "go", fields: { age: 3 } } } });
    expect(() => field.run("Ask")).toThrow("fills age, but its fields are: name");
  });
});

describe("globals", () => {
  test("a Drafts global the simulator lacks is named in a plain Error", () => {
    const sim = simulate(action("Calendar", `Calendar.find("Team");`));
    expect(() => sim.run("Calendar")).toThrow("Calendar used Calendar, a Drafts global the simulator does not provide");
    try {
      sim.run("Calendar");
    } catch (error) {
      expect(error).not.toBeInstanceOf(ReferenceError);
    }
  });

  test("a missing member of a simulated global is named", () => {
    const sim = simulate(action("HUD", `app.displayHUD("hi");`));
    expect(() => sim.run("HUD")).toThrow("app.displayHUD is not simulated");
  });

  test("alert, clipboard, URLs and context are recorded", () => {
    const sim = simulate(action("Misc", `alert("Stop"); app.setClipboard("a\\nb"); app.openURL("https://example.com"); context.fail("bad");`));
    sim.run("Misc");
    expect(sim.events.slice(1, 5)).toEqual([
      "alert: Stop (blocks until someone taps OK)",
      "clipboard: a | b",
      "url: https://example.com",
      "context: fail: bad",
    ]);
    expect(sim.clipboard).toBe("a\nb");
  });

  test("files are in memory only and writes are recorded", () => {
    const sim = simulate(action("Files", `
      const fm = FileManager.createCloud();
      const data = fm.readJSON("/Library/Data/a.json");
      fm.writeJSON("/Library/Data/b.json", { count: data.count + 1 });
      app.displayInfoMessage(String(fm.readString("/Library/Data/missing.json")));
    `), { files: { "/Library/Data/a.json": { count: 1 } } });
    sim.run("Files");
    expect(JSON.parse(sim.readFile("/Library/Data/b.json") ?? "")).toEqual({ count: 2 });
    expect(sim.events).toContain("file: write /Library/Data/b.json");
    expect(sim.events).toContain("message(info): undefined");
  });
});

describe("clock", () => {
  test("new Date() and Date.now() read the simulation clock, and callbacks move it on", () => {
    const sim = simulate({
      ...action("Time", `
        app.displayInfoMessage(new Date().toISOString() + " " + (Date.now() - draft.createdAt));
        app.displayInfoMessage(new Date(2026, 0, 2).getDate() + " " + new Date("2026-09-07").toISOString());
      `),
      Shortcut: { callbackApp: "Shortcuts" },
    });
    const start = sim.now.toISOString();
    const uuid = sim.addDraft({ content: "made now", createdAt: sim.now });
    sim.run("Time", uuid);
    sim.run("Shortcut");
    sim.run("Time", uuid);
    const later = new Date(sim.now).toISOString();
    expect(sim.events.filter((event) => event.startsWith("message"))).toEqual([
      `message(info): ${start} 0`,
      "message(info): 2 2026-09-07T00:00:00.000Z",
      `message(info): ${later} ${callbackSeconds * 1000}`,
      "message(info): 2 2026-09-07T00:00:00.000Z",
    ]);
  });

  test("seeded drafts were created a day before the clock starts", () => {
    const sim = simulate({});
    const uuid = sim.addDraft({ content: "old" });
    expect(sim.now.getTime() - (sim.findDraft(uuid)?.createdAt ?? 0)).toBe(24 * 60 * 60 * 1000);
  });
});

describe("setup", () => {
  test("unknown actions, drafts and platforms are refused", () => {
    expect(() => simulate({}).run("Nope")).toThrow('"Nope" is not in the simulator\'s action registry');
    expect(() => simulate({}).run("Record Attendance", "NO-DRAFT")).toThrow("no draft NO-DRAFT");
    expect(() => new Simulation({ platform: "macOS" as "iOS" })).toThrow('no platform "macOS"');
  });
});
