require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");
require("modules/cp/templates/AuthorUpdate.js");
require("modules/cp/templates/BeyondTheBook.js");

const test = new TestAssertions("Content Pipeline templates whose prompt is cancelled");

const templates = loadRepoYAML("cp/templates.yaml");
/** @type {any} */ (globalThis).FileManager = {
  createCloud: () => ({
    readJSON: (path) => (path == "/Library/Data/cp/templates.json" ? templates : undefined),
    readString: () => "# {{working_title}}",
  }),
};

let answer = { shown: false, button: undefined, fields: {} };
/** @type {any} */ (globalThis).Prompt = {
  create: () => ({
    addButton: () => {},
    addTextField: () => {},
    show() {
      this.buttonPressed = answer.button;
      this.fieldValues = answer.fields;
      return answer.shown;
    },
  }),
};

let created = [];
/** @type {any} */ (globalThis).Draft = {
  create: () => {
    const newDraft = {
      uuid: `NEW-${created.length + 1}`,
      tags: [],
      content: "",
      saves: 0,
      addTag: (tag) => newDraft.tags.push(tag),
      setTemplateTag: () => {},
      processTemplate: (template) => template,
      update: () => newDraft.saves++,
    };
    created.push(newDraft);
    return newDraft;
  },
};

let queued = [];
let runContext = new RecordingContext();
/** @type {any} */ (globalThis).app = {
  queueAction: (action) => queued.push(action.name),
  currentWindow: { currentWorkspace: { name: "default" }, applyWorkspace: () => {} },
  setClipboard: () => {},
  displayErrorMessage: () => {},
};
/** @type {any} */ (globalThis).Action = { find: (name) => ({ name }) };
/** @type {any} */ (globalThis).Workspace = { find: () => undefined };
let fakeEditor = editorWith();
/** @type {any} */ (Date.prototype).format = () => "December 2026";

function reset(nextAnswer) {
  answer = nextAnswer;
  created = [];
  queued = [];
  runContext = new RecordingContext();
  setDraftsGlobals({ context: runContext });
  fakeEditor = useEditor();
}

test.section("Author Update, answered");
reset({ shown: true, button: "December 2026", fields: {} });
const update = new AuthorUpdate();
test.assertEqual(created.length, 1, "creates the draft");
test.assertEqual(update.draft, created[0], "and returns it");
update.save().activate().addToPipeline();
test.assertEqual(created[0].saves, 1, "saves the draft once");
test.assertDeepEqual(fakeEditor.loaded, [created[0]], "loads it in the editor once");
test.assertDeepEqual(queued, ["Add Draft to Pipeline"], "queues the next action");

test.section("Beyond the Book, answered");
reset({ shown: true, button: "go", fields: { workingTitle: "Working Title" } });
const book = new BeyondTheBook();
test.assertEqual(created.length, 1, "creates the draft");
test.assertDeepEqual(created[0].tags, ["beyond the book", "drafting"], "with its tags");
book.save().activate().addToPipeline();
test.assertEqual(created[0].saves, 1, "saves the draft once");
test.assertDeepEqual(fakeEditor.loaded, [created[0]], "loads it in the editor once");
test.assertDeepEqual(queued, ["Add Draft to Pipeline"], "queues the next action");
test.assertEqual(runContext.cancels.length, 0, "and does not cancel");

function checkCancelled(name, create) {
  test.section(`${name}, cancelled`);
  reset({ shown: false, button: undefined, fields: {} });

  let cancelled;
  test.assertDoesNotThrow(() => {
    cancelled = create();
  }, "cancelling the prompt does not throw");
  test.assertEqual(created.length, 0, "creates no draft");
  test.assertEqual(runContext.cancels.length, 1, "and cancels the run once");

  let draftRead;
  test.assertDoesNotThrow(() => {
    draftRead = cancelled.draft;
  }, "reading its draft does not throw");
  test.assertEqual(draftRead, undefined, "and there is none");

  test.assertDoesNotThrow(() => cancelled.save().activate().addToPipeline(), "the action's save, activate and add do not throw");
  test.assertDeepEqual(queued, [], "and queue nothing");
  test.assertDeepEqual(fakeEditor.loaded, [], "or load anything");
}

checkCancelled("Author Update", () => new AuthorUpdate());
checkCancelled("Beyond the Book", () => new BeyondTheBook());

test.summary();
