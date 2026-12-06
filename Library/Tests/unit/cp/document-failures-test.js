require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/drafts-globals.js");
require("../Tests/fixtures/ulysses-fake.js");
require("modules/cp/documents/DocumentFactory.js");
require("modules/cp/core/RecentRecords.js");
require("modules/cp/filesystems/CloudFS.js");

const test = new TestAssertions("Content Pipeline documents that fail stop quietly");

const runContext = new RecordingContext();
const { stops } = runContext;
let callbacks = new FakeCallbacks();

/** @param {Record<string, any>} callbackResponse */
function replyToCallbacks(callbackResponse) {
  callbacks = new FakeCallbacks({ fallback: callbackResponse });
  setDraftsGlobals({ CallbackURL: callbacks });
}

setDraftsGlobals({
  context: runContext,
  app: new RecordingApp(),
  draft: { uuid: "OPEN-DRAFT" },
  Draft: { find: (uuid) => ({ uuid, displayTitle: "Found", tags: [], hasTag: () => false }) },
});

function dependencies({ ui = createMockUI(), ulysses = undefined, select = () => "blog", groupID = "GROUP" } = {}) {
  return /** @type {any} */ ({
    ui,
    ulysses,
    defaultTag: "pipeline",
    textUtilities: { convertMarkdown: (text) => text },
    statuses: { statusList: ["writing"], getCurrentStatus: () => "writing" },
    destinations: {
      select,
      isValidKey: () => true,
      lookupTemplate: () => undefined,
      lookupGroupID: () => groupID,
      getCurrentDestination: () => "blog",
      shownTitle: (key, title) => title,
      slugFor: (key, title) => title,
      lookupDestinationName: () => "Blog",
    },
    settings: {
      documentFactory: {
        promptForDocID: { menuSettings: { menuTitle: "Enter", menuMessage: "ID?", menuItems: [{ type: "textField", data: { name: "docID", label: "" } }] } },
        draftsDoc: { createNewDraft: { menuSettings: { menuTitle: "Working title?", menuMessage: "Title?", menuItems: [] } } },
        ulyssesDoc: { draftsCallbackData: { baseURL: "", runActionParams: "", uuidParams: "" } },
      },
    },
  });
}

test.section("DocumentFactory");

stops.length = 0;
let ui = createMockUI();
let factory = new DocumentFactory(dependencies({ ui }));
let loaded;
test.assertDoesNotThrow(() => {
  loaded = factory.load({ docIDType: "DraftsID" });
}, "cancelling the document ID prompt does not throw");
test.assertEqual(loaded, undefined, "and loads nothing");
test.assertDeepEqual(stops, [["cancel", undefined]], "the run is cancelled quietly");
test.assertDeepEqual(
  ui.menus.map((menu) => menu.menuTitle),
  ["Enter DraftsID"],
  "and nothing asks for a destination or a title afterwards",
);

/** @type {DocIDType[]} */
const externalDocTypes = ["UlyssesID", "BearID"];
for (const docIDType of externalDocTypes) {
  const ulyssesCalls = [];
  const ulysses = new Proxy({}, { get: (_target, name) => () => ulyssesCalls.push(String(name)) });
  ui = createMockUI();
  factory = new DocumentFactory(dependencies({ ui, ulysses }));
  const noID = factory.load({ Title: "Sheet Without ID", docIDType, Status: "Writing", Destination: "blog" });
  test.assertEqual(noID, undefined, `a ${docIDType} record with no document ID loads nothing`);
  test.assertDeepEqual(
    ui.allMessages,
    [["error", '"Sheet Without ID" has no document ID in NocoDB. Add it there, then try again.']],
    "and shows one error naming the document",
  );
  test.assertEqual(ui.menus.length, 0, "without asking for an ID");
  test.assertDeepEqual(ulyssesCalls, [], "and before any call goes out");
}

ui = createMockUI();
factory = new DocumentFactory(dependencies({ ui }));
factory.create("video");
test.assertEqual(
  ui.messages("error")[0],
  "Could not create doc with type: video",
  "an unknown document type names the type in its error message",
);

factory = new DocumentFactory(dependencies());
test.assert(factory.create("Sheet") instanceof UlyssesDoc, "create() reads the document type in any case: Sheet makes a Ulysses sheet");
test.assert(factory.create("NOTE") instanceof BearDoc, "and NOTE a Bear note");

test.section("DraftsDoc");

stops.length = 0;
ui = createMockUI();
const newDraft = new DraftsDoc(dependencies({ ui, select: () => undefined }), { createNewDraft: { menuSettings: { menuTitle: "Working title?", menuMessage: "", menuItems: [] } } });
test.assertEqual(newDraft.workingDraft, undefined, "cancelling the destination picker makes no draft");
test.assertDeepEqual(ui.allMessages, [], "and shows no message");
test.assertEqual(ui.menus.length, 0, "and does not go on to ask for a working title");
test.assertDeepEqual(stops, [["cancel", undefined]], "the run is cancelled quietly");

ui = createMockUI();
const draftsDoc = new DraftsDoc(dependencies({ ui }), { createNewDraft: { menuSettings: { menuTitle: "Working title?", menuMessage: "", menuItems: [] } } }, { docID: "DOC-1" });
test.assertDoesNotThrow(() => {
  draftsDoc.record = undefined;
}, "setting a missing record does not throw");
test.assertDeepEqual(ui.allMessages, [["error", "Record does not have an id!"]], "and shows its error once");

test.section("UlyssesDoc");

let ulysses = ulyssesWith({ error: true });
ui = createMockUI();
let sheet = new UlyssesDoc(dependencies({ ui, ulysses }), { draftsCallbackData: { baseURL: "", runActionParams: "", uuidParams: "" } });
sheet.content = "Text";
let saved;
test.assertDoesNotThrow(() => {
  saved = sheet.save();
}, "a sheet Ulysses does not create does not throw");
test.assertEqual(saved, false, "save() reports it failed");
test.assertEqual(sheet.docID, undefined, "and the document has no sheet ID");
test.assertDeepEqual(ulysses.calls.map(([name]) => name), ["newSheet"], "and nothing is sent to the missing sheet");
test.assertEqual(sheet.errorShown, true, "Ulysses showed its error, so the document says one was shown");

ulysses = ulyssesWith();
sheet = new UlyssesDoc(dependencies({ ui: createMockUI(), ulysses }), { draftsCallbackData: { baseURL: "", runActionParams: "", uuidParams: "" } });
sheet.content = "Text";
test.assertEqual(sheet.save(), false, "a sheet Ulysses does not return, with no error, is not saved");
test.assertEqual(sheet.errorShown, false, "and no error was shown, so the caller shows its own");

for (const { label, content, groupID, error } of [
  { label: "no text", content: "", groupID: "GROUP", error: 'The document for "blog" has no text to send to Ulysses.' },
  { label: "no group ID", content: "Text", groupID: null, error: 'Destination "blog" has no Ulysses group ID.' },
]) {
  stops.length = 0;
  ulysses = ulyssesWith({ newSheet: { identifier: "SHEET-9" } });
  ui = createMockUI();
  sheet = new UlyssesDoc(dependencies({ ui, ulysses, groupID }), { draftsCallbackData: { baseURL: "", runActionParams: "", uuidParams: "" } });
  sheet.destination = "blog";
  sheet.content = content;
  test.assertDoesNotThrow(() => {
    saved = sheet.save();
  }, `a document with ${label} does not throw on save`);
  test.assertEqual(saved, false, `with ${label}, save() reports it failed`);
  test.assertDeepEqual(ulysses.calls, [], "without asking Ulysses for a sheet");
  test.assertDeepEqual(ui.allMessages, [["error", error]], "it shows one error saying what is missing");
  test.assertDeepEqual(stops, [["cancel", undefined]], "cancels the run quietly");
  test.assertEqual(sheet.errorShown, true, "and says the error was shown");
}

stops.length = 0;
ulysses = ulyssesWith();
ui = createMockUI();
sheet = new UlyssesDoc(dependencies({ ui, ulysses }), { draftsCallbackData: { baseURL: "", runActionParams: "", uuidParams: "" } }, { docID: "SHEET-1" });
test.assertDoesNotThrow(() => {
  sheet.title;
  sheet.status;
  sheet.inPipeline;
}, "a sheet that does not load does not throw when read");
test.assertDeepEqual(ui.allMessages, [["error", "Ulysses sheet SHEET-1 could not be loaded."]], "it shows one error");
test.assertDeepEqual(stops, [["cancel", undefined]], "cancels the run quietly");
test.assertEqual(ulysses.calls.filter(([name]) => name == "readSheet").length, 1, "and asks Ulysses only once");
test.assertEqual(sheet.inPipeline, false, "it is not in the pipeline");

ulysses = ulyssesWith({ error: true });
ui = createMockUI();
sheet = new UlyssesDoc(dependencies({ ui, ulysses }), { draftsCallbackData: { baseURL: "", runActionParams: "", uuidParams: "" } }, { docID: "SHEET-2" });
sheet.title;
sheet.status;
test.assertDeepEqual(ui.allMessages, [], "when Ulysses reported the error itself, no second error is shown");

test.section("ulysses-v2 newSheet");

replyToCallbacks({ errorCode: "5", errorMessage: "Group not found" });
const realUlysses = new Ulysses();
let reply;
test.assertDoesNotThrow(() => {
  reply = realUlysses.newSheet("Text", "GROUP");
}, "an error reply to new-sheet does not throw");
test.assertEqual(reply, undefined, "and returns no sheet");
test.assertEqual(realUlysses.error, true, "with the error recorded");

test.section("BearDoc");

replyToCallbacks({});
ui = createMockUI();
let note = new BearDoc(dependencies({ ui }), { Title: "New note" });
test.assertDoesNotThrow(() => {
  saved = note.save();
}, "a note Bear does not create does not throw");
test.assertEqual(saved, false, "save() reports it failed");
test.assertEqual(note.errorShown, false, "and, with no error from Bear, says none was shown, so the caller shows its own");

callbacks = new FakeCallbacks({ succeeds: false });
setDraftsGlobals({ CallbackURL: callbacks });
const noteUI = createMockUI();
const bearUI = new RecordingApp();
setDraftsGlobals({ app: bearUI });
note = new BearDoc(dependencies({ ui: noteUI }), { Title: "New note" });
test.assertEqual(note.save(), false, "a note Bear does not confirm is not saved");
test.assertEqual(bearUI.messages("error").length, 1, "Bear shows its error");
test.assertEqual(note.errorShown, true, "and the document says it was shown, so the caller adds no second one");
setDraftsGlobals({ app: new RecordingApp() });

stops.length = 0;
replyToCallbacks({});
ui = createMockUI();
note = new BearDoc(dependencies({ ui }), { docID: "NOTE-1" });
test.assertDoesNotThrow(() => {
  note.title;
  note.status;
  note.inPipeline;
}, "a note that does not load does not throw when read");
test.assertDeepEqual(ui.allMessages, [["error", "Bear note NOTE-1 could not be loaded."]], "it shows one error");
test.assertDeepEqual(stops, [["cancel", undefined]], "cancels the run quietly");
test.assertEqual(callbacks.opened.filter((callback) => callback.baseURL.endsWith("open-note")).length, 1, "and asks Bear only once");

test.section("RecentRecords");

const written = [];
const recent = new RecentRecords(/** @type {any} */ ({
  ui: createMockUI(),
  tableName: "Content",
  settings: { recentDocsFile: "cp/recentRecords.json" },
  fileSystem: { read: () => ({ Content: [] }), write: (...args) => written.push(args) > 0 },
}));
const noDestination = /** @type {any} */ ({ title: "T", scrubbedTitle: "T", recordID: 1, docID: "D", docIDType: "DraftsID", destination: undefined, status: "writing" });
let savedRecent;
test.assertDoesNotThrow(() => {
  savedRecent = recent.save(noDestination);
}, "a document with no destination does not throw");
test.assertEqual(savedRecent, false, "it is not saved to recent records");
test.assertDeepEqual(written, [], "the recent records file is left as it was");
test.assertEqual(recent.stackTrace?.errorMessage, "activeDoc.destination == undefined", "and the reason is recorded for the caller's warning");

test.section("CloudFS");

/** @type {unknown} */
let read = "not read";
test.assertDoesNotThrow(() => {
  read = new CloudFS("/Library/Data").read("no-such-file-without-extension");
}, "a file name with no extension is read as text instead of throwing");
test.assertEqual(read, undefined, "and a missing one reads as nothing");

test.summary();
