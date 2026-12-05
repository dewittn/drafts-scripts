require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("modules/cp/managers/PipelineManager.js");
require("modules/cp/managers/StatusManager.js");
require("modules/cp/managers/DocumentManager.js");
require("modules/cp/managers/MenuOrchestrator.js");
require("modules/cp/managers/NavigationManager.js");

const test = new TestAssertions("Stopping after a failed load");

const stops = [];
/** @type {any} */ (globalThis).context = {
  cancel: (message) => {
    stops.push(["cancel", message]);
  },
  fail: (message) => {
    stops.push(["fail", message]);
  },
};
/** @type {any} */ (globalThis).draft = { uuid: "DRAFT-1", content: "Some text" };

const settings = loadRepoYAML("cp/ui.yaml");
const notLoaded = "Error: A valid document cannot be found!";

function failingRun() {
  const ui = createMockUI();
  const dbCalls = [];
  const record = { Status: "Editing" };
  const database = {
    databaseError: false,
    get currentRecord() {
      dbCalls.push("currentRecord");
      return record;
    },
    retrieveRecordByDocID: () => {
      dbCalls.push("retrieveRecordByDocID");
      return record;
    },
    retrieveRecordsByField: () => {
      dbCalls.push("retrieveRecordsByField");
      return undefined;
    },
    docIsInPipeline: () => dbCalls.push("docIsInPipeline") < 0,
    updateUsingDoc: () => dbCalls.push("updateUsingDoc") < 0,
  };
  const documentFactory = {
    load: () => ui.displayAppMessage("error", notLoaded),
    create: () => undefined,
  };
  let activeDoc;
  const context = {
    dependencyProvider: { ui, settings },
    database,
    documentFactory,
    statuses: { select: () => undefined },
    get activeDoc() {
      return activeDoc;
    },
    setActiveDoc(doc) {
      activeDoc = doc;
    },
  };
  stops.length = 0;
  const messages = () => ui.getInteractionsByType("appMessage").map((entry) => [entry.messageType, entry.message]);
  const menus = () => ui.getInteractionsByType("buildMenu").length;
  return { context: /** @type {any} */ (context), messages, menus, dbCalls };
}

test.section("Add to Pipeline, document not loaded");
let run = failingRun();
const added = new PipelineManager(run.context).addDocument("UlyssesID", "SHEET-1");
test.assertDeepEqual(run.messages(), [["error", notLoaded]], "shows the load error once");
test.assertDeepEqual(stops, [["cancel", undefined]], "then cancels the run quietly");
test.assertDeepEqual(run.dbCalls, [], "and never asks the database");
test.assertEqual(run.menus(), 0, "or asks whether to add it");
test.assertEqual(added, undefined, "returns nothing, so Update Status stops too");

test.section("Convert Draft, document not loaded");
run = failingRun();
new PipelineManager(run.context).convertDraft("DRAFT-1");
test.assertDeepEqual(run.messages(), [["error", notLoaded]], "shows the load error once, with no success message");
test.assertDeepEqual(stops, [["cancel", undefined]], "then cancels the run quietly");
test.assertDeepEqual(run.dbCalls, [], "and never asks the database");

test.section("Convert Draft, sheet not saved");
run = failingRun();
let deletedDrafts = 0;
run.context.setActiveDoc({ title: "A Draft", docID: "DRAFT-1", docIDType: "DraftsID", status: "Writing", destination: "blog", content: "", delete: () => deletedDrafts++ });
run.context.destinations = { ...run.context.destinations, lookupDocConvertionData: () => ({ newDocType: "sheet" }) };
run.context.recentRecords = { save: () => run.dbCalls.push("recent.save") > 0 };
const unsavedSheet = 'Destination "blog" has no Ulysses group ID.';
run.context.documentFactory.create = () => ({
  errorShown: false,
  docIDType: "UlyssesID",
  save() {
    run.context.dependencyProvider.ui.displayAppMessage("error", unsavedSheet);
    this.errorShown = true;
    return false;
  },
});
new PipelineManager(run.context).convertDraft("DRAFT-1");
test.assertDeepEqual(run.messages(), [["error", unsavedSheet]], "shows only the document's error, with no success message");
test.assertEqual(deletedDrafts, 0, "keeps the draft");
test.assertEqual(run.dbCalls.includes("updateUsingDoc"), false, "saves nothing to the database");
test.assertEqual(run.dbCalls.includes("recent.save"), false, "or a recent record");

test.section("Sync Status, document not loaded");
run = failingRun();
const synced = new StatusManager(run.context).syncStatusFromDatabase("SHEET-1");
test.assertDeepEqual(run.messages(), [["error", notLoaded]], "shows the load error once");
test.assertDeepEqual(stops, [["cancel", undefined]], "then cancels the run quietly");
test.assertEqual(synced, undefined, "and does not report success");

test.section("New draft not created");
run = failingRun();
const created = new DocumentManager(run.context).create();
test.assertEqual(created, undefined, "returns nothing for ContentPipeline.createNewDoc() to stop on");
test.assertDeepEqual(run.messages(), [], "shows nothing itself");

test.section("Select Other Content, status picker cancelled");
run = failingRun();
const next = new MenuOrchestrator(run.context).showDocumentsByStatus();
test.assertDeepEqual(run.messages(), [], "shows no message");
test.assertEqual(next, "canceled", "returns \"canceled\", which ends the run as a dismissed menu does");
test.assertDeepEqual(run.dbCalls, [], "and never queries the database");

test.section("Select Other Content, database error");
run = failingRun();
run.context.statuses = { select: () => "Editing" };
run.context.database.databaseError = true;
run.context.database.stackTrace = { errorMessage: "NocoDB Error" };
const afterError = new MenuOrchestrator(run.context).showDocumentsByStatus();
test.assertDeepEqual(run.messages(), [["error", "Database Error!"]], "shows the database error once");
test.assertEqual(run.menus(), 0, "and shows no content menu");
test.assertEqual(afterError, undefined, "returns nothing, which ends the run");

test.section("Get URL, database error");
run = failingRun();
const link = new NavigationManager(run.context).getPublishedPostURL(2026);
test.assertEqual(link, undefined, "returns no link");
test.assertDeepEqual(stops, [["cancel", undefined]], "cancels the run quietly");
test.assertDeepEqual(run.messages(), [], "adds no message of its own to the database's");
test.assertEqual(run.menus(), 0, "and shows no menu");

test.summary();
