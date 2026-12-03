import { afterAll, describe, expect, test } from "bun:test";
import { scratchActions } from "../simulator/test-kit";
import { terminalAnswerer } from "./terminal";

const { action, simulate, cleanUp } = scratchActions();
afterAll(cleanUp);

const typing = (lines: string[]) => {
  const written: string[] = [];
  const io = { readLine: () => lines.shift(), write: (text: string) => written.push(text) };
  return { terminal: terminalAnswerer(io), output: () => written.join(""), left: () => lines.length };
};

const report = `app.displayInfoMessage(JSON.stringify({ shown, button: prompt.buttonPressed, fields: prompt.fieldValues }));`;

const everyField = action("Every field", `
  const prompt = Prompt.create();
  prompt.title = "Trip";
  prompt.message = "Where to?";
  prompt.addLabel("note", "Fill in the trip");
  prompt.addTextField("city", "City", "Boston");
  prompt.addTextView("notes", "Notes", "");
  prompt.addSwitch("overnight", "Overnight", false);
  prompt.addSelect("bags", "Bags", ["carry-on", "checked", "backpack"], [], true);
  prompt.addPicker("score", "Score", [["0", "1", "2"], ["0", "1"]], [0, 0]);
  prompt.addDatePicker("leaving", "Leaving", new Date(2026, 9, 14, 9, 0));
  prompt.addButton("Save", "save", true);
  prompt.addButton("Skip", "skip");
  const shown = prompt.show();
  ${report}
`);

const shownMessage = (events: string[]) => JSON.parse(events.find((event) => event.startsWith("message(info): "))!.slice(15));

describe("answering in the terminal", () => {
  test("fills every field type, re-asking a field after invalid input, then presses a button", () => {
    const { terminal, output, left } = typing([
      "Portland",
      "Line one\\nline two",
      "maybe",
      "y",
      "checked, 2",
      "1",
      "2, 1",
      "2026-13-01",
      "2026-10-20T07:30",
      "9",
      "Skip",
    ]);
    const sim = simulate(everyField, { terminal });
    const answer = shownMessage(sim.run("Every field"));

    expect(answer.shown).toBe(true);
    expect(answer.button).toBe("skip");
    expect(answer.fields).toEqual({
      city: "Portland",
      notes: "Line one\nline two",
      overnight: true,
      bags: ["checked", "backpack"],
      score: [2, 1],
      leaving: new Date(2026, 9, 20, 7, 30).toISOString(),
    });
    expect(output()).toContain("! type y or n.");
    expect(output()).toContain("! a picker's value is a list of row indexes, one per column (rows 0-2, 0-1)");
    expect(output()).toContain(`! type a date as "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM", local time.`);
    expect(output()).toContain("! type a button's number, or c to cancel.");
    expect(output()).toContain("  column 1 rows: 0 0, 1 1, 2 2\n  column 2 rows: 0 0, 1 1\n  Score (picker, Enter keeps [0,0]): ");
    expect(output()).toContain("  values: 0 carry-on, 1 checked, 2 backpack (pick any)\n  Bags (select");
    expect(output()).toContain("1) Save  2) Skip  c) cancel (Enter: Save): ");
    expect(output()).not.toContain("Where to?");
    expect(left()).toBe(0);
  });

  test("Enter keeps each field's value and presses the default button", () => {
    const { terminal } = typing(["", "", "", "", "", "", ""]);
    const answer = shownMessage(simulate(everyField, { terminal }).run("Every field"));
    expect(answer.button).toBe("save");
    expect(answer.fields.city).toBe("Boston");
    expect(answer.fields.score).toEqual([0, 0]);
  });

  test("c cancels a cancellable prompt, so show() returns false", () => {
    const { terminal } = typing(["", "", "", "", "", "", "c"]);
    const answer = shownMessage(simulate(everyField, { terminal }).run("Every field"));
    expect(answer.shown).toBe(false);
    expect(answer.button).toBeUndefined();
  });

  test("a prompt that cannot be cancelled re-asks instead of cancelling", () => {
    const sim = (terminal: ReturnType<typeof terminalAnswerer>) =>
      simulate(
        action("Must answer", `
          const prompt = Prompt.create();
          prompt.title = "Sure?";
          prompt.isCancellable = false;
          prompt.addButton("Yes", "yes");
          prompt.addButton("No", "no");
          const shown = prompt.show();
          ${report}
        `),
        { terminal },
      );
    const { terminal, output } = typing(["c", "2"]);
    expect(shownMessage(sim(terminal).run("Must answer")).button).toBe("no");
    expect(output()).not.toContain("c) cancel");
    expect(output()).toContain("! type a button's number.");
  });

  test("scripted answers come first, and the terminal answers only the rest", () => {
    const { terminal, output } = typing(["Denver", "", "", "", "", "", ""]);
    const sim = simulate(everyField, { terminal, answers: {} });
    sim.run("Every field");
    expect(output()).toContain("City (textField, Enter keeps \"Boston\"): ");

    const scripted = typing([]);
    const answered = simulate(everyField, { terminal: scripted.terminal, answers: { Trip: "skip" } });
    expect(shownMessage(answered.run("Every field")).button).toBe("skip");
    expect(scripted.output()).toBe("");
  });

  test("running out of input fails the run with the prompt's name", () => {
    const { terminal } = typing(["Portland"]);
    expect(() => simulate(everyField, { terminal }).run("Every field")).toThrow('Input ended before the prompt "Trip" was answered.');
  });
});
