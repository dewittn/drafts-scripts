import { type DraftObject, type DraftStore, stateKey, titleOf } from "./draft-store";
import { type EventLog, type Failures, strict } from "./event-log";

export type EditorState = { uuid?: string; pinningEnabled: boolean };

type EditorDeps = {
  state: EditorState;
  store: DraftStore;
  log: EventLog;
  failures: Failures;
  findDraft: (uuid: string) => unknown;
};

export function makeEditor({ state, store, log, failures, findDraft }: EditorDeps) {
  const loaded = () => (state.uuid == undefined ? undefined : store.get(state.uuid));

  const requireLoaded = (method: string) => {
    const draft = loaded();
    if (draft == undefined) throw failures.record(`editor.${method}() was called with no draft loaded in the editor.`);
    return draft;
  };

  return strict(
    "editor",
    {
      load(target: DraftObject) {
        const draftState = target[stateKey];
        if (!store.has(draftState.uuid)) store.save(draftState);
        state.uuid = draftState.uuid;
        log.add("editor", `load ${titleOf(draftState.content)}`);
        return true;
      },
      get draft() {
        return state.uuid == undefined ? undefined : findDraft(state.uuid);
      },
      getText() {
        return requireLoaded("getText").content;
      },
      setText(text: string) {
        const draft = requireLoaded("setText");
        store.save({ ...draft, content: `${text}` });
        log.add("editor", `set text of ${titleOf(draft.content)}`);
      },
      getSelectedText() {
        requireLoaded("getSelectedText");
        return "";
      },
      setSelectedRange(start: number, length: number) {
        requireLoaded("setSelectedRange");
        log.add("editor", `select ${start}${length > 0 ? ` to ${start + length}` : ""}`);
      },
      get pinningEnabled() {
        return state.pinningEnabled;
      },
      set pinningEnabled(value: boolean) {
        state.pinningEnabled = value == true;
        log.add("editor", `pinning ${state.pinningEnabled ? "on" : "off"}`);
      },
      activate() {
        log.add("editor", "activate");
      },
    },
    failures,
  );
}
