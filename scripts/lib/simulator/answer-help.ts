import { defaultButton, isDate, isDayPicker, listButtons } from "./answer-check";
import type { Answer, Field, ShownPrompt } from "./prompt";

const pad = (number: number) => `${number}`.padStart(2, "0");

export const formatLocalDate = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;

const jsonValue = (value: unknown): unknown => (isDate(value) ? formatLocalDate(value) : value);

const answerValue = (field: Field): unknown => (isDayPicker(field) ? formatLocalDate(field.value as Date).slice(0, 10) : jsonValue(field.value));

export const fillableFields = (fields: Field[]): Field[] => fields.filter((field) => field.type != "label");

export const numbered = (items: unknown[]): string => items.map((item, index) => `${index} ${item}`).join(", ");

function optionLines(field: Field): string[] {
  if (field.type == "select") {
    return [`values${field.allowMultiple ? " (pick any)" : " (pick one at most)"}: ${(field.options as string[]).join(", ")}`];
  }
  if (field.type == "picker") return (field.options as unknown[][]).map((column, index) => `column ${index + 1} rows: ${numbered(column)}`);
  if (isDayPicker(field)) return ['mode: date (pick a day, "YYYY-MM-DD"; it keeps the time of day it shows now)'];
  return [];
}

function fieldLines(field: Field): string[] {
  const label = field.label ? ` "${field.label}"` : "";
  const now = field.type == "label" ? "" : ` now ${JSON.stringify(jsonValue(field.value))}`;
  return [`${field.name} (${field.type})${label}${now}`, ...optionLines(field).map((line) => `  ${line}`)];
}

export function describePrompt({ message, fields, buttons, isCancellable }: ShownPrompt): string[] {
  return [
    ...(message ? [`message: ${message.split("\n").join("\n         ")}`] : []),
    ...(fields.length > 0 ? ["fields:", ...fields.flatMap(fieldLines).map((line) => `  ${line}`)] : []),
    `buttons: ${listButtons(buttons) || "none"}`,
    `cancellable: ${isCancellable ? "yes" : "no"}`,
  ];
}

export function suggestedAnswer({ fields, buttons }: ShownPrompt): Answer {
  const button = defaultButton(buttons)?.value ?? "";
  const fillable = fillableFields(fields);
  if (fillable.length == 0) return button;
  return { button, fields: Object.fromEntries(fillable.map((field) => [field.name, answerValue(field)])) };
}

function addAnswerLine(prompt: ShownPrompt, scripted: Answer | Answer[] | undefined): string {
  const entry = JSON.stringify(suggestedAnswer(prompt));
  if (!Array.isArray(scripted)) return `Add to the answers file: ${JSON.stringify(prompt.title)}: ${entry}`;
  return (
    `answers[${JSON.stringify(prompt.title)}] is a list of ${scripted.length}, one per showing, but this is showing ${prompt.showing}. ` +
    `Add another entry to the list: ${entry}`
  );
}

export function missingAnswerMessage(prompt: ShownPrompt, scripted: Answer | Answer[] | undefined): string {
  return [
    `No answer for the prompt "${prompt.title}".`,
    ...describePrompt(prompt).map((line) => `  ${line}`),
    addAnswerLine(prompt, scripted),
    "Edit the values to the answer you want. A button is named by its value or title, a picker takes row indexes, " +
      'a date picker takes "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM" (only "YYYY-MM-DD" in date mode), and { "cancel": true } cancels a cancellable prompt.',
  ].join("\n");
}
