import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { dateJSModuleFiles } from "./datejs";
import { scratchActions } from "./test-kit";

const { action, simulate, cleanUp } = scratchActions();
afterAll(cleanUp);

const inDrafts = JSON.parse(readFileSync(join(import.meta.dir, "datejs-in-drafts-2026-12-07.json"), "utf8"));

const shown = (source: string, options = {}) => {
  const sim = simulate(action("Dates", `app.displayInfoMessage(String(${source}));`), options);
  sim.run("Dates");
  return sim.events[1].replace("message(info): ", "");
};

const engineStatics = `["length", "name", "prototype", "now", "parse", "UTC"]`;
const engineMethod = `/^(get|set|to(Date|ISO|JSON|Locale|Time|UTC|GMT|Temporal)|valueOf|constructor|toString$)/`;

describe("Date.js", () => {
  test("loads the Datejs 1.0 Alpha-1 build and its extras, in that order", () => {
    const files = dateJSModuleFiles();
    expect(files.map((file) => basename(file))).toEqual(["date.js", "extras.js"]);
    expect(files.every((file) => existsSync(file))).toBe(true);
  });

  test("adds the same Date statics as Drafts, no more and no fewer", () => {
    const names = shown(`Object.getOwnPropertyNames(Date).filter((n) => !${engineStatics}.includes(n)).sort()`);
    expect(names.split(",")).toEqual(inDrafts.staticNames);
  });

  test("adds the same Date.prototype methods as Drafts, no more and no fewer", () => {
    const names = shown(`Object.getOwnPropertyNames(Date.prototype).filter((n) => !${engineMethod}.test(n)).sort()`);
    expect(names.split(",")).toEqual(inDrafts.prototypeNames);
  });

  test("format() gives what Drafts gave on 2026-12-06, Unicode patterns included", () => {
    expect(shown(`new Date(2026, 11, 6).format("%B Y")`)).toBe("December 2026");
    expect(shown(`new Date(2026, 11, 6).format("MMMM yyyy")`)).toBe("DecDecDecDec 26262626");
  });

  test("Date.parse() gives what Drafts gave on 2026-12-07", () => {
    expect(shown(`Date.parse("2026-12-01T15:30:45.123Z")`)).toBe("null");
    expect(shown(`Date.parse("2026-12-01T15:30:45Z").toString("yyyy-MM-dd HH:mm:ss")`)).toBe("2026-12-01 15:30:45");
    expect(shown(`Date.parse("2026-10-14") instanceof Date`)).toBe("true");
    expect(shown(`Date.parse("not a date")`)).toBe("null");
    expect(shown(`Date.parse("")`)).toBe("null");
  });

  test("new Date() still reads a timestamp correctly", () => {
    expect(shown(`new Date("2026-12-01T15:30:45.123Z").toISOString()`)).toBe("2026-12-01T15:30:45.123Z");
  });

  test("its methods read the simulated clock", () => {
    expect(shown(`new Date().format("%B Y")`, { now: new Date(2027, 0, 31, 9, 0) })).toBe("January 2027");
    expect(shown(`Date.today().addDays(1).getDate()`)).toBe("15");
  });

  test("loading it does not move the clock or log anything", () => {
    const sim = simulate(action("Nothing", ""));
    sim.run("Nothing");
    expect(sim.events).toEqual(["run: Nothing", "script end: Nothing"]);
    expect(sim.now).toEqual(new Date(2026, 9, 14, 15, 0));
  });
});
