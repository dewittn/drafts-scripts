require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/drafts-globals.js");
require("../Tests/fixtures/cp-fakes.js");
require("modules/cp/managers/PipelineManager.js");
require("modules/cp/managers/StatusManager.js");
require("modules/cp/managers/DocumentManager.js");
require("modules/cp/managers/MenuOrchestrator.js");
require("modules/cp/managers/NavigationManager.js");

const test = new TestAssertions("Stopping after a failed load");

const runContext = new RecordingContext();
const { stops } = runContext;
setDraftsGlobals({ context: runContext, draft: { uuid: "DRAFT-1", content: "Some text" } });

const settings = loadRepoYAML("cp/ui.yaml");
const notLoaded = "Error: A valid document cannot be found!";

function failingRun({ databaseError = false } = {}) {
  const ui = createMockUI();
  const dbCalls = [];
  /** @type {PipelineRecord} */
  const record = {
    id: 1,
    fields: { Title: "A Draft", Status: "Editing", Destination: "blog" },
    docID: "DRAFT-1",
    docIDType: "DraftsID",
    Title: "A Draft",
    Status: "Editing",
    Destination: "blog",
  };
  /** @type {ManagerDatabase} */
  const database = {
    databaseError,
    stackTrace: databaseError ? { errorMessage: "NocoDB Error" } : undefined,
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
    deleteUsingDoc: () => dbCalls.push("deleteUsingDoc") < 0,
    updateUsingDoc: () => {
      dbCalls.push("updateUsingDoc");
      return false;
    },
  };
  const documentFactory = {
    load: () => ui.displayAppMessage("error", notLoaded),
    create: () => undefined,
  };
  stops.length = 0;
  return { context: managerContextWith({ ui, settings, database, documentFactory }), ui, dbCalls };
}

test.section("Add to Pipeline, document not loaded");
let run = failingRun();
const added = new PipelineManager(run.context).addDocument("UlyssesID", "SHEET-1");
test.assertDeepEqual(run.ui.allMessages, [["error", notLoaded]], "shows the load error once");
test.assertDeepEqual(stops, [["cancel", undefined]], "then cancels the run quietly");
test.assertDeepEqual(run.dbCalls, [], "and never asks the database");
test.assertEqual(run.ui.menus.length, 0, "or asks whether to add it");
test.assertEqual(added, undefined, "returns nothing, so Update Status stops too");

test.section("Convert Draft, document not loaded");
run = failingRun();
new PipelineManager(run.context).convertDraft("DRAFT-1");
test.assertDeepEqual(run.ui.allMessages, [["error", notLoaded]], "shows the load error once, with no success message");
test.assertDeepEqual(stops, [["cancel", undefined]], "then cancels the run quietly");
test.assertDeepEqual(run.dbCalls, [], "and never asks the database");

test.section("Convert Draft, sheet not saved");
run = failingRun();
let deletedDrafts = 0;
run.context.setActiveDoc(pipelineDocWith({ title: "A Draft", docID: "DRAFT-1", docIDType: "DraftsID", status: "Writing", destination: "blog", content: "", delete: () => deletedDrafts++ }));
run.context.destinations = { ...run.context.destinations, lookupDocConversionData: () => ({ convertDoc: false, newDocType: "sheet" }) };
run.context.recentRecords = { ...run.context.recentRecords, save: () => run.dbCalls.push("recent.save") > 0 };
const unsavedSheet = 'Destination "blog" has no Ulysses group ID.';
let sheetErrorShown = false;
run.context.documentFactory.create = () =>
  pipelineDocWith({
    docIDType: "UlyssesID",
    get errorShown() {
      return sheetErrorShown;
    },
    save() {
      run.ui.displayAppMessage("error", unsavedSheet);
      sheetErrorShown = true;
      return false;
    },
  });
new PipelineManager(run.context).convertDraft("DRAFT-1");
test.assertDeepEqual(run.ui.allMessages, [["error", unsavedSheet]], "shows only the document's error, with no success message");
test.assertEqual(deletedDrafts, 0, "keeps the draft");
test.assertEqual(run.dbCalls.includes("updateUsingDoc"), false, "saves nothing to the database");
test.assertEqual(run.dbCalls.includes("recent.save"), false, "or a recent record");

test.section("Sync Status, document not loaded");
run = failingRun();
const synced = new StatusManager(run.context).syncStatusFromDatabase("SHEET-1");
test.assertDeepEqual(run.ui.allMessages, [["error", notLoaded]], "shows the load error once");
test.assertDeepEqual(stops, [["cancel", undefined]], "then cancels the run quietly");
test.assertEqual(synced, undefined, "and does not report success");

test.section("New draft not created");
run = failingRun();
const created = new DocumentManager(run.context).create();
test.assertEqual(created, undefined, "returns nothing for ContentPipeline.createNewDoc() to stop on");
test.assertDeepEqual(run.ui.allMessages, [], "shows nothing itself");

test.section("Select Other Content, status picker cancelled");
run = failingRun();
const next = new MenuOrchestrator(run.context).showDocumentsByStatus();
test.assertDeepEqual(run.ui.allMessages, [], "shows no message");
test.assertEqual(next, "canceled", "returns \"canceled\", which ends the run as a dismissed menu does");
test.assertDeepEqual(run.dbCalls, [], "and never queries the database");

test.section("Select Other Content, database error");
run = failingRun({ databaseError: true });
run.context.statuses = { ...run.context.statuses, select: () => "Editing" };
const afterError = new MenuOrchestrator(run.context).showDocumentsByStatus();
test.assertDeepEqual(run.ui.allMessages, [["error", "Database Error!"]], "shows the database error once");
test.assertEqual(run.ui.menus.length, 0, "and shows no content menu");
test.assertEqual(afterError, undefined, "returns nothing, which ends the run");

test.section("Get URL, database error");
run = failingRun();
const link = new NavigationManager(run.context).getPublishedPostURL(2026);
test.assertEqual(link, undefined, "returns no link");
test.assertDeepEqual(stops, [["cancel", undefined]], "cancels the run quietly");
test.assertDeepEqual(run.ui.allMessages, [], "adds no message of its own to the database's");
test.assertEqual(run.ui.menus.length, 0, "and shows no menu");

test.summary();
