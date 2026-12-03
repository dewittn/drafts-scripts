import { resolve } from "node:path";
import { type ActionRegistry, actionRegistry, type CallbackAction, isCallbackAction } from "./action-registry";
import { callbackSeconds, Clock, installClock } from "./clock";
import { type DraftSeed, type DraftState, DraftStore, titleOf } from "./draft-store";
import { draftsGlobals, type DraftsState, type Platform, platforms, type QueuedAction } from "./drafts-globals";
import { EventLog, Failures } from "./event-log";
import { FileStore } from "./file-store";
import { type Answers, AnswerScript } from "./prompt";
import { actionsDir, createScriptContext, evaluateIn } from "./script-loader";

export type SimulationOptions = {
  now?: unknown;
  platform?: Platform;
  files?: Record<string, unknown>;
  drafts?: DraftSeed[];
  answers?: Answers;
  actions?: ActionRegistry;
  maxRuns?: number;
};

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
      log: new EventLog(),
      actionLog: [],
      failures: new Failures(),
      clock,
      store: new DraftStore(clock),
      files: new FileStore(options.files),
      editor: { uuid: undefined, pinningEnabled: false },
      answers: new AnswerScript(options.answers),
      registry: { ...actionRegistry, ...options.actions },
      platform,
      queue: [],
      clipboard: "",
      workspace: "Default",
    };
    (options.drafts ?? []).forEach((seed) => this.addDraft(seed));
  }

  get events(): string[] {
    return this.state.log.lines;
  }

  get entries() {
    return this.state.log.entries;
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

    const { context, runFile } = createScriptContext({});
    const parseJSON = (text: string) => evaluateIn<JSON>(context, "JSON").parse(text);
    const globals = draftsGlobals(this.state, { parseJSON });
    Object.assign(context, globals, { draft: new globals.Draft(target) });
    installClock(context, this.state.clock);

    try {
      runFile(file);
    } catch (error) {
      throw this.#runFailure(name, error as Error);
    }
    if (failures.first != undefined) throw this.#withEvents(failures.first.message);
    log.add("script end", name);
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
    return new Error(`${message}\n  Events so far:\n    ${this.events.join("\n    ")}`);
  }
}
