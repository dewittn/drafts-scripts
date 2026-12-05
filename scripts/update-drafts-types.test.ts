import { describe, expect, test } from "bun:test";
import { patchStringMaps, patchTupleArrays } from "./update-drafts-types";

describe("patchTupleArrays", () => {
  test("rewrites a one-element tuple as an array", () => {
    expect(patchTupleArrays("    lines: [string]")).toBe("    lines: string[]");
  });

  test("leaves comments alone", () => {
    expect(patchTupleArrays("     * lines: [string]")).toBe("     * lines: [string]");
  });
});

describe("patchStringMaps", () => {
  test("rewrites the { string: any } typo as a string map", () => {
    expect(patchStringMaps("    previewValues: { string: any }")).toBe("    previewValues: { [x: string]: any }");
  });

  test("leaves comments alone", () => {
    expect(patchStringMaps("    * values: { string: any }")).toBe("    * values: { string: any }");
  });

  test("is idempotent", () => {
    const patched = patchStringMaps("    configuredValues: { string: any }");
    expect(patchStringMaps(patched)).toBe(patched);
  });
});
