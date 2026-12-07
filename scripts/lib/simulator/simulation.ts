import { resolve } from "node:path";
import { type ActionChanges, actionRegistry, type CallbackAction, changedRegistry, isCallbackAction } from "./action-registry";
import { callbackSeconds, Clock, installClock, logWaits } from "./clock";
import { installDateJS } from "./datejs";
import { type DraftObject, type DraftSeed, type DraftState, DraftStore, hasUnsavedChanges, sameDraft, sameExceptContent, stateKey, titleOf } from "./draft-store";
import { defaultWorkspace, draftsGlobals, type DraftsState, type Platform, platforms, type QueuedAction } from "./drafts-globals";
import { type EventListener, EventLog, Failures } from "./event-log";
import { FileStore } from "./file-store";
import type { Calendars } from "./calendar";
import { mailStatuses, messageStatuses, SendBook } from "./outside-apps";
import { type AnswerListener, type Answers, AnswerScript, type Terminal } from "./prompt";
import { type Credentials, type Replies, ReplyBook } from "./services";
import { actionsDir, createScriptContext, evaluateIn } from "./script-loader";
import { transcript } from "./transcript";

export type SimulationOptions = {
  now?: unknown;
  platform?: Platform;
  files?: Record<string, unknown>;
  drafts?: DraftSeed[];
  answers?: Answers;
  actions?: ActionChanges;
  actionGroups?: Record<string, string[]>;
  clipboard?: string;
  maxRuns?: number;
  workspaces?: string[];
  replies?: Replies;
  credentials?: Credentials;
  calendars?: Calendars;
  terminal?: Terminal;
  onEvent?: EventListener;
  onAnswer?: AnswerListener;
};

export const eventsSoFarHeading = "\n  Events so far:";

const missingGlobal = (message: string) => /^(\w+) is not defined$|^Can't find variable: (\w+)$/.exec(message)?.slice(1).find(Boolean);

const scriptLocation = (error: Error) =>
  `${error.stack ?? ""}`.split("\n").find((line) => line.includes("/Library/"))?.trim().replace(/^at\s+/, "") ?? "";

export class Simulation {
  readonly state: DraftsState;
  readonly maxRuns: number;

  constructor(options: SimulationOptions = {}) {
    const platform = options.platform ?? "iOS";
    if (!(platform in platforms)) {
      throw new Error(`The simulator has no platform "${platform}". Simulated: ${Object.keys(platforms).join(", ")}.`);
    }
    const clock = new Clock(options.now);
    this.maxRuns = options.maxRuns ?? 20;
    this.state = {
      log: new EventLog(options.onEvent),
      actionLog: [],
      failures: new Failures(),
      clock,
      store: new DraftStore(clock),
      files: new FileStore(options.files),
      editor: { uuid: undefined, pinningEnabled: false },
      answers: new AnswerScript(options.answers, options.terminal, options.onAnswer),
      registry: changedRegistry(actionRegistry, options.actions),
      actionGroups: options.actionGroups ?? {},
      platform,
      queue: [],
      clipboard: options.clipboard ?? "",
      workspace: defaultWorkspace,
      workspaces: options.workspaces ?? [],
      http: new ReplyBook(options.replies?.http),
      callbacks: new ReplyBook(options.replies?.callbacks),
      mail: new SendBook("mail", mailStatuses, options.replies?.mail),
      messages: new SendBook("messages", messageStatuses, options.replies?.messages),
      credentials: options.credentials ?? {},
      calendars: options.calendars ?? {},
    };
    logWaits(this.state.log, clock);
    (options.drafts ?? []).forEach((seed) => this.addDraft(seed));
  }

  get events(): string[] {
    return this.state.log.lines;
  }

  get entries() {
    return this.state.log.entries;
  }

  get transcript(): string[] {
    return transcript(this.state.log.entries);
  }

  get unverified(): string[] {
    return this.state.log.unverified;
  }

  get actionLog(): string[] {
    return this.state.actionLog;
  }

  get clipboard(): string {
    return this.state.clipboard;
  }

  get editor(): { uuid?: string; title?: string; pinningEnabled: boolean } {
    const { uuid, pinningEnabled } = this.state.editor;
    const loaded = uuid == undefined ? undefined : this.state.store.get(uuid);
    return { uuid, title: loaded == undefined ? undefined : titleOf(loaded.content), pinningEnabled };
  }

  get drafts(): DraftState[] {
    return this.state.store.all();
  }

  get workspaces(): string[] {
    return [...this.state.workspaces];
  }

  get workspace(): string {
    return this.state.workspace;
  }

  get now(): Date {
    return this.state.clock.date();
  }

  addDraft(seed: DraftSeed): string {
    return this.state.store.seed(seed);
  }

  findDraft(uuid: string): DraftState | undefined {
    return this.state.store.get(uuid);
  }

  readFile(path: string): string | undefined {
    return this.state.files.read(path);
  }

  run(actionName: string, draftUUID?: string): string[] {
    this.state.editor.uuid = draftUUID ?? this.state.editor.uuid;
    this.state.queue.push({ name: actionName, target: this.#targetFor(draftUUID) });
    this.#drainQueue();
    return this.events;
  }

  #targetFor(uuid?: string): DraftState {
    if (uuid == undefined) return this.state.store.blank();
    const target = this.state.store.get(uuid);
    if (target == undefined) throw new Error(`The simulator has no draft ${uuid}. Seed it with drafts or addDraft() first.`);
    return target;
  }

  #drainQueue(): void {
    let runs = 0;
    while (this.state.queue.length > 0) {
      runs++;
      if (runs > this.maxRuns) throw this.#withEvents(`More than ${this.maxRuns} actions ran from one start. Is an action queueing itself?`);
      this.#runQueued(this.state.queue.shift()!);
    }
  }

  #runQueued({ name, target }: QueuedAction): void {
    const action = this.state.registry[name];
    if (action == undefined) {
      throw this.#withEvents(`"${name}" is not in the simulator's action registry (scripts/lib/simulator/action-registry.ts).`);
    }
    if (isCallbackAction(action)) return this.#runCallback(name, action);

    const saved = this.state.store.get(target.uuid);
    this.#runScript(name, resolve(actionsDir, action.file), saved ?? target);
  }

  #runCallback(name: string, { callbackApp }: CallbackAction): void {
    const { log, clock } = this.state;
    log.add("run", name);
    log.add("leave Drafts", `${callbackApp} (${name})`);
    clock.advance(callbackSeconds);
    log.add("return to Drafts");
  }

  #runScript(name: string, file: string, target: DraftState): void {
    const { log, failures } = this.state;
    log.add("run", name);
    const openInEditor = this.state.editor.uuid == target.uuid;

    const { context, runFile } = createScriptContext({});
    const parseJSON = (text: string) => evaluateIn<JSON>(context, "JSON").parse(text);
    const makeDate = (value: unknown) => new (evaluateIn<DateConstructor>(context, "Date"))(value as string);
    const globals = draftsGlobals(this.state, { parseJSON, makeDate, actionName: name });
    const runDraft = new globals.Draft(target) as unknown as DraftObject;
    Object.assign(context, globals, { draft: runDraft });
    installClock(context, this.state.clock);
    installDateJS(context);
    this.state.clock.forgetReads();

    try {
      runFile(file);
    } catch (error) {
      throw this.#runFailure(name, error as Error);
    }
    if (failures.first != undefined) throw this.#withEvents(failures.first.message);
    if (openInEditor) this.#writeBack(runDraft);
    log.add("script end", name);
  }

  #writeBack(runDraft: DraftObject): void {
    const { store, log, clock, editor } = this.state;
    const state = runDraft[stateKey];
    const saved = store.get(state.uuid);
    if (saved != undefined && sameDraft(saved, state)) return;

    store.save({ ...state, modifiedAt: clock.now });
    const title = titleOf(state.content);
    if (hasUnsavedChanges(runDraft)) return log.addUnverified("write back", `${title} (saves changes the script never update()d)`);
    if (editor.uuid != state.uuid) return log.addUnverified("write back", `${title} (the editor has moved to another draft)`);
    if (saved != undefined && !sameExceptContent(saved, state)) {
      return log.addUnverified("write back", `${title} (undoes tag, flag, archive or trash changes made through another copy)`);
    }
    log.add("write back", `${title} (undoes changes made through another copy of the draft)`);
  }

  #runFailure(name: string, error: Error): Error {
    const recorded = this.state.failures.first;
    if (recorded != undefined) return this.#withEvents(recorded.message);

    const global = missingGlobal(error.message);
    if (global != undefined) {
      return this.#withEvents(
        `${name} used ${global}, a Drafts global the simulator does not provide. Add it in scripts/lib/simulator/drafts-globals.ts.`,
      );
    }
    return this.#withEvents(`${name} threw: ${error.message} (${scriptLocation(error)})`);
  }

  #withEvents(message: string): Error {
    return new Error(`${message}${eventsSoFarHeading}\n    ${this.events.join("\n    ")}`);
  }
}
