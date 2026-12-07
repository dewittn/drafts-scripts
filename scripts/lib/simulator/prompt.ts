import { answerProblem, findButton, isDayPicker, onDayAtTimeOf, withDates } from "./answer-check";
import { missingAnswerMessage } from "./answer-help";
import type { Clock } from "./clock";
import { type EventLog, type Failures, strict } from "./event-log";

export type AnswerDetail = { button?: string; fields?: Record<string, unknown>; cancel?: boolean };
export type Answer = string | AnswerDetail;
export type Answers = Record<string, Answer | Answer[]>;

export type Button = { title: string; value: string; isDefault: boolean };
export type Field = { type: string; name: string; label?: string; value?: unknown; options?: unknown; allowMultiple?: boolean };
export type ShownPrompt = { title: string; message: string; buttons: Button[]; fields: Field[]; isCancellable: boolean; showing: number };
export type Terminal = { ask: (prompt: ShownPrompt, problem?: string) => AnswerDetail };
export type AnswerListener = (prompt: ShownPrompt, answer: AnswerDetail, typed: boolean) => void;
type PromptDeps = { log: EventLog; answers: AnswerScript; failures: Failures; clock: Clock; makeDate: (value: unknown) => Date };

const asDetail = (answer: Answer | undefined): AnswerDetail | undefined => (typeof answer == "string" ? { button: answer } : answer);

export class AnswerScript {
  #answers: Answers;
  #terminal?: Terminal;
  #listener: AnswerListener;
  #shown = new Map<string, number>();

  constructor(answers: Answers = {}, terminal?: Terminal, listener: AnswerListener = () => {}) {
    this.#answers = answers;
    this.#terminal = terminal;
    this.#listener = listener;
  }

  showing(title: string): number {
    const showing = (this.#shown.get(title) ?? 0) + 1;
    this.#shown.set(title, showing);
    return showing;
  }

  answerFor(prompt: ShownPrompt, failures: Failures): AnswerDetail {
    const scripted = this.#scripted(prompt);
    const typed = scripted == undefined;
    const answer = typed ? this.#typed(prompt, failures) : AnswerScript.#checked(prompt, withDates(prompt.fields, scripted), failures);
    this.#listener(prompt, answer, typed);
    return answer;
  }

  #typed(prompt: ShownPrompt, failures: Failures): AnswerDetail {
    if (this.#terminal == undefined) throw failures.record(missingAnswerMessage(prompt, this.#answers[prompt.title]));
    return AnswerScript.#askUntilValid(prompt, this.#terminal);
  }

  #scripted({ title, showing }: ShownPrompt): AnswerDetail | undefined {
    const scripted = this.#answers[title];
    return asDetail(Array.isArray(scripted) ? scripted[showing - 1] : scripted);
  }

  static #checked(prompt: ShownPrompt, answer: AnswerDetail, failures: Failures): AnswerDetail {
    const problem = answerProblem(prompt, answer);
    if (problem != undefined) throw failures.record(problem);
    return answer;
  }

  static #askUntilValid(prompt: ShownPrompt, terminal: Terminal): AnswerDetail {
    let problem: string | undefined;
    for (;;) {
      const answer = withDates(prompt.fields, terminal.ask(prompt, problem));
      problem = answerProblem(prompt, answer);
      if (problem == undefined) return answer;
    }
  }
}

const initialValues = (fields: Field[]) =>
  Object.fromEntries(fields.filter((field) => field.type != "label").map((field) => [field.name, field.value]));

export function makePromptClass({ log, answers, failures, clock, makeDate }: PromptDeps) {
  const pickedDays = (fields: Field[], answered: Record<string, unknown>) =>
    Object.fromEntries(
      fields.filter(isDayPicker).map(({ name, value }) => {
        const start = value as Date;
        const day = (answered[name] ?? start) as Date;
        return [name, makeDate(onDayAtTimeOf(day, start).getTime())];
      }),
    );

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
      addDatePicker(name: string, label: string, initialDate?: Date, options?: { mode?: string }) {
        const field = { type: "datePicker", name, label, value: initialDate, options };
        fields.push(isDayPicker(field) ? { ...field, value: initialDate ?? makeDate(clock.now) } : field);
      },
      addPicker(name: string, label: string, columns: unknown[][] = [[]], selectedRows?: number[]) {
        addField("picker", name, label, selectedRows ?? columns.map(() => 0), columns);
      },
      addSelect(name: string, label: string, values: string[] = [], selectedValues: string[] = [], allowMultiple = false) {
        fields.push({ type: "select", name, label, value: [...selectedValues], options: values, allowMultiple });
      },

      show(): boolean {
        const { title, message, isCancellable } = prompt;
        log.add("prompt", title, { title, message, buttons: [...buttons], fields: [...fields] });

        const shown = { title, message, buttons: [...buttons], fields: [...fields], isCancellable, showing: answers.showing(title) };
        const answer = answers.answerFor(shown, failures);
        if (answer.cancel) return cancel();

        prompt.fieldValues = { ...initialValues(fields), ...answer.fields, ...pickedDays(fields, answer.fields ?? {}) };
        prompt.buttonPressed = findButton(buttons, answer.button)?.value;
        return true;
      },
    };

    const cancel = () => {
      prompt.buttonPressed = undefined;
      return false;
    };

    return strict("prompt", prompt, failures);
  };

  return { create };
}
