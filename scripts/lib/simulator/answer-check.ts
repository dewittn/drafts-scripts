import type { AnswerDetail, Button, Field, ShownPrompt } from "./prompt";

export const listButtons = (buttons: Button[]) => buttons.map(({ title, value }) => `${title} (${value})`).join(", ");

const runtimeDocPrompts = `See "Prompts and previews" in docs/reference/drafts-runtime.md.`;

const localDatePattern = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?$/;

export const localDateFormat = `"YYYY-MM-DD" or "YYYY-MM-DDTHH:MM", local time`;

export function parseLocalDate(text: string): Date | undefined {
  const match = localDatePattern.exec(text.trim());
  if (match == null) return undefined;
  const [year, month, day, hours = "0", minutes = "0", seconds = "0"] = match.slice(1);
  const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hours), Number(minutes), Number(seconds));
  const sameDay = date.getFullYear() == Number(year) && date.getMonth() == Number(month) - 1 && date.getDate() == Number(day);
  return sameDay ? date : undefined;
}

export const isDate = (value: unknown): value is Date =>
  Object.prototype.toString.call(value) == "[object Date]" && !Number.isNaN((value as Date).getTime());

export function defaultButton(buttons: Button[]): Button | undefined {
  return buttons.find((button) => button.isDefault) ?? buttons[0];
}

export function findButton(buttons: Button[], wanted?: string): Button | undefined {
  if (wanted == undefined && buttons.length == 1) return buttons[0];
  return buttons.find((button) => button.value == wanted) ?? buttons.find((button) => button.title == wanted);
}

function pickerProblem({ options }: Field, value: unknown): string | undefined {
  const columns = options as unknown[][];
  const inRange = (row: unknown, column: number) => Number.isInteger(row) && (row as number) >= 0 && (row as number) < columns[column].length;
  if (Array.isArray(value) && value.length == columns.length && value.every(inRange)) return undefined;
  const rows = columns.map((column) => `0-${column.length - 1}`).join(", ");
  return `a picker's value is a list of row indexes, one per column (rows ${rows}), not the values. ${runtimeDocPrompts}`;
}

export const isDayPicker = ({ type, options }: Field): boolean =>
  type == "datePicker" && (options as { mode?: unknown } | undefined)?.mode == "date";

const msOfDay = (date: Date) => ((date.getHours() * 60 + date.getMinutes()) * 60 + date.getSeconds()) * 1000 + date.getMilliseconds();

export const onDayAtTimeOf = (day: Date, time: Date): Date =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate(), time.getHours(), time.getMinutes(), time.getSeconds(), time.getMilliseconds());

const namesOnlyADay = (field: Field, value: Date) => msOfDay(value) == 0 || msOfDay(value) == msOfDay(field.value as Date);

function datePickerProblem(field: Field, value: unknown): string | undefined {
  if (!isDate(value)) {
    return `a date picker cannot be left empty and gives a Date (in an answers file, ${localDateFormat}). ${runtimeDocPrompts}`;
  }
  if (!isDayPicker(field) || namesOnlyADay(field, value)) return undefined;
  return (
    `a picker in date mode lets the owner pick only a day, so answer with the day ("YYYY-MM-DD"). ` +
    `Drafts gives back that day at the time of day the picker starts with. ${runtimeDocPrompts}`
  );
}

function selectProblem({ options, allowMultiple }: Field, value: unknown): string | undefined {
  const values = options as string[];
  const chosen = Array.isArray(value) ? value : [];
  const fits = Array.isArray(value) && chosen.every((item) => values.includes(item)) && (allowMultiple || chosen.length <= 1);
  if (fits) return undefined;
  return `a select's value is a list of ${allowMultiple ? "its values" : "at most one of its values"}: ${values.join(", ")}.`;
}

const fieldProblems: Record<string, (field: Field, value: unknown) => string | undefined> = {
  picker: pickerProblem,
  datePicker: datePickerProblem,
  select: selectProblem,
};

export const fieldProblem = (field: Field, value: unknown): string | undefined => fieldProblems[field.type]?.(field, value);

function buttonProblem({ title, buttons }: ShownPrompt, wanted?: string): string | undefined {
  if (findButton(buttons, wanted) != undefined) return undefined;
  return `The answer for the prompt "${title}" presses "${wanted}", but its buttons are: ${listButtons(buttons)}.`;
}

function unknownFieldProblem({ title, fields }: ShownPrompt, answered: Record<string, unknown>): string | undefined {
  const names = fields.map((field) => field.name);
  const unknown = Object.keys(answered).filter((name) => !names.includes(name));
  if (unknown.length == 0) return undefined;
  return `The answer for the prompt "${title}" fills ${unknown.join(", ")}, but its fields are: ${names.join(", ") || "none"}.`;
}

function fieldValueProblem({ title, fields }: ShownPrompt, answered: Record<string, unknown>): string | undefined {
  for (const field of fields.filter((each) => each.name in answered)) {
    const problem = fieldProblem(field, answered[field.name]);
    if (problem != undefined) return `The answer for the prompt "${title}" sets ${field.name} to ${JSON.stringify(answered[field.name])}, but ${problem}`;
  }
  return undefined;
}

export function answerProblem(prompt: ShownPrompt, answer: AnswerDetail): string | undefined {
  if (answer.cancel) {
    return prompt.isCancellable ? undefined : `The answer for the prompt "${prompt.title}" cancels it, but it is not cancellable.`;
  }
  const answered = answer.fields ?? {};
  return buttonProblem(prompt, answer.button) ?? unknownFieldProblem(prompt, answered) ?? fieldValueProblem(prompt, answered);
}

const asDate = (value: unknown) => (typeof value == "string" ? (parseLocalDate(value) ?? value) : value);

export function withDates(fields: Field[], answer: AnswerDetail): AnswerDetail {
  if (answer.fields == undefined) return answer;
  const dated = Object.entries(answer.fields).map(([name, value]) => {
    const isDatePicker = fields.some((field) => field.name == name && field.type == "datePicker");
    return [name, isDatePicker ? asDate(value) : value];
  });
  return { ...answer, fields: Object.fromEntries(dated) };
}
