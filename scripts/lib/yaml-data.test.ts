import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { conversionReason, convertYamlFile, convertYamlTree, jsonPathFor, yamlFiles } from "./yaml-data";

const secret = "op-secret-value-123";
const brokenYaml = `name: Fixture\napiKey: ${secret}\nmenu:\n  - a\n   b: c\n`;

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "yaml-data-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const write = (path: string, text: string) => {
  const full = join(dir, path);
  mkdirSync(join(full, ".."), { recursive: true });
  writeFileSync(full, text);
  return full;
};

describe("yamlFiles", () => {
  test("lists .yaml files in nested folders and skips other files", () => {
    const top = write("a.yaml", "a: 1");
    const nested = write("bvr/b.yaml", "b: 2");
    write("bvr/b.yaml.tpl", "b: {{ op://x }}");
    write("c.json", "{}");
    expect(yamlFiles(dir).sort()).toEqual([top, nested].sort());
  });

  test("returns nothing for a missing folder", () => {
    expect(yamlFiles(join(dir, "missing"))).toEqual([]);
  });
});

describe("convertYamlFile", () => {
  test("writes two-space JSON beside the YAML", () => {
    const path = write("ui.yaml", "menu:\n  title: Hi\n");
    expect(convertYamlFile(path)).toBe(jsonPathFor(path));
    expect(readFileSync(jsonPathFor(path), "utf8")).toBe('{\n  "menu": {\n    "title": "Hi"\n  }\n}');
  });

  test("throws on bad YAML and leaves the existing JSON alone", () => {
    const path = write("ui.yaml", brokenYaml);
    writeFileSync(jsonPathFor(path), '{"old": true}');
    expect(() => convertYamlFile(path)).toThrow();
    expect(readFileSync(jsonPathFor(path), "utf8")).toBe('{"old": true}');
  });
});

describe("conversionReason", () => {
  test("gives the YAML reason and a one-based line without quoting the file", () => {
    const path = write("ui.yaml", brokenYaml);
    let reason = "";
    try {
      convertYamlFile(path);
    } catch (error) {
      reason = conversionReason(error);
    }
    expect(reason).toMatch(/\(line 5, column \d+\)$/);
    expect(reason).not.toContain(secret);
  });

  test("passes other errors through by message", () => {
    expect(conversionReason(new Error("EACCES: permission denied"))).toBe("EACCES: permission denied");
    expect(conversionReason("plain")).toBe("plain");
  });
});

describe("convertYamlTree", () => {
  test("converts the good files and reports each bad one", () => {
    const good = write("good.yaml", "a: 1");
    const bad = write("bvr/bad.yaml", brokenYaml);
    const { converted, failures } = convertYamlTree(dir);
    expect(converted).toEqual([good]);
    expect(failures.map((failure) => failure.path)).toEqual([bad]);
    expect(existsSync(jsonPathFor(good))).toBe(true);
    expect(existsSync(jsonPathFor(bad))).toBe(false);
  });

  test("reports no failures when every file converts", () => {
    write("a.yaml", "a: 1");
    expect(convertYamlTree(dir).failures).toEqual([]);
  });
});
