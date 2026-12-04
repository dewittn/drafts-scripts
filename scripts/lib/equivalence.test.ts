import { describe, expect, test } from "bun:test";
import { firstMismatch, originalPathFor } from "./equivalence";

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
