import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { yamlToJSON } from "./yaml-data";

export type SettingsSource = { file: string; type: string };

const fixedSources: SettingsSource[] = [
  { file: "Library/Data/cp/settings.yaml.tpl", type: "CPSettingsSource" },
  { file: "Library/Data/cp/ui.yaml", type: "CPUISettings" },
  { file: "Library/Data/cp/destinations.yaml", type: "DestinationsFile" },
  { file: "Library/Data/cp/tables.yaml", type: "CPTablesFile" },
  { file: "Library/Data/cp/templates.yaml", type: "CPTemplatesFile" },
  { file: "Library/Data/bvr/settings.yaml.tpl", type: "BVRSettings" },
  { file: "Library/Data/bvr/ui.yaml", type: "BVRUISections" },
  { file: "Library/Data/bvr/teams.yaml", type: "TeamsFile" },
  { file: "Library/Data/bvr/forms.yaml", type: "FormsFile" },
  { file: "Library/Data/bvr/sports.yaml", type: "SportsFile" },
  { file: "Library/Data/bvr/staff.yaml.tpl", type: "StaffFile" },
  { file: "Library/Data/nr-settings.yaml", type: "NRSettings" },
  { file: "Library/Data/error-draft.yaml", type: "ErrorDraftSettings" },
  { file: "Library/Tests/fixtures/cp/sim/settings.json", type: "CPSettingsSource" },
];

const levelsDir = "Library/Data/bvr/levels";

export function settingsSources(repo: string): SettingsSource[] {
  const levels = readdirSync(join(repo, levelsDir))
    .filter((name) => name.endsWith(".yaml") && !existsSync(join(repo, levelsDir, `${name}.tpl`)))
    .sort()
    .map((name) => ({ file: `${levelsDir}/${name}`, type: "LevelSettings" }));
  return [...fixedSources, ...levels];
}

export const virtualPathFor = (repo: string, file: string) => join(repo, ".settings-check", `${file}.ts`);

export function virtualSettingsText(json: string, type: string): string {
  return `void (${json} satisfies ${type});\n`;
}

export function settingsJSON(repo: string, file: string): string {
  const text = readFileSync(join(repo, file), "utf8");
  return file.endsWith(".json") ? JSON.stringify(JSON.parse(text), null, 2) : yamlToJSON(text);
}

function deepestNodeAt(node: ts.Node, position: number): ts.Node {
  const child = node.getChildren().find((candidate) => candidate.getStart() <= position && position < candidate.getEnd());
  return child == undefined ? node : deepestNodeAt(child, position);
}

function stepName(node: ts.Node): string | undefined {
  const parent = node.parent;
  if (ts.isPropertyAssignment(node) && ts.isStringLiteral(node.name)) return node.name.text;
  if (parent != undefined && ts.isArrayLiteralExpression(parent)) return `[${parent.elements.indexOf(node as ts.Expression)}]`;
  return undefined;
}

export function propertyPath(source: ts.SourceFile, position: number): string {
  const steps: string[] = [];
  for (let node: ts.Node | undefined = deepestNodeAt(source, position); node != undefined; node = node.parent) {
    const step = stepName(node);
    if (step != undefined) steps.unshift(step);
  }
  return steps.reduce((path, step) => (step.startsWith("[") || path == "" ? `${path}${step}` : `${path}.${step}`), "") || "(top level)";
}

export type SettingsFinding = { file: string; path: string; code: number; message: string };

const leafMessage = (diagnostic: ts.Diagnostic): string => {
  const chain = diagnostic.messageText;
  if (typeof chain == "string") return chain;
  let last: ts.DiagnosticMessageChain = chain;
  while (last.next != undefined && last.next.length > 0) last = last.next[0];
  return last == chain ? chain.messageText : `${chain.messageText} ${last.messageText}`;
};

export function settingsFinding(diagnostic: ts.Diagnostic, file: string): SettingsFinding {
  const source = diagnostic.file;
  const path = source == undefined || diagnostic.start == undefined ? "(top level)" : propertyPath(source, diagnostic.start);
  return { file, path, code: diagnostic.code, message: leafMessage(diagnostic) };
}

export const describeFinding = ({ file, path, message }: SettingsFinding) => `${file}: ${path}: ${message}`;
