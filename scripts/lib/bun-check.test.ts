import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fullMessage, parseCheckErrors, runBunCheck, shortMessage } from "./bun-check";

const dir = realpathSync(mkdtempSync(join(tmpdir(), "bun-check-")));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function check(sources: Record<string, string>, compilerOptions: Record<string, unknown> = {}) {
  Object.entries(sources).forEach(([name, text]) => writeFileSync(join(dir, name), text));
  const config = { compilerOptions: { strict: true, noEmit: true, types: [], ...compilerOptions }, files: Object.keys(sources) };
  writeFileSync(join(dir, "project.json"), JSON.stringify(config));
  return runBunCheck(dir, "project.json");
}

describe("runBunCheck", () => {
  test("a clean project has no errors", async () => {
    expect(await check({ "clean.ts": "const count: number = 1;" })).toEqual({ errors: [], stoppedEarly: false });
  });

  test("an error carries its file, position, code and message", async () => {
    const { errors } = await check({ "wrong.ts": 'const fine = 1;\nconst count: number = "one";' });
    expect(errors).toEqual([
      { file: join(dir, "wrong.ts"), line: 2, column: 7, code: 2322, messageLines: ["Type 'string' is not assignable to type 'number'."] },
    ]);
  });

  test("a syntax error says the other files were not checked", async () => {
    const { errors, stoppedEarly } = await check({ "broken.ts": "const = ;", "wrong.ts": 'const count: number = "one";' });
    expect(errors.map(({ file }) => file)).toEqual([join(dir, "broken.ts")]);
    expect(stoppedEarly).toBe(true);
  });

  test("a bad compiler option is an error, not a pass", async () => {
    const { errors } = await check({ "clean.ts": "const count: number = 1;" }, { noSuchOption: true });
    expect(errors.map(({ code }) => code)).toEqual([5023]);
  });

  test("a missing project is an error, not a pass", async () => {
    const { errors } = await runBunCheck(dir, "missing.json");
    expect(errors.map(({ code, file }) => ({ code, file }))).toEqual([{ code: 5058, file: undefined }]);
  });
});

describe("messages", () => {
  const [error] = parseCheckErrors(
    [
      "a.ts(5,3): error TS2345: Argument of type 'B' is not assignable to parameter of type 'A'.",
      "  Types of property 'x' are incompatible.",
      "    Type 'string' is not assignable to type 'number'.",
      "  Another reason.",
    ].join("\n"),
  );

  test("the full message keeps every line, spaced as the baseline has them", () => {
    expect(fullMessage(error)).toContain("type 'A'.   Types of property 'x' are incompatible.     Type 'string'");
  });

  test("the short message is the first line and the deepest cause under it", () => {
    expect(shortMessage(error)).toBe(
      "Argument of type 'B' is not assignable to parameter of type 'A'. Type 'string' is not assignable to type 'number'.",
    );
  });

  test("a line in no known form stops the check instead of being dropped", () => {
    expect(() => parseCheckErrors("panic: something else")).toThrow("cannot read: panic: something else");
  });
});
