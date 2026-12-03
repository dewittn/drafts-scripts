import { readSync } from "node:fs";
import { defaultButton, fieldProblem, findButton, localDateFormat, parseLocalDate } from "../simulator/answer-check";
import { fillableFields, numbered } from "../simulator/answer-help";
import type { AnswerDetail, Button, Field, ShownPrompt, Terminal } from "../simulator/prompt";
import { DraftsCLIError } from "./worlds";

export type TerminalIO = { readLine: () => string | undefined; write: (text: string) => void };
export type QuestionLook = { option: (text: string) => string; question: (text: string) => string; problem: (text: string) => string };
type Screen = TerminalIO & { look: QuestionLook };

export const plainLook: QuestionLook = {
  option: (text) => `  ${text}`,
  question: (text) => `  ${text}`,
  problem: (text) => `  ! ${text}`,
};

type Parsed = { value: unknown } | { problem: string };

const truthy = ["y", "yes", "true", "on"];
const falsy = ["n", "no", "false", "off"];

const parseSwitch = (input: string): Parsed => {
  const word = input.toLowerCase();
  if (truthy.includes(word)) return { value: true };
  if (falsy.includes(word)) return { value: false };
  return { problem: "type y or n." };
};

const parseIndexes = (input: string): Parsed => {
  const parts = input.split(",").map((part) => part.trim());
  if (parts.every((part) => /^\d+$/.test(part))) return { value: parts.map(Number) };
  return { problem: "type row indexes separated by commas, one per column." };
};

function parseSelect(input: string, field: Field): Parsed {
  if (input == "-") return { value: [] };
  const values = field.options as string[];
  const chosen = input.split(",").map((part) => part.trim()).map((part) => (/^\d+$/.test(part) ? values[Number(part)] : part));
  if (chosen.every((value) => values.includes(value))) return { value: chosen };
  return { problem: `type indexes or values from: ${numbered(values)}, separated by commas, or - for none.` };
}

const parseDate = (input: string): Parsed => {
  const date = parseLocalDate(input);
  return date == undefined ? { problem: `type a date as ${localDateFormat}.` } : { value: date };
};

const parsers: Record<string, (input: string, field: Field) => Parsed> = {
  switch: parseSwitch,
  picker: parseIndexes,
  select: parseSelect,
  datePicker: parseDate,
  textView: (input) => ({ value: input.replace(/\\n/g, "\n") }),
};

const parseField = (input: string, field: Field): Parsed => parsers[field.type]?.(input, field) ?? { value: input };

function readLine({ readLine }: TerminalIO, title: string): string {
  const line = readLine();
  if (line == undefined) throw new DraftsCLIError(`Input ended before the prompt "${title}" was answered.`);
  return line.trim();
}

function optionLines(field: Field): string[] {
  if (field.type == "select") return [`values: ${numbered(field.options as string[])} (${field.allowMultiple ? "pick any" : "pick one at most"})`];
  if (field.type == "picker") return (field.options as unknown[][]).map((column, index) => `column ${index + 1} rows: ${numbered(column)}`);
  return [];
}

function askField(io: Screen, title: string, field: Field): unknown {
  io.write(optionLines(field).map((line) => `${io.look.option(line)}\n`).join(""));
  for (;;) {
    io.write(io.look.question(`${field.label || field.name} (${field.type}, Enter keeps ${JSON.stringify(field.value)}): `));
    const input = readLine(io, title);
    if (input == "") return field.value;
    const parsed = parseField(input, field);
    const problem = "problem" in parsed ? parsed.problem : fieldProblem(field, parsed.value);
    if (problem == undefined && "value" in parsed) return parsed.value;
    io.write(`${io.look.problem(`${problem}`)}\n`);
  }
}

const buttonChoices = (buttons: Button[], isCancellable: boolean) =>
  [...buttons.map((button, index) => `${index + 1}) ${button.title}`), ...(isCancellable ? ["c) cancel"] : [])].join("  ");

function pickButton(buttons: Button[], input: string, fallback?: Button): Button | undefined {
  if (input == "") return fallback;
  if (/^\d+$/.test(input)) return buttons[Number(input) - 1];
  return findButton(buttons, input);
}

function chooseButton(io: Screen, { title, buttons, isCancellable }: ShownPrompt): AnswerDetail {
  const fallback = defaultButton(buttons);
  for (;;) {
    io.write(io.look.question(`${buttonChoices(buttons, isCancellable)}${fallback ? ` (Enter: ${fallback.title})` : ""}: `));
    const input = readLine(io, title);
    if (isCancellable && ["c", "cancel"].includes(input.toLowerCase())) return { cancel: true };
    const button = pickButton(buttons, input, fallback);
    if (button != undefined) return { button: button.value };
    io.write(`${io.look.problem(`type a button's number${isCancellable ? ", or c to cancel" : ""}.`)}\n`);
  }
}

function ask(io: Screen, prompt: ShownPrompt, problem?: string): AnswerDetail {
  if (problem != undefined) io.write(`${io.look.problem(problem)}\n`);
  const fields = Object.fromEntries(fillableFields(prompt.fields).map((field) => [field.name, askField(io, prompt.title, field)]));
  const choice = chooseButton(io, prompt);
  if (choice.cancel) return choice;
  return { ...choice, fields };
}

export const terminalAnswerer = (io: TerminalIO, look = plainLook): Terminal => {
  const screen = { ...io, look };
  return { ask: (prompt, problem) => ask(screen, prompt, problem) };
};

const newline = 10;
const decode = (bytes: number[]) => new TextDecoder().decode(new Uint8Array(bytes));

export function readStdinLine(): string | undefined {
  const bytes: number[] = [];
  const byte = new Uint8Array(1);
  for (;;) {
    const read = readByte(byte);
    if (read == 0) return bytes.length == 0 ? undefined : decode(bytes);
    if (byte[0] == newline) return decode(bytes).replace(/\r$/, "");
    bytes.push(byte[0]);
  }
}

function readByte(byte: Uint8Array): number {
  for (;;) {
    try {
      return readSync(0, byte, 0, 1, null);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code != "EAGAIN") throw error;
    }
  }
}
