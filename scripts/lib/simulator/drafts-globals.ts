import type { ActionRegistry } from "./action-registry";
import { type Calendars, makeCalendar } from "./calendar";
import { adjustDate, type Clock } from "./clock";
import { copyState, type DraftObject, type DraftState, type DraftStore, makeDraftClass, stateKey } from "./draft-store";
import { makeEditor, type EditorState } from "./editor";
import { type EventLog, type Failures, oneLine, strict } from "./event-log";
import { type FileStore, makeFileManager } from "./file-store";
import { makeGitHubMarkdown, makeMustacheTemplate } from "./mustache";
import { outsideAppGlobals, type SendBook } from "./outside-apps";
import { type AnswerScript, makePromptClass } from "./prompt";
import { strftime } from "./strftime";
import { type CallbackReply, type Credentials, type HTTPReply, type ReplyBook, serviceGlobals } from "./services";

export const platforms = {
  iOS: { model: "iPhone", systemName: "iOS", systemVersion: "26" },
};

export type Platform = keyof typeof platforms;

export type QueuedAction = { name: string; target: DraftState };

export type DraftsState = {
  log: EventLog;
  actionLog: string[];
  failures: Failures;
  clock: Clock;
  store: DraftStore;
  files: FileStore;
  editor: EditorState;
  answers: AnswerScript;
  registry: ActionRegistry;
  actionGroups: Record<string, string[]>;
  platform: Platform;
  queue: QueuedAction[];
  clipboard: string;
  workspace: string;
  workspaces: string[];
  http: ReplyBook<HTTPReply>;
  callbacks: ReplyBook<CallbackReply>;
  mail: SendBook;
  messages: SendBook;
  credentials: Credentials;
  calendars: Calendars;
};

export const defaultWorkspace = "Default";

type RunTools = { parseJSON: (text: string) => unknown; makeDate: (value: unknown) => Date; actionName: string };

function makeApp(state: DraftsState, queuedThisRun: string[]) {
  const { log, failures } = state;
  const message = (type: string) => (text: string) => log.add(`message(${type})`, text);

  const currentWindow = strict(
    "app.currentWindow",
    {
      get currentWorkspace() {
        return strict("workspace", { name: state.workspace }, failures);
      },
      applyWorkspace(workspace?: { name: string }) {
        state.workspace = workspace?.name ?? defaultWorkspace;
        log.add("workspace", workspace == undefined ? `${defaultWorkspace} (reset, no workspace given)` : state.workspace);
        return true;
      },
    },
    failures,
  );

  return strict(
    "app",
    {
      currentWindow,
      get currentWorkspace() {
        state.actionLog.push("app.currentWorkspace is deprecated. Use app.currentWindow.currentWorkspace.");
        return currentWindow.currentWorkspace;
      },
      displayInfoMessage: message("info"),
      displaySuccessMessage: message("success"),
      displayWarningMessage: message("warning"),
      displayErrorMessage: message("error"),
      setClipboard(text: string) {
        state.clipboard = `${text}`;
        log.add("clipboard", text);
      },
      getClipboard: () => state.clipboard,
      openURL(url: string) {
        log.add("url", url);
        return true;
      },
      stopLiveActivity(target: DraftObject) {
        log.add("live activity", `stop ${target.displayTitle}`);
        return true;
      },
      queueAction(action: { name: string } | undefined, target: DraftObject) {
        if (action == undefined) {
          log.add("queue", "nothing (the action is undefined, so Drafts ignores the call)");
          return false;
        }
        const queued = copyState(target[stateKey]);
        state.queue.push({ name: action.name, target: queued });
        queuedThisRun.push(action.name);
        log.add("queue", action.name, { target: queued });
        return true;
      },
    },
    failures,
  );
}

function makeFinders(state: DraftsState) {
  const { failures, registry, actionGroups, workspaces } = state;
  const action = (name: string) => strict("action", { name }, failures);
  const Action = strict("Action", { find: (name: string) => (name in registry ? action(name) : undefined) }, failures);
  const ActionGroup = strict(
    "ActionGroup",
    {
      find: (name: string) =>
        name in actionGroups ? strict("actionGroup", { name, actions: actionGroups[name].map(action) }, failures) : undefined,
    },
    failures,
  );
  const Workspace = strict(
    "Workspace",
    { find: (name?: string) => (name != undefined && workspaces.includes(name) ? strict("workspace", { name }, failures) : undefined) },
    failures,
  );
  return { Action, ActionGroup, Workspace };
}

const meantToRunAfterStop = (registry: ActionRegistry, name: string) => {
  const registered = registry[name];
  return registered != undefined && "file" in registered && registered.queuedToRunAfterStop == true;
};

function makeContext({ log, failures, registry }: DraftsState, queuedThisRun: string[]) {
  const stop = (outcome: string) => (message?: string) => {
    log.add("context", `${outcome}${message ? `: ${message}` : ""}`);
    const unintended = queuedThisRun.filter((name) => !meantToRunAfterStop(registry, name));
    if (unintended.length == 0) return;
    log.add(
      "warning",
      `${outcome} after queueing ${unintended.join(", ")}. Queued actions still run and nothing can recall them, so queue after the work that can cancel or fail`,
    );
  };
  return strict("context", { cancel: stop("cancel"), fail: stop("fail") }, failures);
}

function makeConsole(actionLog: string[]) {
  const write = (...parts: unknown[]) => actionLog.push(parts.map((part) => `${part}`).join(" "));
  return { log: write, info: write, warn: write, error: write, debug: write };
}

export function draftsGlobals(state: DraftsState, { parseJSON, makeDate, actionName }: RunTools) {
  const { log, failures } = state;
  const Draft = makeDraftClass(state);
  const findDraft = (uuid: string) => Draft.find(uuid);
  const queuedThisRun: string[] = [];

  return {
    Draft: strict("Draft", Draft, failures),
    editor: makeEditor({ ...state, state: state.editor, findDraft }),
    app: makeApp(state, queuedThisRun),
    context: makeContext(state, queuedThisRun),
    device: strict("device", { ...platforms[state.platform] }, failures),
    action: strict("action", { name: actionName }, failures),
    strftime: (date: Date, format: string) => strftime(date, format, (message) => failures.record(message)),
    alert: (text: unknown) => log.add("alert", `${oneLine(text)} (blocks until someone taps OK)`),
    Prompt: strict("Prompt", makePromptClass({ ...state, makeDate }), failures),
    FileManager: makeFileManager({ ...state, parseJSON }),
    console: makeConsole(state.actionLog),
    Calendar: makeCalendar({ ...state, makeDate }),
    MustacheTemplate: makeMustacheTemplate(failures),
    GitHubMarkdown: makeGitHubMarkdown(failures),
    adjustDate: (date: Date, expression: string) => makeDate(adjustDate(date, expression, (message) => failures.record(message)).getTime()),
    ...makeFinders(state),
    ...serviceGlobals({ ...state, parseJSON }),
    ...outsideAppGlobals(state),
  };
}
