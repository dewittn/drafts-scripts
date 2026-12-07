import { afterAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { basename } from "node:path";
import { dateJSModuleFiles } from "./datejs";
import { scratchActions } from "./test-kit";

const { action, simulate, cleanUp } = scratchActions();
afterAll(cleanUp);

const shown = (source: string, options = {}) => {
  const sim = simulate(action("Dates", `app.displayInfoMessage(String(${source}));`), options);
  sim.run("Dates");
  return sim.events[1].replace("message(info): ", "");
};

describe("Date.js", () => {
  test("every module the datejs package loads is found, in the package's order", () => {
    const files = dateJSModuleFiles();
    expect(files.map((file) => basename(file)).slice(0, 3)).toEqual(["i18n.js", "core.js", "core-prototypes.js"]);
    expect(files.map((file) => basename(file))).toContain("extras.js");
    expect(files.every((file) => existsSync(file))).toBe(true);
  });

  test("format() gives what Drafts gave on 2026-12-06, Unicode patterns included", () => {
    expect(shown(`new Date(2026, 11, 6).format("%B Y")`)).toBe("December 2026");
    expect(shown(`new Date(2026, 11, 6).format("MMMM yyyy")`)).toBe("DecDecDecDec 26262626");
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
