require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/ulysses-fake.js");
require("modules/cp/core/DependencyProvider.js");
require("modules/cp/core/Statuses.js");
require("modules/cp/core/Destinations.js");
require("modules/cp/utils/TextUtilities.js");
require("modules/cp/documents/UlyssesDocument.js");

const test = new TestAssertions("UlyssesDoc keeps a sheet's keywords and notes in step with the pipeline");

const RealDate = Date;
function stepClockOneSecondPerReading() {
  let now = RealDate.UTC(2026, 11, 5);
  /** @type {any} */ (globalThis).Date = class extends RealDate {
    constructor() {
      now += 1000;
      super(now);
    }
  };
}
stepClockOneSecondPerReading();

const destinationsFile = loadRepoYAML("cp/destinations.yaml");

/** @type {UlyssesDocSettings} */
const ulyssesDocSettings = {
  excerptText: "Excerpt placeholder",
  darftsCallbackData: { baseURL: "drafts://x-callback-url/", runActionParams: "runAction?action=", uuidParams: "&text=" },
  piplineLinks: [
    { linkText: "Update Status", actionName: "updateStatusWithUlyssesID" },
    { linkText: "Sync Status", actionName: "syncStatusWithUlyssesID" },
  ],
};

function sheetDoc(ulysses, record = {}, ui = createMockUI()) {
  const source = /** @type {DependencySource} */ ({
    ui,
    ulysses,
    text: new TextUtilities(),
    fs: { read: () => destinationsFile },
    settings: {
      statuses: { statusList: ["Drafting", "Writing", "Editing"] },
      destinations: { destinationsFile: "destinations.json" },
    },
  });
  const provider = new DependencyProvider(source, "Content", "Pipeline");
  source.statuses = new Statuses(provider);
  source.destinations = new Destinations(provider);
  return new UlyssesDoc(provider, ulyssesDocSettings, record);
}

const callsTo = (ulysses, name) => ulysses.calls.filter(([called]) => called == name).map(([, ...args]) => args);

const pipelineLinks = (docID) =>
  [
    `[Update Status](drafts://x-callback-url/runAction?action=updateStatusWithUlyssesID&text=${docID})`,
    `[Sync Status](drafts://x-callback-url/runAction?action=syncStatusWithUlyssesID&text=${docID})`,
  ].join("\n");

test.section("Saving a new sheet");

let ulysses = ulyssesWith({ newSheet: { identifier: "SHEET-1" } });
const saved = sheetDoc(ulysses);
saved.status = "Writing";
saved.destination = "nr.com";
saved.content = "# Essay";
test.assertDeepEqual(ulysses.calls, [], "status and destination set before the sheet exists send nothing to Ulysses");

test.assertEqual(saved.save(), true, "save() reports the new sheet");
test.assertEqual(saved.docID, "SHEET-1", "the document takes the new sheet's ID");
test.assertDeepEqual(callsTo(ulysses, "newSheet"), [["# Essay", destinationsFile.Content["nr.com"].groupID]], "the text goes to the destination's Ulysses group");
test.assertDeepEqual(callsTo(ulysses, "attachKeywords"), [["SHEET-1", "Pipeline, nr.com, Writing"]], "the sheet is tagged with the pipeline tag, its destination and its status");
test.assertDeepEqual(
  callsTo(ulysses, "attachNote"),
  [["SHEET-1", "Excerpt placeholder"], ["SHEET-1", pipelineLinks("SHEET-1")]],
  "it gets the excerpt note, then one note of Drafts links that run each pipeline action on this sheet",
);

test.assertEqual(saved.save(), false, "a second save() reports nothing saved");
test.assertEqual(callsTo(ulysses, "newSheet").length, 1, "without making another sheet");
test.assertEqual(saved.docID, "SHEET-1", "and the document keeps its sheet ID");

ulysses = ulyssesWith({ newSheet: { identifier: "SHEET-2", notes: ["Earlier note"] } });
const withNote = sheetDoc(ulysses, { Status: "Writing", Destination: "nr.com" });
withNote.content = "# Essay";
withNote.save();
test.assertDeepEqual(
  ulysses.calls.filter(([name]) => name == "removeNote" || name == "attachNote"),
  [
    ["removeNote", "SHEET-2", 0],
    ["attachNote", "SHEET-2", "Excerpt placeholder"],
    ["attachNote", "SHEET-2", pipelineLinks("SHEET-2")],
    ["attachNote", "SHEET-2", "Earlier note"],
  ],
  "a note already on the new sheet is moved after the pipeline notes",
);

test.section("Reading a sheet's status, destination and pipeline tag");

ulysses = ulyssesWith({ readSheet: { identifier: "SHEET-3", keywords: ["Pipeline", "NR.com", "Writing"] } });
const tagged = sheetDoc(ulysses, { docID: "SHEET-3" });
test.assertEqual(tagged.status, "Writing", "the status is the keyword that matches a pipeline status");
test.assertEqual(tagged.destination, "nr.com", "the destination is the keyword that matches a destination, in any case");
test.assertEqual(tagged.inPipeline, true, "a sheet with the pipeline tag is in the pipeline");

ulysses = ulyssesWith({ readSheet: { identifier: "SHEET-4", keywords: ["NR.com", "Writing"] } });
test.assertEqual(sheetDoc(ulysses, { docID: "SHEET-4" }).inPipeline, false, "a sheet without it is not");

test.section("Changing the status or destination of a saved sheet");

ulysses = ulyssesWith();
const moving = sheetDoc(ulysses, { docID: "SHEET-5", Status: "Writing", Destination: "nr.com" });
moving.status = "Editing";
test.assertDeepEqual(
  ulysses.calls,
  [["removeKeywords", "SHEET-5", "Writing"], ["attachKeywords", "SHEET-5", "Editing"]],
  "a new status replaces the old status keyword",
);
test.assertEqual(moving.status, "Editing", "and is the document's status");

ulysses.calls.length = 0;
moving.destination = "coto.studio";
test.assertDeepEqual(
  ulysses.calls,
  [["removeKeywords", "SHEET-5", "nr.com"], ["attachKeywords", "SHEET-5", "coto.studio"]],
  "a new destination replaces the old destination keyword",
);
test.assertEqual(moving.destination, "coto.studio", "and is the document's destination");

ulysses.calls.length = 0;
moving.status = "Editing";
moving.destination = "substack";
test.assertDeepEqual(ulysses.calls, [], "the same status, or a destination that does not exist, changes nothing");
test.assertEqual(moving.destination, "coto.studio", "and the destination stays as it was");

test.section("Adding a sheet to the pipeline and taking it out");

ulysses = ulyssesWith();
const joining = sheetDoc(ulysses, { docID: "SHEET-6", Status: "Writing" });
joining.inPipeline = true;
test.assertDeepEqual(ulysses.calls, [["attachKeywords", "SHEET-6", "Pipeline"]], "joining the pipeline adds the pipeline tag");
test.assertEqual(joining.inPipeline, true, "and the sheet is in the pipeline");

ulysses.calls.length = 0;
joining.inPipeline = false;
test.assertDeepEqual(ulysses.calls, [["removeKeywords", "SHEET-6", "Pipeline,Writing"]], "leaving it removes the pipeline tag and the status");
test.assertEqual(joining.status, "", "and clears the status");

test.section("Setting the record");

const ui = createMockUI();
const recorded = sheetDoc(ulyssesWith(), { docID: "SHEET-7" }, ui);
/** @type {DocRecord} */
const draftRecord = { id: 42, docID: "DRAFT-UUID", docIDType: "DraftsID", Title: "Essay" };
recorded.record = draftRecord;
test.assertDeepEqual(
  recorded.record,
  { id: 42, docID: "SHEET-7", docIDType: "UlyssesID", Title: "Essay" },
  "a record from the draft the sheet replaced is pointed at the sheet",
);
test.assertEqual(recorded.recordID, 42, "and keeps its NocoDB ID");

recorded.record = { Title: "No ID" };
test.assertEqual(recorded.record.Title, "Essay", "a record with no document ID is not taken");
test.assertDeepEqual(
  ui.getInteractionsByType("appMessage").map((entry) => [entry.messageType, entry.message]),
  [["error", "Record does not have an id!"]],
  "and shows one error",
);

test.summary();
