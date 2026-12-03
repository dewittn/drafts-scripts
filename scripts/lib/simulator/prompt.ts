import { type EventLog, type Failures, strict } from "./event-log";

export type AnswerDetail = { button?: string; fields?: Record<string, unknown>; cancel?: boolean };
export type Answer = string | AnswerDetail;
export type Answers = Record<string, Answer | Answer[]>;

type Button = { title: string; value: string; isDefault: boolean };
type Field = { type: string; name: string; label?: string; value?: unknown; options?: unknown };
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

function checkFields(title: string, fields: Field[], answered: Record<string, unknown>, failures: Failures): void {
  const names = fields.map((field) => field.name);
  const unknown = Object.keys(answered).filter((name) => !names.includes(name));
  if (unknown.length == 0) return;
  throw failures.record(`The answer for the prompt "${title}" fills ${unknown.join(", ")}, but its fields are: ${names.join(", ") || "none"}.`);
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
      addSelect(name: string, label: string, values: string[] = [], selectedValues: string[] = []) {
        addField("select", name, label, [...selectedValues], values);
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
