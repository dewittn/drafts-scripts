import { describe, expect, test } from "bun:test";
import { firstMismatch, isConversionSince, originalPathFor } from "./equivalence";

const original = [
  "class Roster {",
  "  #ui;",
  "  static file = \"roster.json\";",
  "",
  "  /**",
  "   * @param {string} name",
  "   * @returns {boolean}",
  "   */",
  "  has(name) {",
  "    this.names = this.names ?? [];",
  "    return this.names.includes(name);",
  "  }",
  "}",
].join("\n");

const typed = [
  "interface RosterUI { show(): void }",
  "class Roster {",
  "  #ui: RosterUI | undefined;",
  "  static file: string = \"roster.json\";",
  "  declare names: string[] | undefined;",
  "",
  "  has(name: string): boolean {",
  "    this.names = (this.names as string[] | undefined) ?? [];",
  "    return this.names.includes(name);",
  "  }",
  "}",
].join("\n");

describe("firstMismatch", () => {
  test("types, declare fields, interfaces and dropped JSDoc change nothing", () => {
    expect(firstMismatch(original, typed)).toBeUndefined();
  });

  test("a class field without declare emits code, so it is reported", () => {
    const mismatch = firstMismatch(original, typed.replace("declare names", "names"));
    expect(mismatch).toBeDefined();
  });

  test("a parameter property emits code, so it is reported", () => {
    const withParameterProperty = typed.replace("class Roster {", "class Roster {\n  constructor(private label: string) {}");
    expect(firstMismatch(original, withParameterProperty)).toBeDefined();
  });

  test("an enum emits code, so it is reported", () => {
    expect(firstMismatch(original, `${typed}\nenum Level { Low }`)).toBeDefined();
  });

  test("reports the first differing line of the output", () => {
    const changed = typed.replace("includes(name)", "includes(name.trim())");
    expect(firstMismatch(original, changed)?.converted).toContain("name.trim()");
  });
});

test("originalPathFor names the .js a .ts was renamed from", () => {
  expect(originalPathFor("src/Scripts/shared/core/ServiceContainer.ts")).toBe("src/Scripts/shared/core/ServiceContainer.js");
});

describe("isConversionSince", () => {
  const atBase = (paths: string[]) => (path: string) => paths.includes(path);

  test("a .ts whose .js is at the base and which is not there itself is a conversion", () => {
    expect(isConversionSince("src/Scripts/a/Team.ts", atBase(["src/Scripts/a/Team.js"]))).toBe(true);
  });

  test("a .ts already at the base was converted earlier, so later edits are not compared", () => {
    expect(isConversionSince("src/Scripts/a/Team.ts", atBase(["src/Scripts/a/Team.ts"]))).toBe(false);
  });

  test("a new .ts with no .js at the base is not a conversion", () => {
    expect(isConversionSince("src/Scripts/a/New.ts", atBase([]))).toBe(false);
  });

  test("declarations and .js files are never conversions", () => {
    expect(isConversionSince("src/Scripts/a/cp.d.ts", atBase(["src/Scripts/a/cp.d.js"]))).toBe(false);
    expect(isConversionSince("src/Scripts/a/Team.js", atBase(["src/Scripts/a/Team.js"]))).toBe(false);
  });
});
