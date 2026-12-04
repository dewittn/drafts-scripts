import { describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bundle } from "./community";

function scriptsDir() {
  const dir = mkdtempSync(join(tmpdir(), "community-"));
  mkdirSync(join(dir, "modules"));
  writeFileSync(join(dir, "modules/Base.js"), "class Base {}\n");
  writeFileSync(join(dir, "modules/Child.js"), 'require("modules/Base.js");\nclass Child extends Base {}\n');
  return dir;
}

describe("bundle", () => {
  test("replaces a require line with the file it names", () => {
    const out = bundle('require("modules/Base.js");\nnew Base();', scriptsDir());
    expect(out).toContain("class Base {}");
    expect(out).not.toContain("require(");
    expect(out.endsWith("new Base();")).toBe(true);
  });

  test("inlines nested requires and includes each file once", () => {
    const out = bundle('require("modules/Child.js");\nrequire("modules/Base.js");', scriptsDir());
    expect(out.match(/class Base \{\}/g)?.length).toBe(1);
    expect(out.indexOf("class Base")).toBeLessThan(out.indexOf("class Child"));
  });

  test("inlines a TypeScript source, transpiled, for a required .js", () => {
    const dir = scriptsDir();
    writeFileSync(join(dir, "modules/Typed.ts"), "class Typed {\n  label: string = \"x\";\n}\n");
    const out = bundle('require("modules/Typed.js");', dir);
    expect(out).toContain("class Typed {");
    expect(out).toContain('label = "x";');
    expect(out).not.toContain(": string");
  });

  test("fails when a required file is missing", () => {
    expect(() => bundle('require("modules/Missing.js");', scriptsDir())).toThrow();
  });
});
