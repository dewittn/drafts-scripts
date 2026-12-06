require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");

const test = new TestAssertions("vendor/nr.js helpers");

class SavedDraft {
  constructor() {
    this.uuid = "LIST";
    this.isArchived = false;
    /** @type {boolean[]} */
    this.savedArchived = [];
  }

  update() {
    this.savedArchived.push(this.isArchived);
  }
}

const fakeApp = new RecordingApp();
const runContext = new RecordingContext();
setDraftsGlobals({ Draft: SavedDraft, app: fakeApp, context: runContext });
require("vendor/nr.js");

test.section("Draft.prototype.archive()");

const archived = /** @type {any} */ (new SavedDraft());
archived.archive();
test.assertDeepEqual(archived.savedArchived, [true], "archives the draft and saves it");

test.section("setCursorLocation()");

const page = "# Morning Pages\n- Slept 7 -> 8 hours\nSleep Score: <|>\n";
const pageEditor = useEditor(page);
setCursorLocation(/** @type {any} */ ({ content: page }));
test.assertEqual(pageEditor.text, "# Morning Pages\n- Slept 7 -> 8 hours\nSleep Score: \n", "removes the <|> marker");
test.assertDeepEqual(pageEditor.range, [page.indexOf("<|>"), 0], "and puts the cursor where it was, not at an earlier >");

const unmarked = "# Notes\n- a -> b\n";
const unmarkedEditor = useEditor(unmarked, [3, 0]);
setCursorLocation(/** @type {any} */ ({ content: unmarked }));
test.assertEqual(unmarkedEditor.text, unmarked, "leaves a draft with no marker as it is");
test.assertDeepEqual(unmarkedEditor.range, [3, 0], "and the cursor where it was");

test.section("actionMenu()");

const listActions = ["Markdown List", "Sort List"];
setDraftsGlobals({ Action: { find: (name) => (listActions.includes(name) ? { name } : undefined) } });

/** @param {string | undefined} draftAction */
function listDraft(draftAction) {
  setDraftsGlobals({ draft: { uuid: "LIST", getTemplateTag: (name) => (name == "draft_action" ? draftAction : undefined) } });
}

/** @param {string | undefined} button */
function answerPrompt(button) {
  /** @type {string[][]} */
  const shown = [];
  const create = () => ({
    title: "",
    /** @type {string[]} */
    buttons: [],
    /** @type {string | undefined} */
    buttonPressed: undefined,
    /** @param {string} name */
    addButton(name) {
      this.buttons.push(name);
    },
    show() {
      shown.push(this.buttons);
      this.buttonPressed = button;
      return button != undefined;
    },
  });
  setDraftsGlobals({ Prompt: { create } });
  return shown;
}

const queued = () => fakeApp.queued.splice(0).map(({ action, draft: target }) => [action?.name, target?.uuid]);

listDraft("Sort List");
let shown = answerPrompt("Markdown List");
actionMenu(listActions);
test.assertDeepEqual(queued(), [["Sort List", "LIST"]], "queues the draft's draft_action tag on the draft");
test.assertDeepEqual(shown, [], "without asking");

listDraft(undefined);
shown = answerPrompt("Markdown List");
actionMenu(listActions);
test.assertDeepEqual(shown, [listActions], "asks which action when the draft has no draft_action tag");
test.assertDeepEqual(queued(), [["Markdown List", "LIST"]], "and queues the one picked");

listDraft("");
shown = answerPrompt("Sort List");
actionMenu(listActions);
test.assertEqual(shown.length, 1, "asks when the draft_action tag is empty");
test.assertDeepEqual(queued(), [["Sort List", "LIST"]], "and queues the one picked");

listDraft(undefined);
answerPrompt(undefined);
actionMenu(listActions);
test.assertDeepEqual(queued(), [], "queues nothing when the prompt is dismissed");
test.assertDeepEqual(runContext.stops, [["cancel", undefined]], "and cancels the run quietly");
test.assertDeepEqual(fakeApp.allMessages, [], "with no error about a missing action");

test.section("openCallback()");

runContext.stops.length = 0;
setDraftsGlobals({ CallbackURL: new FakeCallbacks({ responses: [{ result: "done" }] }) });
test.assertDeepEqual(openCallback("streaks://x-callback-url/completed/HABIT"), { result: "done" }, "returns the app's reply");
test.assertDeepEqual(runContext.stops, [], "without failing the run");

setDraftsGlobals({ CallbackURL: new FakeCallbacks({ succeeds: false, failsWith: "cancelled" }) });
test.assertEqual(openCallback("shortcuts://x-callback-url/run-shortcut", { name: "Get Things Projects" }, true, "Ran", "Get Things Projects did not return the projects"), undefined, "returns nothing when the app does not confirm");
test.assertDeepEqual(runContext.stops, [["fail", "Get Things Projects did not return the projects"]], "and fails the run once, with the message it was given");

runContext.stops.length = 0;
openCallback("streaks://x-callback-url/completed/HABIT");
test.assertDeepEqual(runContext.stops, [["fail", undefined]], "with no message given, it fails with none, as before");

test.summary();
