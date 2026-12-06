import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, unlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createScriptContext, evaluateIn } from "./simulator/script-loader";
import { buildOutput, buildSourceTree, resolveDraftsRequire, sourcePathOf, transpileScript } from "./source-tree";

const typedScript = `if (typeof ServiceContainer == "undefined") require("shared/core/ServiceContainer.js");

interface TeamSettings {
  name: string;
  size?: number;
}

class Team {
  static registry: Record<string, Team> = {};
  #settings: TeamSettings;

  constructor(settings: TeamSettings) {
    this.#settings = settings;
  }

  score(points: [number, number], label?: string): number {
    return points[0] - points[1];
  }
}
`;

describe("transpileScript", () => {
  const output = transpileScript(typedScript);

  test("keeps the require call and its typeof guard as written", () => {
    expect(output).toContain('if (typeof ServiceContainer == "undefined")');
    expect(output).toContain('require("shared/core/ServiceContainer.js");');
  });

  test("keeps private fields, static properties and methods", () => {
    expect(output).toContain("static registry = {};");
    expect(output).toContain("#settings;");
    expect(output).toContain("this.#settings = settings;");
    expect(output).toContain("score(points, label) {");
  });

  test("drops the types", () => {
    expect(output).not.toContain("interface");
    expect(output).not.toContain("TeamSettings");
    expect(output).not.toMatch(/:\s*(string|number|Record)/);
  });

  test("adds no module wrapper or export boilerplate", () => {
    expect(output).not.toMatch(/\b(import|export|exports|__esModule|__require)\b/);
    expect(output.trimStart().startsWith("if (typeof ServiceContainer")).toBe(true);
  });
});

let repo: string;
beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "source-tree-"));
});
afterEach(() => rmSync(repo, { recursive: true, force: true }));

const write = (path: string, content: string | Uint8Array) => {
  const full = join(repo, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
  return full;
};
const read = (path: string) => readFileSync(join(repo, path));
const exists = (path: string) => existsSync(join(repo, path));

describe("buildSourceTree", () => {
  test("copies .js and other files byte for byte, with their permissions", () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x61, 0xff, 0x0d, 0x0a, 0x62]);
    write("src/Scripts/vendor/odd.js", bytes);
    write("src/Scripts/shared/core/.gitkeep", "");
    write("src/Actions/nr/run.js", "require('modules/x.js')");
    chmodSync(join(repo, "src/Actions/nr/run.js"), 0o600);

    const result = buildSourceTree(repo);

    expect(result.written.sort()).toEqual([
      "Library/Actions/nr/run.js",
      "Library/Scripts/shared/core/.gitkeep",
      "Library/Scripts/vendor/odd.js",
    ]);
    expect(new Uint8Array(read("Library/Scripts/vendor/odd.js"))).toEqual(bytes);
    expect(read("Library/Actions/nr/run.js").toString()).toBe("require('modules/x.js')");
    expect(statSync(join(repo, "Library/Actions/nr/run.js")).mode & 0o777).toBe(0o600);
  });

  test("transpiles .ts to a .js of the same path and skips .d.ts and .DS_Store", () => {
    write("src/Scripts/modules/Team.ts", typedScript);
    write("src/Scripts/modules/globals.d.ts", "declare var x: number;");
    write("src/Scripts/.DS_Store", "finder");

    expect(buildSourceTree(repo).written).toEqual(["Library/Scripts/modules/Team.js"]);
    expect(read("Library/Scripts/modules/Team.js").toString()).toBe(transpileScript(typedScript));
    expect(exists("Library/Scripts/modules/Team.ts")).toBe(false);
    expect(exists("Library/Scripts/modules/globals.d.ts")).toBe(false);
    expect(exists("Library/Scripts/.DS_Store")).toBe(false);
  });

  test("deletes outputs that have no source, and folders left empty, but leaves .DS_Store", () => {
    write("src/Scripts/keep.js", "keep");
    write("Library/Scripts/old/gone.js", "stale");
    write("Library/Scripts/old.ts", "stale");
    write("Library/Actions/.DS_Store", "finder");

    expect(buildSourceTree(repo).deleted.sort()).toEqual(["Library/Scripts/old.ts", "Library/Scripts/old/gone.js"]);
    expect(exists("Library/Scripts/old")).toBe(false);
    expect(exists("Library/Scripts/keep.js")).toBe(true);
    expect(exists("Library/Actions/.DS_Store")).toBe(true);
  });

  test("writes nothing when the output is already current", () => {
    write("src/Scripts/a.js", "a");
    write("src/Scripts/b.ts", "const b: number = 1;");
    buildSourceTree(repo);
    const past = new Date(2020, 0, 1);
    for (const file of ["Library/Scripts/a.js", "Library/Scripts/b.js"]) utimesSync(join(repo, file), past, past);

    expect(buildSourceTree(repo)).toEqual({ written: [], deleted: [] });
    expect(statSync(join(repo, "Library/Scripts/a.js")).mtime).toEqual(past);
    expect(statSync(join(repo, "Library/Scripts/b.js")).mtime).toEqual(past);
  });

  test("refuses a .ts and a .js with the same path, naming both, before writing anything", () => {
    write("src/Scripts/a.js", "a");
    write("src/Scripts/modules/Team.js", "class Team {}");
    write("src/Scripts/modules/Team.ts", "class Team {}");

    expect(() => buildSourceTree(repo)).toThrow("Scripts/modules/Team.js and Scripts/modules/Team.ts both build modules/Team.js");
    expect(exists("Library/Scripts/a.js")).toBe(false);
  });
});

describe("buildOutput", () => {
  test("follows one source file through an edit, a rename to .ts and a delete", () => {
    const source = write("src/Actions/nr/run.js", "run()");
    const target = sourcePathOf(source, repo)!;
    expect(target).toEqual({ folder: "Actions", outputName: "nr/run.js" });
    expect(buildOutput(target.folder, target.outputName, repo)).toBe("written");
    expect(buildOutput(target.folder, target.outputName, repo)).toBe("unchanged");

    renameSync(source, join(repo, "src/Actions/nr/run.ts"));
    writeFileSync(join(repo, "src/Actions/nr/run.ts"), "const n: number = 1;\nrun();");
    expect(sourcePathOf(join(repo, "src/Actions/nr/run.ts"), repo)).toEqual(target);
    expect(buildOutput(target.folder, target.outputName, repo)).toBe("written");
    expect(read("Library/Actions/nr/run.js").toString()).toBe("const n = 1;\nrun();\n");

    unlinkSync(join(repo, "src/Actions/nr/run.ts"));
    expect(buildOutput(target.folder, target.outputName, repo)).toBe("deleted");
    expect(exists("Library/Actions/nr")).toBe(false);
    expect(buildOutput(target.folder, target.outputName, repo)).toBe("absent");
  });

  test("ignores paths outside src/Scripts and src/Actions", () => {
    expect(sourcePathOf(join(repo, "src/Tests/a-test.js"), repo)).toBeUndefined();
    expect(sourcePathOf(join(repo, "Library/Scripts/a.js"), repo)).toBeUndefined();
    expect(sourcePathOf(join(repo, "src/Scripts/.DS_Store"), repo)).toBeUndefined();
  });
});

describe("resolveDraftsRequire", () => {
  test("reads Scripts and Actions from src/ and everything else from Library/", () => {
    const ui = write("src/Scripts/shared/DraftsUI.js", "");
    const action = write("src/Actions/nr/x.js", "");
    const fixture = write("Library/Tests/fixtures/assertions.js", "");
    expect(resolveDraftsRequire("shared/DraftsUI.js", repo)).toBe(ui);
    expect(resolveDraftsRequire("../Actions/nr/x.js", repo)).toBe(action);
    expect(resolveDraftsRequire("../Tests/fixtures/assertions.js", repo)).toBe(fixture);
  });

  test("finds the .ts source of a required .js, and never the build output", () => {
    const typed = write("src/Scripts/modules/Team.ts", "");
    const typedFixture = write("Library/Tests/fixtures/mocks.ts", "");
    write("Library/Scripts/modules/Built.js", "");
    expect(resolveDraftsRequire("modules/Team.js", repo)).toBe(typed);
    expect(resolveDraftsRequire("../Tests/fixtures/mocks.js", repo)).toBe(typedFixture);
    expect(resolveDraftsRequire("modules/Team.ts", repo)).toBeUndefined();
    expect(resolveDraftsRequire("modules/Built.js", repo)).toBeUndefined();
  });
});

describe("script loader", () => {
  test("loads the .ts source of a required .js through the build's transpiler", () => {
    write("lib/Team.ts", "class Team {\n  static count: number = 2;\n  #name: string = \"Fixture\";\n  get name(): string {\n    return this.#name;\n  }\n}\n");
    const entry = write("lib/entry.js", 'require("Team.js");\nvar result = `${new Team().name} ${Team.count}`;\n');
    const { context, runFile } = createScriptContext({});
    runFile(entry);
    expect(evaluateIn<string>(context, "result")).toBe("Fixture 2");
  });

  test("runs a .ts file asked for by its .js name", () => {
    write("lib/action.ts", "var ran: boolean = true;\n");
    const { context, runFile } = createScriptContext({});
    runFile(join(repo, "lib/action.js"));
    expect(evaluateIn<boolean>(context, "ran")).toBe(true);
  });
});
