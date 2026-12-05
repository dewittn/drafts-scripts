import { findButton, isDate } from "../simulator/answer-check";
import { formatLocalDate } from "../simulator/answer-help";
import type { DraftState } from "../simulator/draft-store";
import { notVerifiedMarker, type SimEvent } from "../simulator/event-log";
import type { AnswerDetail, ShownPrompt } from "../simulator/prompt";
import type { Simulation } from "../simulator/simulation";
import { transcript } from "../simulator/transcript";
import { type Paint, painter, type Style } from "./ansi";
import type { Renderer } from "./render";
import { changedDrafts, draftLine } from "./report";
import type { QuestionLook } from "./terminal";

export type Display = { color: boolean; width: number };

const labelWidth = 14;
const textColumn = " ".repeat(2 + labelWidth + 2);
const wrappedTypes = ["url", "http", "callback", "mail", "text message"];

const labels: Record<string, string> = {
  "message(info)": "info banner",
  "message(success)": "success banner",
  "message(warning)": "warning banner",
  "message(error)": "error banner",
  "return to Drafts": "back to Drafts",
};

const seenOnScreen: Style[] = ["magenta", "bold"];
const outsideDrafts: Style[] = ["cyan"];
const bookkeeping: Style[] = ["dim"];
const attention: Style[] = ["yellow"];

const eventStyles: Record<string, Style[]> = {
  prompt: seenOnScreen,
  alert: seenOnScreen,
  "message(success)": ["green"],
  "message(error)": ["red"],
  "message(warning)": ["yellow"],
  "message(info)": ["blue"],
  queue: outsideDrafts,
  "leave Drafts": outsideDrafts,
  "return to Drafts": outsideDrafts,
  url: outsideDrafts,
  http: outsideDrafts,
  callback: outsideDrafts,
  mail: outsideDrafts,
  "text message": outsideDrafts,
  shortcut: outsideDrafts,
  workspace: bookkeeping,
  editor: bookkeeping,
  draft: bookkeeping,
  "live activity": bookkeeping,
  clipboard: bookkeeping,
  file: bookkeeping,
  "write back": bookkeeping,
  credential: bookkeeping,
  template: bookkeeping,
  calendar: bookkeeping,
  warning: attention,
  context: attention,
};

const chunks = (text: string, size: number): string[] =>
  text.length <= size ? [text] : [text.slice(0, size), ...chunks(text.slice(size), size)];

const detailLines = (event: SimEvent): string[] => transcript([event]).slice(1).map((line) => line.replace(/^ {4}/, ""));

const answerValue = (value: unknown): string => {
  if (isDate(value)) return formatLocalDate(value);
  if (Array.isArray(value)) return value.length == 0 ? "none" : value.join(", ");
  return typeof value == "string" ? value : JSON.stringify(value);
};

function answerText({ buttons }: ShownPrompt, answer: AnswerDetail): string {
  if (answer.cancel) return "cancelled";
  const button = findButton(buttons, answer.button)?.title ?? answer.button ?? "";
  const fields = Object.entries(answer.fields ?? {}).map(([name, value]) => `${name}: ${answerValue(value)}`);
  return [button, ...fields].filter(Boolean).join(" · ");
}

class StyledView {
  #paint: Paint;
  #width: number;
  #currentRun?: string;
  #pending: { name: string; by?: string }[] = [];
  #gapOwed = false;
  #promptOpen = false;

  constructor({ color, width }: Display) {
    this.#paint = painter(color);
    this.#width = width;
  }

  event(event: SimEvent): string[] {
    if (event.type == "run") return this.#block(this.#header(event.text));
    if (event.type == "script end") return [];
    if (event.type == "queue") this.#pending.push({ name: event.text, by: this.#currentRun });
    if (event.type == "prompt") {
      this.#promptOpen = true;
      return this.#block(this.#prompt(event));
    }
    return this.#afterGap(this.#eventLines(event));
  }

  answer(prompt: ShownPrompt, answer: AnswerDetail, typed: boolean): string[] {
    this.#gapOwed = true;
    this.#promptOpen = false;
    return typed ? [] : [`${textColumn}${this.#paint(`↳ ${answerText(prompt, answer)}`, "cyan")}`];
  }

  #block(lines: string[]): string[] {
    this.#gapOwed = false;
    return ["", ...lines];
  }

  #afterGap(lines: string[]): string[] {
    const gap = this.#gapOwed ? [""] : [];
    this.#gapOwed = false;
    return [...gap, ...lines];
  }

  start(draft?: DraftState): string[] {
    const shown = draft == undefined ? [`  ${this.#paint("a new blank draft (no --draft given)", "dim")}`] : this.#draftLines(draft);
    return [this.#rule("Starting draft", "═"), ...shown];
  }

  summary(before: DraftState[], sim: Simulation): string[] {
    const paint = this.#paint;
    const drafts = changedDrafts(before, sim.drafts).flatMap(({ change, draft }) => this.#draftLines(draft, change));
    return this.#block([
      this.#rule("Summary", "═"),
      ...this.#section("Drafts created or changed", drafts),
      ...this.#section("Action log", sim.actionLog.map((line) => `  ${line}`)),
      ...this.#section("Not verified in Drafts", sim.unverified.map((line) => `  ${paint(line, "yellow")}`)),
    ]);
  }

  failure(message: string): string[] {
    const [first, ...rest] = message.split("\n");
    const endOpenQuestion = this.#promptOpen ? [""] : [];
    return [...endOpenQuestion, ...this.#block([this.#paint("✖ The run failed", "red", "bold"), `  ${this.#paint(first, "red")}`, ...rest.map((line) => `  ${line}`)])];
  }

  get look(): QuestionLook {
    return {
      option: (text) => `${textColumn}${this.#paint(text, "dim")}`,
      question: (text) => `${textColumn}${text}`,
      problem: (text) => `${textColumn}${this.#paint(`! ${text}`, "red")}`,
    };
  }

  #draftLines(draft: DraftState, change?: string): string[] {
    const title = change == undefined ? draftLine(draft) : `${this.#paint(change, "bold")} ${draftLine(draft)}`;
    return [`  ${title}`, ...draft.content.split("\n").map((line) => `    ${this.#paint("│", "dim")} ${line}`.trimEnd())];
  }

  #label(type: string, styles: Style[]): string {
    return `  ${this.#paint((labels[type] ?? type).padEnd(labelWidth), ...styles)}  `;
  }

  #eventLines(event: SimEvent): string[] {
    const styles = event.unverified ? attention : (eventStyles[event.type] ?? []);
    const text = event.unverified ? `${event.text} ${notVerifiedMarker}` : event.text;
    const valueStyles: Style[] = wrappedTypes.includes(event.type) ? bookkeeping : styles;
    const [first, ...rest] = wrappedTypes.includes(event.type) ? chunks(text, this.#width - textColumn.length) : [text];
    return [
      `${this.#label(event.type, styles)}${this.#paint(first, ...valueStyles)}`.trimEnd(),
      ...rest.map((line) => `${textColumn}${this.#paint(line, ...valueStyles)}`),
      ...detailLines(event).map((line) => `${textColumn}${this.#paint(line, "dim")}`.trimEnd()),
    ];
  }

  #prompt(event: SimEvent): string[] {
    const { message = "" } = (event.detail ?? {}) as { message?: string };
    const messageLines = message == "" ? [] : `${message}`.split("\n").map((line) => `${textColumn}${line}`.trimEnd());
    return [`${this.#label("prompt", seenOnScreen)}${this.#paint(event.text, "bold")}`, ...messageLines];
  }

  #header(name: string): string[] {
    const queued = this.#pending.findIndex((entry) => entry.name == name);
    const by = queued == -1 ? undefined : this.#pending.splice(queued, 1)[0].by;
    this.#currentRun = name;
    return [this.#rule(by == undefined ? name : `${name} · queued by ${by}`)];
  }

  #rule(title: string, line = "─"): string {
    const tail = line.repeat(Math.max(3, this.#width - title.length - 4));
    return `${line.repeat(2)} ${this.#paint(title, "bold")} ${tail}`;
  }

  #section(title: string, lines: string[]): string[] {
    return ["", this.#paint(title, "bold"), ...(lines.length > 0 ? lines : [`  ${this.#paint("none", "dim")}`])];
  }
}

const joined = (lines: string[]) => (lines.length == 0 ? "" : `${lines.join("\n")}\n`);

export function styledRenderer(display: Display): Renderer {
  const view = new StyledView(display);
  return {
    event: (event) => joined(view.event(event)),
    start: (draft) => joined(view.start(draft)),
    answer: (prompt, answer, typed) => joined(view.answer(prompt, answer, typed)),
    summary: (before, sim) => joined(view.summary(before, sim)),
    failure: (message) => joined(view.failure(message)),
    look: view.look,
  };
}
