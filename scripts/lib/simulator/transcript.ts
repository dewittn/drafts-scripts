import yaml from "js-yaml";
import { type DraftState, titleOf } from "./draft-store";
import { readable, type SimEvent } from "./event-log";

const indent = "    ";

type PromptDetail = { message?: string; buttons: { title: string }[]; fields: { name: string; type: string }[] };
type QueueDetail = { target: DraftState };
type RequestDetail = { body?: unknown };

const labelled = (label: string, text: string): string[] => {
  const [first, ...rest] = text.split("\n");
  const hanging = " ".repeat(label.length + 2);
  return [`${label}: ${first}`, ...rest.map((line) => `${hanging}${line}`)];
};

const promptLines = ({ message, buttons, fields }: PromptDetail): string[] => [
  ...(message ? labelled("message", `${message}`) : []),
  ...(fields.length > 0 ? labelled("fields", fields.map(({ name, type }) => `${name} (${type})`).join(", ")) : []),
  ...(buttons.length > 0 ? labelled("buttons", buttons.map(({ title }) => title).join(", ")) : []),
];

const queueLines = ({ target }: QueueDetail): string[] => labelled("draft", titleOf(target.content) || "(empty)");

const bodyLines = (body: unknown): string[] => {
  if (typeof body == "string") return labelled("body", body);
  return ["body:", ...yaml.dump(body, { lineWidth: -1, noRefs: true }).trimEnd().split("\n").map((line) => `  ${line}`)];
};

const requestLines = ({ body }: RequestDetail): string[] => (body == undefined ? [] : bodyLines(body));

const detailLines: Record<string, (detail: never) => string[]> = {
  prompt: promptLines,
  queue: queueLines,
  http: requestLines,
  callback: requestLines,
};

const linesFor = (entry: SimEvent): string[] => {
  const format = detailLines[entry.type];
  if (format == undefined || entry.detail == undefined) return [];
  return format(entry.detail as never);
};

export const transcript = (entries: SimEvent[]): string[] =>
  entries.flatMap((entry) => [readable(entry), ...linesFor(entry).map((line) => `${indent}${line}`.trimEnd())]);
