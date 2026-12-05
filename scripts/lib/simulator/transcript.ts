import yaml from "js-yaml";
import { type DraftState, titleOf } from "./draft-store";
import { readable, type SimEvent } from "./event-log";

const indent = "    ";

type PromptDetail = { message?: string; buttons: { title: string }[]; fields: { name: string; type: string }[] };
type QueueDetail = { target: DraftState };
type RequestDetail = { body?: unknown };
type CallbackDetail = { parameters?: unknown };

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

const isSecretKey = (key: string) => /^(.*[_-])?(secret|token|password|api_?key)$/i.test(key) || /[a-z](Secret|Token|Password|Key)$/.test(key);

const hideSecrets = (body: unknown): unknown => {
  if (Array.isArray(body)) return body.map(hideSecrets);
  if (typeof body != "object" || body == null) return body;
  return Object.fromEntries(Object.entries(body).map(([key, value]) => [key, isSecretKey(key) ? "(hidden)" : hideSecrets(value)]));
};

const dataLines = (label: string, body: unknown): string[] => {
  if (typeof body == "string") return labelled(label, body);
  return [`${label}:`, ...yaml.dump(hideSecrets(body), { lineWidth: -1, noRefs: true }).trimEnd().split("\n").map((line) => `  ${line}`)];
};

const requestLines = ({ body }: RequestDetail): string[] => (body == undefined ? [] : dataLines("body", body));

const callbackLines = ({ parameters }: CallbackDetail): string[] => (parameters == undefined ? [] : dataLines("parameters", parameters));

const isBlank = (value: unknown) => value == undefined || value === "" || (Array.isArray(value) && value.length == 0);

const sendLines = (detail: Record<string, unknown>): string[] =>
  Object.entries(detail)
    .filter(([label, value]) => label == "body" || !isBlank(value))
    .flatMap(([label, value]) => labelled(label, Array.isArray(value) ? value.join(", ") : `${value ?? ""}`));

const detailLines: Record<string, (detail: never) => string[]> = {
  prompt: promptLines,
  queue: queueLines,
  http: requestLines,
  callback: callbackLines,
  mail: sendLines,
  "text message": sendLines,
  shortcut: sendLines,
};

const linesFor = (entry: SimEvent): string[] => {
  const format = detailLines[entry.type];
  if (format == undefined || entry.detail == undefined) return [];
  return format(entry.detail as never);
};

export const transcript = (entries: SimEvent[]): string[] =>
  entries.flatMap((entry) => [readable(entry), ...linesFor(entry).map((line) => `${indent}${line}`.trimEnd())]);
