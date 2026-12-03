import { type EventLog, type Failures, strict } from "./event-log";

export type AnswerDetail = { button?: string; fields?: Record<string, unknown>; cancel?: boolean };
export type Answer = string | AnswerDetail;
export type Answers = Record<string, Answer | Answer[]>;

type Button = { title: string; value: string; isDefault: boolean };
type Field = { type: string; name: string; label?: string; value?: unknown; options?: unknown; allowMultiple?: boolean };
type PromptDeps = { log: EventLog; answers: AnswerScript; failures: Failures };

export class AnswerScript {
  #answers: Answers;
  #shown = new Map<string, number>();

  constructor(answers: Answers = {}) {
    this.#answers = answers;
  }

  next(title: string): AnswerDetail | undefined {
    const scripted = this.#answers[title];
    const answer = Array.isArray(scripted) ? scripted[this.#count(title)] : scripted;
    return typeof answer == "string" ? { button: answer } : answer;
  }

  #count(title: string): number {
    const shown = this.#shown.get(title) ?? 0;
    this.#shown.set(title, shown + 1);
    return shown;
  }
}

const listButtons = (buttons: Button[]) => buttons.map(({ title, value }) => `${title} (${value})`).join(", ");

function chooseButton(title: string, buttons: Button[], answer: AnswerDetail, failures: Failures): Button {
  const wanted = answer.button;
  if (wanted == undefined && buttons.length == 1) return buttons[0];

  const chosen = buttons.find((button) => button.value == wanted) ?? buttons.find((button) => button.title == wanted);
  if (chosen != undefined) return chosen;
  throw failures.record(`The answer for the prompt "${title}" presses "${wanted}", but its buttons are: ${listButtons(buttons)}.`);
}

const runtimeDocPrompts = `See "Prompts and previews" in docs/reference/drafts-runtime.md.`;

const isDate = (value: unknown): value is Date =>
  Object.prototype.toString.call(value) == "[object Date]" && !Number.isNaN((value as Date).getTime());

function pickerProblem({ options }: Field, value: unknown): string | undefined {
  const columns = options as unknown[][];
  const inRange = (row: unknown, column: number) => Number.isInteger(row) && (row as number) >= 0 && (row as number) < columns[column].length;
  if (Array.isArray(value) && value.length == columns.length && value.every(inRange)) return undefined;
  const rows = columns.map((column) => `0-${column.length - 1}`).join(", ");
  return `a picker's value is a list of row indexes, one per column (rows ${rows}), not the values. ${runtimeDocPrompts}`;
}

function datePickerProblem(_field: Field, value: unknown): string | undefined {
  if (isDate(value)) return undefined;
  return `a date picker cannot be left empty and gives a Date. ${runtimeDocPrompts}`;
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

function checkFields(title: string, fields: Field[], answered: Record<string, unknown>, failures: Failures): void {
  const names = fields.map((field) => field.name);
  const unknown = Object.keys(answered).filter((name) => !names.includes(name));
  if (unknown.length > 0) {
    throw failures.record(`The answer for the prompt "${title}" fills ${unknown.join(", ")}, but its fields are: ${names.join(", ") || "none"}.`);
  }

  fields.filter((field) => field.name in answered).forEach((field) => {
    const problem = fieldProblems[field.type]?.(field, answered[field.name]);
    if (problem == undefined) return;
    throw failures.record(`The answer for the prompt "${title}" sets ${field.name} to ${JSON.stringify(answered[field.name])}, but ${problem}`);
  });
}

const initialValues = (fields: Field[]) =>
  Object.fromEntries(fields.filter((field) => field.type != "label").map((field) => [field.name, field.value]));

export function makePromptClass({ log, answers, failures }: PromptDeps) {
  const create = () => {
    const buttons: Button[] = [];
    const fields: Field[] = [];
    const addField = (type: string, name: string, label: string, value?: unknown, options?: unknown) =>
      fields.push({ type, name, label, value, options });

    const prompt = {
      title: "",
      message: "",
      isCancellable: true,
      buttonPressed: undefined as string | undefined,
      fieldValues: {} as Record<string, unknown>,

      addButton(title: string, value: string = title, isDefault = false) {
        buttons.push({ title, value, isDefault });
      },
      addLabel(name: string, label: string) {
        addField("label", name, label);
      },
      addTextField(name: string, label: string, initialText = "") {
        addField("textField", name, label, initialText);
      },
      addTextView(name: string, label: string, initialText = "") {
        addField("textView", name, label, initialText);
      },
      addPasswordField(name: string, label: string, initialValue = "") {
        addField("password", name, label, initialValue);
      },
      addSwitch(name: string, label: string, initialValue = false) {
        addField("switch", name, label, initialValue);
      },
      addDatePicker(name: string, label: string, initialDate: Date) {
        addField("datePicker", name, label, initialDate);
      },
      addPicker(name: string, label: string, columns: unknown[][] = [[]], selectedRows?: number[]) {
        addField("picker", name, label, selectedRows ?? columns.map(() => 0), columns);
      },
      addSelect(name: string, label: string, values: string[] = [], selectedValues: string[] = [], allowMultiple = false) {
        fields.push({ type: "select", name, label, value: [...selectedValues], options: values, allowMultiple });
      },

      show(): boolean {
        const { title, message } = prompt;
        log.add("prompt", title, { title, message, buttons: [...buttons], fields: [...fields] });

        const answer = answers.next(title);
        if (answer == undefined) {
          throw failures.record(`No scripted answer for the prompt "${title}" (buttons: ${listButtons(buttons)}). Add one to answers["${title}"].`);
        }
        if (answer.cancel) return cancel();

        const chosen = chooseButton(title, buttons, answer, failures);
        const answered = answer.fields ?? {};
        checkFields(title, fields, answered, failures);
        prompt.fieldValues = { ...initialValues(fields), ...answered };
        prompt.buttonPressed = chosen.value;
        return true;
      },
    };

    const cancel = () => {
      if (!prompt.isCancellable) {
        throw failures.record(`The answer for the prompt "${prompt.title}" cancels it, but it is not cancellable.`);
      }
      prompt.buttonPressed = undefined;
      return false;
    };

    return strict("prompt", prompt, failures);
  };

  return { create };
}
