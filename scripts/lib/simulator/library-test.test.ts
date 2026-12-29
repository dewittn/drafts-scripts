import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { libraryTestFiles, runLibraryTest } from "./library-test";

const dir = mkdtempSync(join(tmpdir(), "library-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function runScript(body: string) {
  const file = join(dir, "sample-test.js");
  writeFileSync(file, `require("../Tests/fixtures/assertions.js");\nconst test = new TestAssertions("Sample");\n${body}\n`);
  return () => runLibraryTest(file, { record: false });
}

describe("runLibraryTest", () => {
  test("a script whose assertions hold passes", () => {
    expect(runScript('test.assertEqual(1, 1, "one is one");\ntest.summary();')).not.toThrow();
  });

  test("a failed assertion fails the test, naming each failure and none of the passes", () => {
    const run = runScript('test.assert(true, "holds");\ntest.assertEqual(1, 2, "one is two");\ntest.assert(false, "breaks");\ntest.summary();');
    expect(run).toThrow("❌ one is two (expected: 2, got: 1)\n❌ breaks");
    expect(run).not.toThrow("holds");
  });

  test("a Drafts global nothing stands in for fails the test", () => {
    expect(runScript("editor.getText();\ntest.summary();")).toThrow("editor is not defined");
  });

  test("a script that stops early still reports the assertions that had failed", () => {
    expect(runScript('test.assert(false, "breaks");\nthrow new Error("stopped");')).toThrow("❌ breaks\nstopped");
  });

  test("a script that never calls test.summary() fails, because nothing would report its failures", () => {
    expect(runScript('test.assert(false, "breaks");')).toThrow("test.summary()");
  });
});

describe("libraryTestFiles", () => {
  test("finds unit and flow tests and leaves the fixtures out", () => {
    const files = libraryTestFiles();
    expect(files).toContain("unit/shared/dates-test.js");
    expect(files).toContain("flows/bvr/cancel-game-flow-test.js");
    expect(files.filter((file) => file.startsWith("fixtures/"))).toEqual([]);
  });
});
