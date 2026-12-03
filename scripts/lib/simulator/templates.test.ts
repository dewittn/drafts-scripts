import { afterAll, describe, expect, test } from "bun:test";
import { scratchActions } from "./test-kit";

const { action, simulate, cleanUp } = scratchActions();
afterAll(cleanUp);

const rendered = (template: string, data: unknown, contentType = "text") => {
  const sim = simulate(
    action("Render", `
      const mustache = MustacheTemplate.createWithTemplate(${JSON.stringify(template)});
      mustache.contentType = ${JSON.stringify(contentType)};
      app.setClipboard(mustache.render(${JSON.stringify(data)}));
    `),
  );
  sim.run("Render");
  return sim.clipboard;
};

describe("MustacheTemplate", () => {
  test("fills variables, dotted names and sections over lists and objects", () => {
    const template = "{{{title}}}: {{#games}}{{line}}; {{/games}}{{#coach}}{{name}}{{/coach}} {{team.abbr}}";
    const data = { title: "Week", games: [{ line: "Win" }, { line: "Loss" }], coach: { name: "Fixture Coach" }, team: { abbr: "FU" } };
    expect(rendered(template, data)).toBe("Week: Win; Loss; Fixture Coach FU");
  });

  test("inverted sections show for missing, false and empty values only", () => {
    const template = "{{^summary}}none{{/summary}}{{^games}} no games{{/games}}{{^title}} hidden{{/title}}";
    expect(rendered(template, { games: [], title: "Set" })).toBe("none no games");
  });

  test("keeps the newline after a section tag on its own line", () => {
    expect(rendered("{{#cc}}\nCC: {{{cc}}}\n{{/cc}}\nEnd", { cc: "a@example.com" })).toBe("\nCC: a@example.com\n\nEnd");
  });

  test("escapes {{name}} unless contentType is text, and never {{{name}}}", () => {
    expect(rendered("{{text}} {{{text}}}", { text: "<b>" }, "html")).toBe("&lt;b&gt; <b>");
    expect(rendered("{{text}}", { text: "<b>" })).toBe("<b>");
  });

  test("an unclosed section fails the run", () => {
    expect(() => rendered("{{#games}}open", {})).toThrow("MustacheTemplate: {{#games}} is never closed.");
  });
});

describe("draft.processTemplate()", () => {
  const processed = (template: string) => {
    const sim = simulate(
      action("Process", `
        draft.setTemplateTag("week_id", "W7");
        app.setClipboard(draft.processTemplate(${JSON.stringify(template)}));
      `),
    );
    sim.run("Process");
    return sim;
  };

  test("fills template tags and leaves other [[...]] as typed, flagged as not verified", () => {
    const sim = processed("# Plan [[week_id]]\n[[BVR Coaching]]");
    expect(sim.clipboard).toBe("# Plan W7\n[[BVR Coaching]]");
    expect(sim.unverified).toEqual(["template: left [[BVR Coaching]] as typed [not verified in Drafts]"]);
  });

  test("a Drafts tag the simulator does not fill in fails the run", () => {
    expect(() => processed("[[date|%Y]]")).toThrow("draft.processTemplate() met [[date|%Y]]");
  });
});

describe("draft.append()", () => {
  test("adds text after a separator, a newline unless given", () => {
    const sim = simulate(action("Append", `draft.append("two"); draft.append("three", " | "); draft.update();`));
    const uuid = sim.addDraft({ content: "one" });
    sim.run("Append", uuid);
    expect(sim.findDraft(uuid)?.content).toBe("one\ntwo | three");
  });
});

describe("Calendar", () => {
  const calendars = {
    Team: [
      { title: "Practice", startDate: "2026-10-12T15:30:00", endDate: "2026-10-12T17:00:00" },
      { title: "Game", startDate: "2026-10-20T16:00:00", endDate: "2026-10-20T17:00:00" },
    ],
  };

  test("finds calendars by name and lists the events that overlap a range", () => {
    const sim = simulate(
      action("Events", `
        const missing = Calendar.find("Other");
        const events = Calendar.find("Team").events(new Date(2026, 9, 12), new Date(2026, 9, 19));
        app.displayInfoMessage((missing == undefined) + " " + events.map((event) => event.title + " " + event.startDate.getHours()).join(", "));
      `),
      { calendars },
    );
    expect(sim.run("Events")).toEqual([
      "run: Events",
      "calendar: Team: events from 2026-10-12 to 2026-10-19",
      "message(info): true Practice 15",
      "script end: Events",
    ]);
  });
});
