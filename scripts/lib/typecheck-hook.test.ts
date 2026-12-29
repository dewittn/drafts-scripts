import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { repoRoot } from "./drafts-paths";
import { editReport } from "./edit-report";
import { editedFile } from "./edited-file";
import type { Finding } from "./typecheck";
import { compareWithBaseline } from "./typecheck-baseline";
import { entries, planFor } from "./typecheck-files";

const findingIn = (file: string, message = "Wrong."): Finding => ({ file, line: 1, column: 1, code: 2322, message, messageLines: [message] });

describe("editedFile", () => {
  const hookInput = (file_path: unknown) => JSON.stringify({ tool_input: { file_path } });

  test("gives the edited path from the repo root", () => {
    expect(editedFile(hookInput(join(repoRoot, "src/Actions/nr/morning-pages.js")))).toBe("src/Actions/nr/morning-pages.js");
  });

  test("is undefined when the input names no file", () => {
    expect([editedFile(hookInput(undefined)), editedFile("not json")]).toEqual([undefined, undefined]);
  });
});

describe("planFor", () => {
  test("an action checks only itself", () => {
    const action = "src/Actions/nr/morning-pages.js";
    expect(planFor(action)).toEqual({ library: false, entries: [action], tooling: false });
  });

  test("a library file checks the library and only the actions and tests that load it", () => {
    const plan = planFor("src/Scripts/modules/bvr/utils/TeamConfig.ts");
    expect(plan?.library).toBe(true);
    expect(plan?.entries).toContain("Library/Tests/unit/bvr/team-config-test.js");
    expect(plan?.entries).not.toContain("src/Actions/nr/morning-pages.js");
  });

  test("a type declaration can affect every action and test", () => {
    expect(planFor("src/Scripts/modules/cp/cp.d.ts")).toEqual({ library: true, entries, tooling: false });
  });

  test("a settings source checks the settings against their types", () => {
    expect(planFor("Library/Data/bvr/teams.yaml")).toEqual({ library: true, entries: [], tooling: false });
  });

  test("a tooling script checks only the tooling", () => {
    expect(planFor("scripts/typecheck.ts")).toEqual({ library: false, entries: [], tooling: true });
  });

  test("docs, rendered settings, third-party code and missing files are not checked", () => {
    const skipped = ["docs/README.md", "Library/Data/bvr/settings.yaml", "Library/Data/cp/ui.json", "src/Scripts/vendor/birchoutline.js", "src/Actions/nr/none.js"];
    expect(skipped.map(planFor)).toEqual(skipped.map(() => undefined));
  });
});

describe("compareWithBaseline", () => {
  const file = "scripts/typecheck.ts";
  const entry = { file, code: 2322, message: "Wrong.", line: "#!/usr/bin/env bun", count: 1 };

  test("hides as many errors as the baseline counts, and reports the next one", () => {
    const { newFindings, baselined, stale } = compareWithBaseline([findingIn(file), findingIn(file)], [entry]);
    expect({ reported: newFindings.length, baselined, stale }).toEqual({ reported: 1, baselined: 1, stale: 0 });
  });

  test("counts baselined errors that are gone", () => {
    expect(compareWithBaseline([], [entry]).stale).toBe(1);
  });
});

describe("editReport", () => {
  test("puts the edited file first, then the callers the edit broke", () => {
    const report = editReport("a.ts", [findingIn("b.js", "Broken caller."), findingIn("a.ts", "Own error.")], false);
    expect(report.split("\n")).toEqual([
      "Type errors in a.ts:",
      "a.ts(1,1): error TS2322: Own error.",
      "Type errors in files this edit can affect:",
      "b.js(1,1): error TS2322: Broken caller.",
    ]);
  });

  test("a long list of broken callers is cut short and counted", () => {
    const report = editReport("a.ts", Array.from({ length: 13 }, (_, index) => findingIn(`caller-${index}.js`)), false);
    expect(report).toContain("...and 3 more.");
    expect(report).not.toContain("caller-10.js");
  });

  test("says when a syntax error may be hiding others", () => {
    expect(editReport("a.ts", [findingIn("a.ts")], true)).toContain("stopped the check early");
  });
});
