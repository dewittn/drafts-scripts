import { describe, expect, test } from "bun:test";
import yaml from "js-yaml";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { repoRoot } from "./drafts-paths";

const stepMenus = ["welcome", "useCurrentDraft", "addContent", "modifyActiveDoc", "selectDocByStatus"];

const settingsSources = [
  "Library/Data/cp/settings.yaml.tpl",
  "Library/Data/cp/ui.yaml",
  "Library/Tests/fixtures/cp/sim/settings.json",
];

function pipelineSteps(): string[] {
  const path = join(repoRoot, "src/Scripts/modules/cp/cp.d.ts");
  const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.ES2022);
  const alias = source.statements.find(
    (statement): statement is ts.TypeAliasDeclaration => ts.isTypeAliasDeclaration(statement) && statement.name.text == "PipelineStep",
  );
  if (alias == undefined || !ts.isUnionTypeNode(alias.type)) throw new Error("cp.d.ts has no PipelineStep union");
  return alias.type.types.flatMap((member) =>
    ts.isLiteralTypeNode(member) && ts.isStringLiteral(member.literal) ? [member.literal.text] : [],
  );
}

type MenuSection = { menuSettings?: { menuItems?: { type: string; data: { value?: string } }[] } };

function stepButtonValues(file: string): { menu: string; value: string | undefined }[] {
  const settings = yaml.load(readFileSync(join(repoRoot, file), "utf8")) as Record<string, MenuSection>;
  return stepMenus.flatMap((menu) =>
    (settings[menu]?.menuSettings?.menuItems ?? [])
      .filter((item) => item.type == "button")
      .map((item) => ({ menu, value: item.data.value })),
  );
}

test("PipelineStep lists the eleven steps the owner confirmed", () => {
  expect(pipelineSteps().sort()).toEqual(
    [
      "welcome", "openDoc", "modifyActiveDoc", "deleteContent", "useCurrentDraft", "addContent",
      "selectDocByStatus", "createNewDoc", "addDocToPipeline", "updateStatusOfDoc", "convertDraft",
    ].sort(),
  );
});

describe("every menu button that leads to a step names one in PipelineStep", () => {
  const steps = new Set(pipelineSteps());
  for (const file of settingsSources) {
    test(file, () => {
      const values = stepButtonValues(file);
      expect(values.length).toBeGreaterThan(0);
      expect(values.filter(({ value }) => value == undefined || !steps.has(value))).toEqual([]);
    });
  }
});
