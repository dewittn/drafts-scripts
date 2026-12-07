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

  test("context.cancel and context.fail let the script finish, and queued actions still run", () => {
    ["cancel", "fail"].forEach((stop) => {
      const sim = simulate({
        ...action(`Stop ${stop}`, `
          app.queueAction(Action.find("Before"), draft);
          context.${stop}("no");
          app.queueAction(Action.find("After"), draft);
          app.displayInfoMessage("still running");
        `),
        ...action("Before", `app.displayInfoMessage("queued before");`),
        ...action("After", `app.displayInfoMessage("queued after");`),
      });
      const uuid = sim.addDraft({ content: "# Email" });
      sim.run(`Stop ${stop}`, uuid);
      expect(sim.events.filter((event) => event.startsWith("message") || event.startsWith("context"))).toEqual([
        `context: ${stop}: no`,
        "message(info): still running",
        "message(info): queued before",
        "message(info): queued after",
      ]);
      expect(sim.findDraft(uuid)?.isTrashed).toBe(false);
    });
  });

  test("cancelling or failing after queueing logs a warning, since the queued actions still run", () => {
    ["cancel", "fail"].forEach((stop) => {
      const sim = simulate({
        ...action(`Queue then ${stop}`, `
          app.queueAction(Action.find("Next"), draft);
          app.queueAction(Action.find("Last"), draft);
          context.${stop}("no");
        `),
        ...action("Next", `context.${stop}("again");`),
        ...action("Last", `app.displayInfoMessage("Last ran");`),
      });
      sim.run(`Queue then ${stop}`);
      expect(sim.events).toEqual([
        `run: Queue then ${stop}`,
        "queue: Next",
        "queue: Last",
        `context: ${stop}: no`,
        `warning: ${stop} after queueing Next, Last. Queued actions still run and nothing can recall them, so queue after the work that can cancel or fail`,
        `script end: Queue then ${stop}`,
        "run: Next",
        `context: ${stop}: again`,
        "script end: Next",
        "run: Last",
        "message(info): Last ran",
        "script end: Last",
      ]);
    });
  });

  test("an action meant to run after a stop, such as Open Error Draft, is left out of the warning", () => {
    const sim = simulate({
      ...action("Error", `
        app.queueAction(Action.find("Open Error Draft"), draft);
        app.queueAction(Action.find("Next"), draft);
        context.cancel();
      `),
      ...action("Next", ``),
      "Open Error Draft": { file: join(dir, "Next.js"), queuedToRunAfterStop: true },
    });
    sim.run("Error");
    expect(sim.events).toContain(
      "warning: cancel after queueing Next. Queued actions still run and nothing can recall them, so queue after the work that can cancel or fail",
    );
  });

  test("a queued action sees its draft as last saved, even when saved after it was queued", () => {
    const sim = simulate({
      ...action("Queue then change", `
        app.queueAction(Action.find("Read"), draft);
        draft.content = "changed";
        draft.update();
      `),
      ...action("Read", `app.displayInfoMessage(draft.content);`),
    });
    const uuid = sim.addDraft({ content: "original" });
    sim.run("Queue then change", uuid);
    expect(sim.events).toContain("message(info): changed");
    expect(sim.unverified).toEqual([]);
  });

  test("Action.find returns undefined for an unknown name, and queueing it does nothing", () => {
    const sim = simulate(action("Missing", `app.queueAction(Action.find("No Such Action"), draft);`));
    sim.run("Missing");
    expect(sim.events).toContain("queue: nothing (the action is undefined, so Drafts ignores the call)");
  });

  test("template tags set on a draft carry over to an action queued on it, saved or not", () => {
    const sim = simulate({
      ...action("Tag", `
        const unsaved = new Draft();
        unsaved.setTemplateTag("probe_tag", "carried");
        app.queueAction(Action.find("Read Tag"), unsaved);
        const saved = new Draft();
        saved.setTemplateTag("probe_tag", "carried");
        saved.update();
        app.queueAction(Action.find("Read Tag"), saved);
      `),
      ...action("Read Tag", `app.displayInfoMessage(draft.getTemplateTag("probe_tag") + " " + draft.processTemplate("[[probe_tag]]"));`),
    });
    sim.run("Tag");
    expect(sim.events.filter((event) => event.startsWith("message"))).toEqual([
      "message(info): carried carried",
      "message(info): carried carried",
    ]);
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
    expect(() => sim.run("Ask")).toThrow('No answer for the prompt "Pick"');
  });

  test("an answer for a button or field the prompt lacks fails", () => {
    const button = simulate(action("Ask", promptSource(true)), { answers: { Pick: "maybe" } });
    expect(() => button.run("Ask")).toThrow('presses "maybe", but its buttons are: Go (go), Stop (Stop)');
    const field = simulate(action("Ask", promptSource(true)), { answers: { Pick: { button: "go", fields: { age: 3 } } } });
    expect(() => field.run("Ask")).toThrow("fills age, but its fields are: name");
  });
});

describe("draft write-back", () => {
  test("the global draft is written back when the script ends, undoing changes saved through another copy", () => {
    const sim = simulate(action("Copy", `
      const copy = Draft.find(draft.uuid);
      copy.content = "changed";
      copy.update();
      editor.setText("changed");
    `));
    const uuid = sim.addDraft({ content: "original" });
    sim.run("Copy", uuid);
    expect(sim.findDraft(uuid)?.content).toBe("original");
    expect(sim.events.slice(-2)).toEqual(["write back: original (undoes changes made through another copy of the draft)", "script end: Copy"]);
    expect(sim.unverified).toEqual([]);
  });

  test("undoing other changes made through a copy is flagged as not verified, since only the text is", () => {
    const sim = simulate(action("Tag", `const copy = Draft.find(draft.uuid); copy.addTag("done"); copy.update();`));
    const uuid = sim.addDraft({ content: "tagged" });
    sim.run("Tag", uuid);
    expect(sim.findDraft(uuid)?.tags).toEqual([]);
    expect(sim.unverified).toEqual(["write back: tagged (undoes tag, flag, archive or trash changes made through another copy) [not verified in Drafts]"]);
  });

  test("a draft that was not open in the editor keeps changes saved through a copy", () => {
    const sim = simulate({
      ...action("Start", `app.queueAction(Action.find("Copy"), Draft.find("OTHER"));`),
      ...action("Copy", `const copy = Draft.find(draft.uuid); copy.content = "changed"; copy.update();`),
    });
    const uuid = sim.addDraft({ content: "open" });
    sim.addDraft({ uuid: "OTHER", content: "other" });
    sim.run("Start", uuid);
    expect(sim.findDraft("OTHER")?.content).toBe("changed");
    expect(sim.events.some((event) => event.startsWith("write back"))).toBe(false);
  });

  test("changes never saved with update() are written back and flagged as not verified", () => {
    const sim = simulate(action("Edit", `draft.content = "edited";`));
    const uuid = sim.addDraft({ content: "original" });
    sim.run("Edit", uuid);
    expect(sim.findDraft(uuid)?.content).toBe("edited");
    expect(sim.unverified).toEqual(["write back: edited (saves changes the script never update()d) [not verified in Drafts]"]);
  });

  test("a write-back after the editor moved to another draft is flagged as not verified", () => {
    const sim = simulate(action("Move", `
      const copy = Draft.find(draft.uuid);
      copy.content = "changed";
      copy.update();
      editor.load(Draft.find("OTHER"));
    `));
    const uuid = sim.addDraft({ content: "original" });
    sim.addDraft({ uuid: "OTHER", content: "other" });
    sim.run("Move", uuid);
    expect(sim.findDraft(uuid)?.content).toBe("original");
    expect(sim.unverified).toEqual(["write back: original (the editor has moved to another draft) [not verified in Drafts]"]);
  });
});

describe("prompt fields", () => {
  const fieldPrompt = (name: string, add: string, read: string) =>
    action(name, `
      const prompt = Prompt.create();
      prompt.title = "Fields";
      ${add}
      prompt.addButton("OK");
      prompt.show();
      app.displayInfoMessage(${read});
    `);
  const picker = fieldPrompt("Picker", `prompt.addPicker("score", "Score", [["0", "1", "2"], ["0", "1"]]);`, `JSON.stringify(prompt.fieldValues.score)`);
  const datePicker = fieldPrompt("Date Picker", `prompt.addDatePicker("day", "Day", new Date());`, `prompt.fieldValues.day.getDate()`);
  const select = (multiple: boolean) =>
    fieldPrompt(`Select ${multiple}`, `prompt.addSelect("who", "Who", ["Ana", "Ben"], [], ${multiple});`, `prompt.fieldValues.who.join(",")`);

  test("a picker answer is a list of row indexes, one per column", () => {
    const sim = simulate(picker, { answers: { Fields: { fields: { score: [2, 1] } } } });
    sim.run("Picker");
    expect(sim.events).toContain("message(info): [2,1]");
  });

  test("a picker answer given as values, or with a row out of range, fails", () => {
    const values = simulate(picker, { answers: { Fields: { fields: { score: ["2", "1"] } } } });
    expect(() => values.run("Picker")).toThrow("a picker's value is a list of row indexes, one per column (rows 0-2, 0-1)");
    const outOfRange = simulate(picker, { answers: { Fields: { fields: { score: [3, 0] } } } });
    expect(() => outOfRange.run("Picker")).toThrow("sets score to [3,0]");
  });

  test("a date picker takes a Date and cannot be left empty", () => {
    const sim = simulate(datePicker, { answers: { Fields: { fields: { day: new Date(2026, 9, 21) } } } });
    sim.run("Date Picker");
    expect(sim.events).toContain("message(info): 21");
    const empty = simulate(datePicker, { answers: { Fields: { fields: { day: undefined } } } });
    expect(() => empty.run("Date Picker")).toThrow("a date picker cannot be left empty");
  });

  test("a date picker answer can be written as local date text, as an answers file does", () => {
    const dated = (day: string) => simulate(datePicker, { answers: { Fields: { fields: { day } } } });
    expect(dated("2026-10-21").run("Date Picker")).toContain("message(info): 21");
    expect(dated("2026-10-21T23:30").run("Date Picker")).toContain("message(info): 21");
    expect(() => dated("2026-02-30").run("Date Picker")).toThrow('in an answers file, "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM", local time');
  });

  test("a select answer is chosen from its values, one unless multiple are allowed", () => {
    const single = simulate(select(false), { answers: { Fields: { fields: { who: ["Ben"] } } } });
    single.run("Select false");
    expect(single.events).toContain("message(info): Ben");
    const multiple = simulate(select(true), { answers: { Fields: { fields: { who: ["Ana", "Ben"] } } } });
    multiple.run("Select true");
    expect(multiple.events).toContain("message(info): Ana,Ben");

    const two = simulate(select(false), { answers: { Fields: { fields: { who: ["Ana", "Ben"] } } } });
    expect(() => two.run("Select false")).toThrow("a select's value is a list of at most one of its values: Ana, Ben");
    const unknown = simulate(select(true), { answers: { Fields: { fields: { who: ["Cy"] } } } });
    expect(() => unknown.run("Select true")).toThrow("a select's value is a list of its values: Ana, Ben");
  });
});

describe("a date picker in date mode, as probed in Drafts on 2026-12-07", () => {
  const builtAt = new Date(2026, 9, 14, 7, 23, 15, 521);
  const dayPicker = (initialDate: string, mode = "date") =>
    action(`Day Picker ${initialDate} ${mode}`, `
      const p = Prompt.create();
      p.title = "Day";
      p.addDatePicker("date", "Date", ${initialDate}, { mode: "${mode}" });
      p.addButton("OK");
      const shown = p.show();
      const picked = p.fieldValues.date;
      app.displayInfoMessage([shown, p.buttonPressed, picked instanceof Date, picked.toISOString()].join(" "));
    `);
  const pickDay = (initialDate: string, answer: unknown, mode = "date") => {
    const sim = simulate(dayPicker(initialDate, mode), { now: builtAt, answers: { Day: answer as never } });
    sim.run(`Day Picker ${initialDate} ${mode}`);
    return sim;
  };
  const shownAs = (date: Date) => `message(info): true OK true ${date.toISOString()}`;
  const fromOctober14 = "new Date(2026, 9, 14, 15, 30)";

  test("with no initial date, the picked day keeps the time of day the prompt was built at", () => {
    const sim = pickDay("undefined", { fields: { date: "2026-10-13" } });
    expect(sim.events).toContain(shownAs(new Date(2026, 9, 13, 7, 23, 15, 521)));
  });

  test("with no initial date, an untouched picker gives the moment the prompt was built, and the clock does not move", () => {
    const sim = pickDay("undefined", "OK");
    expect(sim.events).toContain(shownAs(builtAt));
    expect(sim.now).toEqual(builtAt);
    expect(sim.events.filter((event) => event.startsWith("sleep"))).toEqual([]);
  });

  test("with an initial date, the picked day takes the initial date's time of day", () => {
    const sim = pickDay(fromOctober14, { fields: { date: new Date(2026, 9, 15) } });
    expect(sim.events).toContain(shownAs(new Date(2026, 9, 15, 15, 30)));
  });

  test("show() returns true and a button added with no value reports its title", () => {
    const sim = pickDay(fromOctober14, { button: "OK" });
    expect(sim.events).toContain(shownAs(new Date(2026, 9, 14, 15, 30)));
  });

  test("an answer that carries another time of day fails, since the owner can pick only a day", () => {
    expect(() => pickDay(fromOctober14, { fields: { date: "2026-10-21T09:00" } })).toThrow("a picker in date mode lets the owner pick only a day");
    expect(() => pickDay(fromOctober14, { fields: { date: new Date(2026, 9, 21, 9, 0) } })).toThrow('answer with the day ("YYYY-MM-DD")');
  });

  test("an answer at the picker's own time of day names a day, as the terminal's Enter does", () => {
    const sim = pickDay(fromOctober14, { fields: { date: "2026-10-21T15:30" } });
    expect(sim.events).toContain(shownAs(new Date(2026, 9, 21, 15, 30)));
  });

  test("a missing answer suggests the day alone", () => {
    expect(() => pickDay(fromOctober14, undefined)).toThrow('Add to the answers file: "Day": {"button":"OK","fields":{"date":"2026-10-14"}}');
  });

  test("a picker in another mode keeps the answer's own time, as before", () => {
    const sim = pickDay(fromOctober14, { fields: { date: "2026-10-21T09:00" } }, "dateAndTime");
    expect(sim.events.join("\n")).toContain(new Date(2026, 9, 21, 9, 0).toISOString());
  });
});

describe("workspaces", () => {
  test("only saved workspaces are found, and applying none resets the window to Default", () => {
    const sim = simulate(action("Switch", `
      require("shared/libraries/DraftsRuntime.js");
      DraftsRuntime.loadWorkspace("BVR");
      DraftsRuntime.loadWorkspace("BVR");
      DraftsRuntime.loadWorkspace("default", "Default");
      DraftsRuntime.loadWorkspace("default");
    `), { workspaces: ["BVR"] });
    sim.run("Switch");
    expect(sim.events.filter((event) => event.startsWith("workspace"))).toEqual([
      "workspace: BVR",
      "workspace: Default (reset, no workspace given)",
      "workspace: Default (reset, no workspace given)",
    ]);
  });

  test("app.currentWorkspace works but logs that it is deprecated", () => {
    const sim = simulate(action("Old", `app.displayInfoMessage(app.currentWorkspace.name);`));
    sim.run("Old");
    expect(sim.events).toContain("message(info): Default");
    expect(sim.actionLog).toEqual(["app.currentWorkspace is deprecated. Use app.currentWindow.currentWorkspace."]);
  });
});

describe("globals", () => {
  test("a Drafts global the simulator lacks is named in a plain Error", () => {
    const sim = simulate(action("Ask OpenAI", `new OpenAI();`));
    expect(() => sim.run("Ask OpenAI")).toThrow("Ask OpenAI used OpenAI, a Drafts global the simulator does not provide");
    try {
      sim.run("Ask OpenAI");
    } catch (error) {
      expect(error).not.toBeInstanceOf(ReferenceError);
    }
  });

  test("no selection is simulated: the selection is empty, and setting it is recorded", () => {
    const sim = simulate(action("Select", `app.displayInfoMessage(draft.selectionLength); editor.setSelectedRange(4, 2);`));
    const uuid = sim.addDraft({ content: "Some text" });
    expect(sim.run("Select", uuid)).toEqual(["run: Select", "message(info): 0", "editor: select 4 to 6", "script end: Select"]);
  });

  test("getSelectedText is empty, since no selection is simulated, and the clipboard can be seeded", () => {
    const sim = simulate(action("Read", `app.displayInfoMessage(JSON.stringify(editor.getSelectedText()) + " " + app.getClipboard());`), {
      clipboard: "https://example.com",
    });
    const uuid = sim.addDraft({ content: "Some text" });
    expect(sim.run("Read", uuid)).toContain('message(info): "" https://example.com');
  });

  test("ActionGroup.find finds only the groups in actionGroups, with their actions in order", () => {
    const sim = simulate(
      action("Groups", `
        const group = ActionGroup.find("Link Actions");
        app.displayInfoMessage(group.name + ": " + group.actions.map((each) => each.name).join(", "));
        app.displayInfoMessage(String(ActionGroup.find("Missing Group")));
      `),
      { actionGroups: { "Link Actions": ["Markdown Link", "Insert Website Title"] } },
    );
    expect(sim.run("Groups").filter((event) => event.startsWith("message"))).toEqual([
      "message(info): Link Actions: Markdown Link, Insert Website Title",
      "message(info): undefined",
    ]);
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

describe("inbox, archive and trash are one state", () => {
  const trashArchived = `const found = Draft.find("ROSTER"); found.isTrashed = true; found.update();`;
  const trashedThen = (steps: string, { fromItself = false } = {}) => {
    const target = fromItself ? "draft" : `Draft.find("ROSTER")`;
    const sim = simulate({
      ...action("Trash", trashArchived),
      ...action("Steps", `const found = ${target};\n${steps}\nfound.update();`),
    });
    sim.addDraft({ uuid: "ROSTER", content: "roster", isArchived: true });
    const other = sim.addDraft({ content: "other" });
    sim.run("Trash", other);
    sim.run("Steps", fromItself ? "ROSTER" : other);
    const { isTrashed, isArchived } = sim.findDraft("ROSTER")!;
    return { isTrashed, isArchived };
  };
  const inbox = { isTrashed: false, isArchived: false };
  const archive = { isTrashed: false, isArchived: true };

  test("trashing an archived draft takes it out of the archive", () => {
    expect(trashedThen("")).toEqual({ isTrashed: true, isArchived: false });
  });

  test("Draft.find() finds a trashed draft, in the trash and not the archive", () => {
    const sim = simulate({
      ...action("Trash", trashArchived),
      ...action("Read", `const found = Draft.find("ROSTER"); draft.content = JSON.stringify([found.isTrashed, found.isArchived]); draft.update();`),
    });
    sim.addDraft({ uuid: "ROSTER", content: "roster", isArchived: true });
    const other = sim.addDraft({ content: "other" });
    sim.run("Trash", other);
    sim.run("Read", other);
    expect(sim.findDraft(other)?.content).toBe("[true,false]");
  });

  test("isTrashed = false moves a trashed draft to the inbox, even one archived before it was trashed", () => {
    expect(trashedThen("found.isTrashed = false;")).toEqual(inbox);
  });

  test("isArchived = true moves a trashed draft to the archive, from a copy or the run's own draft", () => {
    expect(trashedThen("found.isArchived = true;")).toEqual(archive);
    expect(trashedThen("found.isArchived = true;", { fromItself: true })).toEqual(archive);
  });

  test("isTrashed = false, then isArchived = true, ends in the archive", () => {
    expect(trashedThen("found.isTrashed = false;\nfound.isArchived = true;")).toEqual(archive);
  });

  test("isArchived = true, then isTrashed = false, ends in the inbox", () => {
    expect(trashedThen("found.isArchived = true;\nfound.isTrashed = false;")).toEqual(inbox);
  });

  test("a draft seeded in both the trash and the archive is in the trash", () => {
    const sim = simulate({});
    const seeded = sim.addDraft({ content: "both", isTrashed: true, isArchived: true });
    expect(sim.findDraft(seeded)).toMatchObject({ isTrashed: true, isArchived: false });
  });
});

describe("what an error draft needs", () => {
  test("the action global names the running action, and strftime reads the simulated clock", () => {
    const sim = simulate(action("Named", `app.displayInfoMessage(action.name + " at " + strftime(new Date(), "%Y-%m-%d %H:%M"));`));
    expect(sim.run("Named")).toContain("message(info): Named at 2026-10-14 15:00");
  });

  test("a draft's permalink opens it by its uuid", () => {
    const sim = simulate(action("Link", `app.displayInfoMessage(draft.permalink);`));
    const uuid = sim.addDraft({ content: "linked" });
    expect(sim.run("Link", uuid)).toContain(`message(info): drafts://open?uuid=${uuid}`);
  });

  test("an action set to null is taken out of the registry", () => {
    const sim = simulate({ ...action("Find", `app.displayInfoMessage(String(Action.find("Record Attendance")));`), "Record Attendance": null });
    expect(sim.run("Find")).toContain("message(info): undefined");
  });
});
