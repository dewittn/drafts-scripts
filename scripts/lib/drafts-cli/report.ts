import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { actionRegistry, isCallbackAction } from "../simulator/action-registry";
import { type DraftState, sameDraft, titleOf } from "../simulator/draft-store";
import type { Simulation } from "../simulator/simulation";
import { fixturesDir, loadWorld, worldNames } from "./worlds";

export const usage = `Usage: bun run drafts <action> [--draft <file.md|uuid>] [--answers <file.json>] [--replies <file.json>] [--world <name>] [--plain]
       bun run drafts --list

Runs a Drafts action in the simulator, in one of the flow suite's fictional worlds, and prints what Drafts would show.

  <action>          A Drafts action name from the simulator's registry (quote it), or a file under src/Actions/
  --draft           Run on a Markdown file (seeded as the draft CLI-DRAFT) or on a draft the world seeds, by uuid
  --answers         JSON answers keyed by prompt title, as in a flow test. Dates: "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM"
  --replies         JSON replies for HTTP requests, callbacks and sends: { "http": [...], "callbacks": [...], "mail": [...], "messages": [...] }
  --world           The world to run in. Default: the action's folder under src/Actions/
  --list            The actions you can run and what each world seeds
  --plain           Print the plain event lines a flow recording has, even in a terminal

A prompt with no answer in the file is asked in the terminal. With no terminal, the run stops there and prints the entry to add.
In a terminal the output is laid out in sections and colored; NO_COLOR=1 keeps the layout without color.`;

const indentLines = (text: string, indent = "    ") => text.split("\n").map((line) => `${indent}${line}`.trimEnd());

function actionLines(): string[] {
  return Object.entries(actionRegistry).map(([name, action]) => {
    if (isCallbackAction(action)) return `  ${name} (opens ${action.callbackApp}; needs --world)`;
    return `  ${name} (${action.file})`;
  });
}

export function draftLine({ uuid, content, tags, isArchived, isTrashed, flagType, isFlagged }: DraftState): string {
  const marks = [tags.length > 0 ? `tags: ${tags.join(", ")}` : "", isFlagged ? `flag ${flagType}` : "", isArchived ? "archived" : "", isTrashed ? "trashed" : ""];
  const details = marks.filter(Boolean).join("; ");
  return `${uuid}  ${titleOf(content) || "(empty)"}${details ? `  [${details}]` : ""}`;
}

function fixtureFiles(world: string, folder: string, extension: string): string[] {
  const dir = join(fixturesDir, world, "sim", folder);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith(extension))
    .sort()
    .map((file) => join("Library/Tests/fixtures", world, "sim", folder, file));
}

const listed = (title: string, lines: string[]) => [`    ${title}:${lines.length == 0 ? " none" : ""}`, ...lines.map((line) => `      ${line}`)];

function worldLines(world: string): string[] {
  const sim = loadWorld(world);
  return [
    `  ${world} (Library/Tests/fixtures/${world}-sim.ts)`,
    `    workspaces: ${sim.workspaces.join(", ") || "none"}`,
    ...listed("drafts it seeds (--draft <uuid>)", sim.drafts.map(draftLine)),
    ...listed("Markdown for --draft", fixtureFiles(world, "", ".md")),
    ...listed("replies for --replies", fixtureFiles(world, "replies", ".json")),
  ];
}

export const renderList = (): string =>
  ["Actions in the registry:", ...actionLines(), "", "Worlds:", ...worldNames().flatMap(worldLines)].join("\n");

export type ChangedDraft = { change: "changed" | "created"; draft: DraftState };

function changeOf(before: DraftState[], draft: DraftState): ChangedDraft["change"] | undefined {
  const earlier = before.find((each) => each.uuid == draft.uuid);
  if (earlier == undefined) return "created";
  return sameDraft(earlier, draft) ? undefined : "changed";
}

export const changedDrafts = (before: DraftState[], after: DraftState[]): ChangedDraft[] =>
  after.flatMap((draft) => {
    const change = changeOf(before, draft);
    return change == undefined ? [] : [{ change, draft }];
  });

function section(title: string, lines: string[]): string[] {
  return ["", `${title}:`, ...(lines.length > 0 ? lines : ["  none"])];
}

export function renderSummary(before: DraftState[], sim: Simulation): string {
  const drafts = changedDrafts(before, sim.drafts).flatMap(({ change, draft }) => [`  ${change} ${draftLine(draft)}`, ...indentLines(draft.content)]);
  return [
    ...section("Drafts created or changed", drafts),
    ...section("Action log", sim.actionLog.map((line) => `  ${line}`)),
    ...section("Not verified in Drafts", sim.unverified.map((line) => `  ${line}`)),
  ].join("\n");
}
