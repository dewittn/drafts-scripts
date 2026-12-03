import type { ActionRegistry } from "./action-registry";
import { type Calendars, makeCalendar } from "./calendar";
import { adjustDate, type Clock } from "./clock";
import { copyState, type DraftObject, type DraftState, type DraftStore, makeDraftClass, stateKey } from "./draft-store";
import { makeEditor, type EditorState } from "./editor";
import { type EventLog, type Failures, oneLine, strict } from "./event-log";
import { type FileStore, makeFileManager } from "./file-store";
import { makeGitHubMarkdown, makeMustacheTemplate } from "./mustache";
import { type AnswerScript, makePromptClass } from "./prompt";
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
  platform: Platform;
  queue: QueuedAction[];
  clipboard: string;
  workspace: string;
  workspaces: string[];
  http: ReplyBook<HTTPReply>;
  callbacks: ReplyBook<CallbackReply>;
  credentials: Credentials;
  calendars: Calendars;
  stoppedBy?: string;
};

export const defaultWorkspace = "Default";

type RunTools = { parseJSON: (text: string) => unknown; makeDate: (value: unknown) => Date };

function makeApp(state: DraftsState) {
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
        log.add("queue", action.name, { target: queued });
        return true;
      },
    },
    failures,
  );
}

function makeFinders(state: DraftsState) {
  const { failures, registry, workspaces } = state;
  const Action = strict(
    "Action",
    { find: (name: string) => (name in registry ? strict("action", { name }, failures) : undefined) },
    failures,
  );
  const Workspace = strict(
    "Workspace",
    { find: (name?: string) => (name != undefined && workspaces.includes(name) ? strict("workspace", { name }, failures) : undefined) },
    failures,
  );
  return { Action, Workspace };
}

function makeConsole(actionLog: string[]) {
  const write = (...parts: unknown[]) => actionLog.push(parts.map((part) => `${part}`).join(" "));
  return { log: write, info: write, warn: write, error: write, debug: write };
}

export function draftsGlobals(state: DraftsState, { parseJSON, makeDate }: RunTools) {
  const { log, failures } = state;
  const Draft = makeDraftClass(state);
  const findDraft = (uuid: string) => Draft.find(uuid);

  return {
    Draft: strict("Draft", Draft, failures),
    editor: makeEditor({ ...state, state: state.editor, findDraft }),
    app: makeApp(state),
    context: strict(
      "context",
      {
        cancel: (message?: string) => {
          state.stoppedBy = "context.cancel";
          log.add("context", `cancel${message ? `: ${message}` : ""}`);
        },
        fail: (message?: string) => {
          state.stoppedBy = "context.fail";
          log.add("context", `fail${message ? `: ${message}` : ""}`);
        },
      },
      failures,
    ),
    device: strict("device", { ...platforms[state.platform] }, failures),
    alert: (text: unknown) => log.add("alert", `${oneLine(text)} (blocks until someone taps OK)`),
    Prompt: strict("Prompt", makePromptClass(state), failures),
    FileManager: makeFileManager({ ...state, parseJSON }),
    console: makeConsole(state.actionLog),
    Calendar: makeCalendar({ ...state, makeDate }),
    MustacheTemplate: makeMustacheTemplate(failures),
    GitHubMarkdown: makeGitHubMarkdown(failures),
    adjustDate: (date: Date, expression: string) => makeDate(adjustDate(date, expression, (message) => failures.record(message)).getTime()),
    ...makeFinders(state),
    ...serviceGlobals({ ...state, parseJSON }),
  };
}
