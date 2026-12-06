import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { repoRoot } from "./drafts-paths";
import { describeFinding, settingsFinding, settingsSources, virtualSettingsText, type SettingsFinding } from "./settings-check";

const declarations = `
type Step = "welcome" | "openDoc";
interface SampleSettings {
  title: string;
  count?: number;
  menu: { value: Step }[];
}
`;

function findingsFor(data: unknown, types = declarations, typeName = "SampleSettings"): SettingsFinding[] {
  const files = new Map([
    ["/virtual/types.d.ts", types],
    ["/virtual/source.ts", virtualSettingsText(JSON.stringify(data, null, 2), typeName)],
  ]);
  const options: ts.CompilerOptions = { strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, lib: ["lib.es2022.d.ts"], types: [] };
  const host = ts.createCompilerHost(options);
  const defaultGetSourceFile = host.getSourceFile;
  host.getSourceFile = (fileName, version, onError, shouldCreate) => {
    const text = files.get(fileName);
    return text == undefined ? defaultGetSourceFile(fileName, version, onError, shouldCreate) : ts.createSourceFile(fileName, text, version, true);
  };
  const defaultFileExists = host.fileExists;
  host.fileExists = (fileName) => files.has(fileName) || defaultFileExists(fileName);
  const program = ts.createProgram([...files.keys()], options, host);
  const source = program.getSourceFile("/virtual/source.ts");
  return program.getSemanticDiagnostics(source).map((diagnostic) => settingsFinding(diagnostic, "Library/Data/sample.yaml"));
}

const valid = { title: "Pipeline", menu: [{ value: "welcome" }, { value: "openDoc" }] };

describe("checking a settings source against its type", () => {
  test("a source that matches passes", () => {
    expect(findingsFor(valid)).toEqual([]);
  });

  test("a misspelled key is reported with its path", () => {
    const [finding] = findingsFor({ ...valid, cuont: 3 });
    expect(describeFinding(finding)).toStartWith("Library/Data/sample.yaml: cuont: ");
    expect(finding.message).toContain("'\"cuont\"' does not exist in type 'SampleSettings'");
  });

  test("a missing required key is reported on the object that lacks it", () => {
    const [finding] = findingsFor({ menu: valid.menu });
    expect(describeFinding(finding)).toStartWith("Library/Data/sample.yaml: (top level): ");
    expect(finding.message).toContain("Property 'title' is missing");
  });

  test("a value outside a literal union is reported, so step names are not widened to string", () => {
    const [finding] = findingsFor({ ...valid, menu: [{ value: "welcome" }, { value: "openDco" }] });
    expect(finding.path).toBe("menu[1].value");
    expect(finding.message).toContain("'\"openDco\"' is not assignable to type 'Step'");
  });
});

describe("destinations", () => {
  const cpTypes = readFileSync(join(repoRoot, "src/Scripts/modules/cp/cp.d.ts"), "utf8");

  test("a destination converts only to a sheet or a note, never back into a draft", () => {
    expect(findingsFor({ blog: { convertTo: "sheet" } }, cpTypes, "Record<string, DestinationInfo>")).toEqual([]);
    const [finding] = findingsFor({ blog: { convertTo: "draft" } }, cpTypes, "Record<string, DestinationInfo>");
    expect(finding?.path).toBe("blog.convertTo");
    expect(finding?.message).toContain("'\"draft\"' is not assignable");
  });
});

describe("Things date menu", () => {
  const nrTypes = ["src/Scripts/shared/core/services.d.ts", "src/Scripts/modules/nr/nr.d.ts"]
    .map((file) => readFileSync(join(repoRoot, file), "utf8"))
    .join("\n");
  const dateMenu = (buttonValue: string) => ({
    menuTitle: "Things Date",
    menuMessage: "Pick a date",
    menuItems: [
      { type: "datePicker", data: { name: "date", options: { mode: "dateAndTime" } } },
      { type: "switch", data: { name: "reminder", initialValue: false } },
      { type: "button", data: { name: "Create", value: buttonValue } },
    ],
  });

  test("Insert Things Date needs a date and time picker named date, a reminder switch, and when or due buttons", () => {
    expect(findingsFor(dateMenu("when"), nrTypes, "ThingsDateMenu")).toEqual([]);
    const [finding] = findingsFor(dateMenu("deadline"), nrTypes, "ThingsDateMenu");
    expect(finding?.message).toContain("'\"deadline\"' is not assignable to type 'ThingsDateButton'");
  });
});

describe("settingsSources", () => {
  const sources = settingsSources(repoRoot);

  test("every source exists", () => {
    expect(sources.filter(({ file }) => !existsSync(join(repoRoot, file)))).toEqual([]);
  });

  test("never a rendered .yaml with a .yaml.tpl beside it, nor JSON under Library/Data", () => {
    const rendered = sources.filter(({ file }) => existsSync(join(repoRoot, `${file}.tpl`)));
    const json = sources.filter(({ file }) => file.startsWith("Library/Data/") && file.endsWith(".json"));
    expect([...rendered, ...json]).toEqual([]);
  });

  test("includes each level file", () => {
    expect(sources.filter(({ type }) => type == "LevelSettings").map(({ file }) => file)).toEqual([
      "Library/Data/bvr/levels/ms.yaml",
      "Library/Data/bvr/levels/us.yaml",
    ]);
  });
});

describe("switching a BVR level default off", () => {
  const bvrTypes = readFileSync(join(repoRoot, "src/Scripts/modules/bvr/bvr.d.ts"), "utf8");

  test("a team may write false for its welcome letter, game-day project and practice plan", () => {
    expect(findingsFor({ welcomeLetter: false, thingsProject: false, practicePlan: false }, bvrTypes, "TeamTemplateFiles")).toEqual([]);
  });

  test("false is rejected for a template every team needs", () => {
    const [finding] = findingsFor({ gameReport: false }, bvrTypes, "TeamTemplateFiles");
    expect(finding?.path).toBe("gameReport");
    expect(finding?.message).toContain("'boolean' is not assignable to type 'string'");
  });

  test("a level cannot switch its own default off", () => {
    const [finding] = findingsFor({ welcomeLetter: false }, bvrTypes, "LevelTemplateFiles");
    expect(finding?.path).toBe("welcomeLetter");
  });

  test("practicePlan takes only false, since the practice plan file is named after the team", () => {
    const [finding] = findingsFor({ practicePlan: "bvr/other-practice-plan.md" }, bvrTypes, "TeamTemplateFiles");
    expect(finding?.path).toBe("practicePlan");
  });
});
