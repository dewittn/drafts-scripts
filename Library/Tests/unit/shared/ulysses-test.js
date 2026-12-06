require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");
require("shared/libraries/ulysses-v2.js");

const test = new TestAssertions("Ulysses");

let callbacks = new FakeCallbacks({ responses: [{ errorCode: "31", errorMessage: "Sheet not found" }] });
let fakeApp = new RecordingApp();
let stops = new RecordingContext();
setDraftsGlobals({
  CallbackURL: callbacks,
  app: fakeApp,
  context: stops,
  device: { model: "Mac" },
  Credential: new FakeCredentials({ "access-token": "" }),
});

test.section("error state");
const ulysses = Ulysses.create();
test.assertEqual(ulysses.getVersion(), undefined, "a failed call returns undefined");
test.assert(ulysses.error, "and sets the error");
test.assertEqual(ulysses.errorCode, "31", "with its code");
test.assertEqual(fakeApp.messages("error")[0], "Ulysses Error 31 - Sheet not found", "and shows the error");
test.assertDeepEqual(fakeApp.copied, ["Ulysses Error 31 - Sheet not found"], "and copies it");

callbacks.responses.push({ apiVersion: "2" });
test.assertDeepEqual(ulysses.getVersion(), { apiVersion: "2" }, "the next call returns its reply");
test.assertEqual(ulysses.error, false, "and clears the earlier error");
test.assertEqual(ulysses.errorMessage, undefined, "and its message");

test.section("authorize with no reply");

const unauthorized = Ulysses.create();
callbacks = new FakeCallbacks({ responses: [undefined] });
fakeApp = new RecordingApp();
stops = new RecordingContext();
setDraftsGlobals({ CallbackURL: callbacks, app: fakeApp, context: stops });
const opened = () => callbacks.opened.map((callback) => callback.baseURL);
let sheet;
test.assertDoesNotThrow(() => {
  sheet = unauthorized.readSheet("SHEET-1");
}, "an authorize callback with no reply does not throw");
test.assertEqual(sheet, undefined, "returns no sheet");
test.assertDeepEqual(opened(), ["ulysses://x-callback-url/authorize"], "and makes no read-sheet call without a token");
test.assertDeepEqual(fakeApp.messages("error"), ["Ulysses sent no access token for this device (Mac)."], "shows one error");
test.assertEqual(stops.cancels.length, 1, "and cancels the run");
test.assert(unauthorized.error, "so callers see the error and add none of their own");

unauthorized.removeNote("SHEET-1", 0);
test.assertEqual(opened().length, 1, "a later call in the same run does not ask Ulysses again");
test.assertEqual(fakeApp.messages("error").length, 1, "or show a second error");

const token = "SIM-ULYSSES-TOKEN";

/** @param {(Record<string, any> | undefined)[]} [responses] */
function authorizedUlysses(responses = []) {
  const sent = new FakeCallbacks({ responses });
  const shown = new RecordingApp();
  const credentials = new FakeCredentials({ "access-token": token });
  setDraftsGlobals({
    CallbackURL: sent,
    app: shown,
    context: new RecordingContext(),
    device: { model: "Mac" },
    Credential: credentials,
    HTML: { escape: (/** @type {string} */ text) => `escaped(${text})` },
  });
  return { ulysses: Ulysses.create(), sent, shown, credentials };
}

/** @param {FakeCallbacks} sent */
const callbacksSent = (sent) =>
  sent.opened.map((callback) => ({ url: callback.baseURL, parameters: callback.parameters, waits: callback.waitForResponse }));

test.section("what each call sends to Ulysses");

/** @type {[string, (ulysses: Ulysses) => unknown, string, Record<string, any>, boolean][]} */
const calls = [
  ["readSheet()", (u) => u.readSheet("SHEET-1"), "read-sheet", { id: "SHEET-1", text: "No", "access-token": token }, true],
  ["readSheet() asking for the text", (u) => u.readSheet("SHEET-1", "Yes"), "read-sheet", { id: "SHEET-1", text: "Yes", "access-token": token }, true],
  ["attachNote() in another format", (u) => u.attachNote("SHEET-1", "<p>Note</p>", "html"), "attach-note", { id: "SHEET-1", text: "<p>Note</p>", format: "html" }, false],
  ["attachNote() in a format Ulysses lacks", (u) => u.attachNote("SHEET-1", "Note", "rtf"), "attach-note", { id: "SHEET-1", text: "Note" }, false],
  ["updateNote() with no index or format", (u) => u.updateNote("SHEET-1", "Note"), "update-note", { id: "SHEET-1", text: "Note", "access-token": token }, false],
  ["updateNote()", (u) => u.updateNote("SHEET-1", "Note", 2, "markdown"), "update-note", { id: "SHEET-1", text: "Note", "access-token": token, format: "markdown", index: 2 }, false],
  ["updateNote() on the first note", (u) => u.updateNote("SHEET-1", "Note", 0, "text"), "update-note", { id: "SHEET-1", text: "Note", "access-token": token, format: "text", index: 0 }, false],
  ["updateNote() with an index that is not a whole number", (u) => u.updateNote("SHEET-1", "Note", 1.5, "text"), "update-note", { id: "SHEET-1", text: "Note", "access-token": token, format: "text" }, false],
  ["removeNote() on the first note", (u) => u.removeNote("SHEET-1", 0), "remove-note", { id: "SHEET-1", "access-token": token, index: 0 }, false],
  ["removeNote() with no index", (u) => u.removeNote("SHEET-1"), "remove-note", { id: "SHEET-1", "access-token": token }, false],
  ["attachKeywords()", (u) => u.attachKeywords("SHEET-1", "Pipeline,Editing"), "attach-keywords", { id: "SHEET-1", keywords: "Pipeline,Editing" }, true],
  ["removeKeywords()", (u) => u.removeKeywords("SHEET-1", "Editing"), "remove-keywords", { id: "SHEET-1", keywords: "Editing", "access-token": token }, true],
  ["newSheet() at an index", (u) => u.newSheet("# Essay", "GROUP-1", "text", 0), "new-sheet", { text: "# Essay", group: "GROUP-1", format: "text", index: 0 }, true],
  ["newGroup()", (u) => u.newGroup("Drafts", "GROUP-1", 3), "new-group", { name: "Drafts", parent: "GROUP-1", index: 3 }, true],
  ["newGroup() at the top level", (u) => u.newGroup("Drafts"), "new-group", { name: "Drafts" }, true],
  ["insert()", (u) => u.insert("SHEET-1", "Line", "text", "begin", "prepend"), "insert", { id: "SHEET-1", text: "Line", format: "text", position: "begin", newline: "prepend" }, true],
  ["insert() with no format, position or newline", (u) => u.insert("SHEET-1", "Line"), "insert", { id: "SHEET-1", text: "Line" }, true],
  ["insert() with a position and newline Ulysses lacks", (u) => u.insert("SHEET-1", "Line", "text", "middle", "twice"), "insert", { id: "SHEET-1", text: "Line", format: "text" }, true],
  ["attachImage(), sending the base64 as given, unescaped, for Drafts to URL-encode", (u) => u.attachImage("SHEET-1", "iVBORw0KGgo+/=", "png", "cover.png"), "attach-image", { id: "SHEET-1", image: "iVBORw0KGgo+/=", filename: "cover.png", format: "png" }, false],
  ["attachImage() with no filename", (u) => u.attachImage("SHEET-1", "iVBORw0KGgo+/=", "png"), "attach-image", { id: "SHEET-1", image: "iVBORw0KGgo+/=", format: "png" }, false],
  ["attachImage() with a filename only", (u) => u.attachImage("SHEET-1", "iVBORw0KGgo+/=", undefined, "cover.png"), "attach-image", { id: "SHEET-1", image: "iVBORw0KGgo+/=", filename: "cover.png" }, false],
  ["setGroupTitle()", (u) => u.setGroupTitle("GROUP-1", "Essays"), "set-group-title", { group: "GROUP-1", title: "Essays", "access-token": token }, true],
  ["setSheetTitle()", (u) => u.setSheetTitle("SHEET-1", "Essay", "heading2"), "set-sheet-title", { sheet: "SHEET-1", title: "Essay", "access-token": token, type: "heading2" }, true],
  ["setSheetTitle() with a type Ulysses lacks", (u) => u.setSheetTitle("SHEET-1", "Essay", "heading7"), "set-sheet-title", { sheet: "SHEET-1", title: "Essay", "access-token": token }, true],
  ["setSheetTitle() with no type", (u) => u.setSheetTitle("SHEET-1", "Essay"), "set-sheet-title", { sheet: "SHEET-1", title: "Essay", "access-token": token }, true],
  ["move()", (u) => u.move("SHEET-1", "GROUP-2", 0), "move", { id: "SHEET-1", targetGroup: "GROUP-2", "access-token": token, index: 0 }, true],
  ["copy()", (u) => u.copy("SHEET-1", "GROUP-2", 1), "copy", { id: "SHEET-1", targetGroup: "GROUP-2", index: 1 }, true],
  ["trash()", (u) => u.trash("SHEET-1"), "trash", { id: "SHEET-1", "access-token": token }, false],
  ["getItem()", (u) => u.getItem("GROUP-1"), "get-item", { id: "GROUP-1", recursive: "Yes", "access-token": token }, true],
  ["getRootItems()", (u) => u.getRootItems(), "get-root-items", { recursive: "No", "access-token": token }, true],
  ["openAll()", (u) => u.openAll(), "open-all", {}, false],
];

calls.forEach(([name, call, action, parameters, waits]) => {
  const { ulysses: client, sent, shown } = authorizedUlysses();
  call(client);
  test.assertDeepEqual(callbacksSent(sent), [{ url: `ulysses://x-callback-url/${action}`, parameters, waits }], `${name} sends ${action} with only the parameters Ulysses reads`);
  test.assertDeepEqual(shown.messages("warning"), [], `${name} shows no warning`);
});

const { ulysses: imageSender, sent: imageSent } = authorizedUlysses();
imageSender.attachImage("SHEET-1", "IMAGE-DATA", "png");
test.assertDeepEqual(Object.keys(imageSent.opened[0].parameters), ["id", "image", "format"], "attachImage() with no filename leaves the filename out, not sent empty");

const { ulysses: credentialed, credentials } = authorizedUlysses();
credentialed.removeKeywords("SHEET-1", "Editing");
test.assertDeepEqual(credentials.created, ["Ulysses (Mac)"], "the access token is read from this device's Ulysses credential");

const { ulysses: opener, sent: openSent, shown: openShown } = authorizedUlysses();
opener.open("SHEET 1&2");
test.assertDeepEqual(openShown.opened, ["ulysses://x-callback-url/open?id=SHEET%201%262"], "open() opens the sheet's URL with its ID encoded");
test.assertEqual(openSent.opened.length, 0, "without a callback");

test.section("a callback Ulysses does not confirm");

/** @param {FakeCallbacksOptions} outcome */
function unconfirmedUlysses(outcome) {
  const sent = new FakeCallbacks({ responses: [{}], ...outcome });
  const shown = new RecordingApp();
  const stopped = new RecordingContext();
  setDraftsGlobals({ CallbackURL: sent, app: shown, context: stopped, device: { model: "Mac" }, Credential: new FakeCredentials({ "access-token": token }) });
  return { ulysses: Ulysses.create(), shown, stopped };
}

const cancelled = unconfirmedUlysses({ succeeds: false, failsWith: "cancelled" });
test.assertEqual(cancelled.ulysses.attachKeywords("SHEET-1", "Pipeline"), undefined, "a cancelled callback returns nothing");
test.assertEqual(cancelled.ulysses.error, true, "and counts as an error");
test.assertEqual(cancelled.ulysses.errorCode, "cancelled", "with how it ended as the code");
test.assertDeepEqual(cancelled.shown.messages("error"), ["Ulysses Error cancelled - attach-keywords was not confirmed"], "and one error naming the call");
test.assertEqual(cancelled.stopped.cancels.length, 1, "which cancels the run");

const unanswered = unconfirmedUlysses({ succeeds: false });
unanswered.ulysses.attachNote("SHEET-1", "Note");
test.assertEqual(unanswered.ulysses.error, false, "a call that does not wait for Ulysses is not judged by the reply");

test.section("Quick Look URL");

const sheetPath = "/Users/writer/Library/Ulysses/Sheet.ulysses";
const { ulysses: looker } = authorizedUlysses([{ url: sheetPath }]);
test.assertEqual(looker.getQuickLookUrl("SHEET-1"), sheetPath, "getQuickLookUrl() returns the URL as Ulysses sends it");

test.section("an ID that is not text");

const { ulysses: untyped, sent: untypedSent, shown: untypedShown } = authorizedUlysses();
test.assertEqual(untyped.readSheet(/** @type {any} */ (undefined)), undefined, "readSheet() with no ID returns nothing");
untyped.updateNote(/** @type {any} */ (42), "Note", 0, "markdown");
test.assertEqual(untypedSent.opened.length, 0, "and neither call reaches Ulysses");
test.assertDeepEqual(
  untypedShown.messages("warning"),
  ["Ulysses-v2.js, readSheet: Incorrect or missing value!", "Ulysses-v2.js, updateNote: Incorrect or missing value!"],
  "each warns, naming the method",
);

test.section("reading a sheet");

const sheetData = {
  identifier: "SHEET-1",
  title: "Sample Essay",
  keywords: ["Pipeline", "Editing"],
  notes: ["An excerpt", "A link"],
  groupName: "Essays",
  groupID: "GROUP-1",
  changeToken: "CHANGE-7",
  isMaterial: false,
};
const { ulysses: reader } = authorizedUlysses([{ sheet: JSON.stringify(sheetData) }]);
const read = reader.readSheet("SHEET-1");
test.assert(read instanceof UlyssesSheet, "a reply with a sheet becomes a UlyssesSheet");
const readSheet = /** @type {UlyssesSheet} */ (read);
test.assertDeepEqual(
  {
    identifier: readSheet.identifier,
    title: readSheet.title,
    keywords: readSheet.keywords,
    notes: readSheet.notes,
    groupName: readSheet.groupName,
    groupID: readSheet.groupID,
    changeToken: readSheet.changeToken,
    isMaterial: readSheet.isMaterial,
  },
  sheetData,
  "that reads every field of the reply's sheet",
);
test.assertEqual(readSheet.hasKeyword("pipeline"), true, "hasKeyword() ignores case");
test.assertEqual(readSheet.hasKeyword("Edit"), false, "and matches whole keywords only");

const { ulysses: sheetless } = authorizedUlysses([{ changeToken: "CHANGE-7" }]);
test.assertDeepEqual(sheetless.readSheet("SHEET-1"), { changeToken: "CHANGE-7" }, "a reply with no sheet is returned as it came");
const { ulysses: silent } = authorizedUlysses([undefined]);
test.assertEqual(silent.readSheet("SHEET-1"), undefined, "and no reply returns nothing");

const { ulysses: created } = authorizedUlysses([{ sheet: JSON.stringify({ identifier: "SHEET-2", title: "New", keywords: [], notes: [] }) }]);
const newSheet = created.newSheet("# New", "GROUP-1");
test.assertEqual(newSheet instanceof UlyssesSheet ? newSheet.identifier : newSheet, "SHEET-2", "newSheet() turns its reply's sheet into a UlyssesSheet too");

test.section("reading items");

const item = { type: "group", title: "Essays", children: [] };
const { ulysses: itemReader } = authorizedUlysses([{ item: JSON.stringify(item) }, { status: "no item" }]);
test.assertDeepEqual(itemReader.getItem("GROUP-1"), item, "getItem() parses the reply's item");
test.assertDeepEqual(itemReader.getItem("GROUP-1"), { status: "no item" }, "and returns a reply with no item as it came");
const { ulysses: rootReader } = authorizedUlysses([{ items: JSON.stringify([item]) }]);
test.assertDeepEqual(rootReader.getRootItems(), [item], "getRootItems() parses the reply's items");

test.summary();
