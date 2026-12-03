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

  test("fills [[date|format]] from the simulated clock", () => {
    expect(processed("[[date|%A %m/%d/%Y %I:%M %p]]").clipboard).toBe("Wednesday 10/14/2026 03:00 PM");
  });

  test("a Drafts tag the simulator does not fill in fails the run", () => {
    expect(() => processed("[[title]]")).toThrow("draft.processTemplate() met [[title]]");
    expect(() => processed("[[date|%Q]]")).toThrow("strftime %Q is not simulated");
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

describe("GitHubMarkdown", () => {
  test("is a labelled stand-in that returns the Markdown under a marker, not HTML", () => {
    const sim = simulate(action("Render", `const md = GitHubMarkdown.create(); md.hardBreaks = true; app.setClipboard(md.render("**Hi**"));`));
    sim.run("Render");
    expect(sim.clipboard).toBe("<!-- GitHubMarkdown is not simulated: the Markdown below was not rendered -->\n**Hi**");
  });
});

describe("adjustDate()", () => {
  test("moves a date by each (+|-)(integer) (unit) in the expression", () => {
    const sim = simulate(
      action("Adjust", `app.setClipboard(adjustDate(new Date(2026, 0, 15, 12), "+1 month -12 hours +30 minutes").toString());`),
    );
    sim.run("Adjust");
    expect(new Date(sim.clipboard)).toEqual(new Date(2026, 1, 15, 0, 30));
  });

  test("an expression it cannot read fails the run", () => {
    const sim = simulate(action("Adjust", `adjustDate(new Date(), "next week");`));
    expect(() => sim.run("Adjust")).toThrow('adjustDate() cannot read "next week"');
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
