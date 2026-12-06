require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/cp-sim.js");

const test = new TestAssertions("Content Pipeline welcome menu in the simulator");

const welcome = { Welcome: { file: "cp/welcome.js" } };
const olderEssay = { uuid: "SIM-OLDER", content: "# An Older Essay\n\nText.", tags: ["inbox", "Pipeline::Editing"] };
const toAddContent = { button: "addContent", fields: { recent: [0] } };

test.section("a menu step leads to the next menu");
const stepped = cpSimulation({
  drafts: [olderEssay],
  actions: welcome,
  answers: { "Welcome to the Content Pipeline": toAddContent, "Add Document to Pipeline": { cancel: true } },
});
stepped.run("Welcome");
assertRecordedFlow(test, "cp/welcome-add-content", stepped);
const prompts = stepped.entries.filter((entry) => entry.type == "prompt").map((entry) => entry.text);
test.assertDeepEqual(prompts, ["Welcome to the Content Pipeline", "Add Document to Pipeline"], "Create or Add Content opens the add-content menu");

test.section("Add from Ulysses Sheet ID");
const sheetAdded = cpSimulation({
  drafts: [olderEssay],
  actions: welcome,
  replies: JSON.parse(cpSimFixture("replies/add-sheet.json")),
  answers: {
    "Welcome to the Content Pipeline": toAddContent,
    "Add Document to Pipeline": "addSheetToPipeline",
    "Enter UlyssesID": { button: "ok", fields: { docID: "SIM-SHEET" } },
    "Add to Pipeline": "yes",
    "Choose Status:": "Editing",
    "Choose destination:": { button: "ok", fields: { destination: [0] } },
  },
});
sheetAdded.run("Welcome");
assertRecordedFlow(test, "cp/welcome-add-sheet", sheetAdded);
const addedSheet = sheetAdded.entries.filter((entry) => entry.type == "http" && entry.text.startsWith("POST ")).map((entry) => entry.detail.body.fields);
test.assertDeepEqual(
  addedSheet.map((fields) => [fields.docID, fields.docIDType, fields.Status]),
  [["SIM-SHEET", "UlyssesID", "Editing"]],
  "asks for a sheet ID and adds that sheet to NocoDB, as Add Sheet to Pipeline does",
);
test.assertDeepEqual(
  sheetAdded.entries.filter((entry) => entry.type == "message(success)").map((entry) => entry.text),
  ["Document was added to the Content Pipeline."],
  "then says so",
);
test.assertDeepEqual(sheetAdded.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.section("no recent records");
const noRecent = cpSimulation({
  actions: welcome,
  files: { "/Library/Data/cp/recentRecords.json": { Content: [] } },
  answers: { "Welcome to the Content Pipeline": { button: "addContent" }, "Add Document to Pipeline": { cancel: true } },
});
test.assertDoesNotThrow(() => noRecent.run("Welcome"), "a step chosen with no recent record to pick does not throw");
const noRecentPrompts = noRecent.entries.filter((entry) => entry.type == "prompt").map((entry) => entry.text);
test.assertDeepEqual(noRecentPrompts, ["Welcome to the Content Pipeline", "Add Document to Pipeline"], "and the chosen step still opens its menu");

test.section("a settings file naming an unknown step");
const settings = JSON.parse(cpSimFixture("settings.json"));
const addContentButton = settings.welcome.menuSettings.menuItems.find((item) => item.data.value == "addContent");
addContentButton.data.value = "addContnet";
const misnamed = cpSimulation({
  drafts: [olderEssay],
  actions: welcome,
  files: { "/Library/Data/cp/settings.json": settings },
  answers: { "Welcome to the Content Pipeline": { button: "addContnet", fields: { recent: [0] } } },
});
misnamed.run("Welcome");
assertRecordedFlow(test, "cp/welcome-unknown-step", misnamed);
const errors = misnamed.entries.filter((entry) => entry.type == "message(error)").map((entry) => entry.text);
test.assertDeepEqual(errors, ['The menu settings name a step that does not exist: "addContnet".'], "shows one error naming the step");
test.assert(misnamed.entries.some((entry) => entry.type == "context" && entry.text.startsWith("cancel")), "and cancels the run");
test.assertDeepEqual([...stepped.unverified, ...misnamed.unverified], [], "the runs rely only on Drafts behavior verified in the app");

const entriesOf = (sim, type, start = "") => sim.entries.filter((entry) => entry.type.startsWith(type) && entry.text.startsWith(start));

test.section("going back to Select Other Content");
const editingRecords = {
  method: "GET",
  pattern: "/records\\?.*'Status',eq,'Editing'",
  body: { records: [{ id: 101, fields: { Title: "Sample Essay Title", Status: "Editing", docID: "SIM-ESSAY", docIDType: "DraftsID" } }], next: null },
  repeat: true,
};
const wentBack = cpSimulation({
  drafts: [olderEssay],
  actions: welcome,
  replies: { http: [editingRecords] },
  answers: {
    "Welcome to the Content Pipeline": { button: "selectDocByStatus", fields: { recent: [0] } },
    "Choose Status:": ["Editing", "Editing"],
    "Select Content": ["selectDocByStatus", { cancel: true }],
  },
});
wentBack.run("Welcome");
assertRecordedFlow(test, "cp/welcome-select-back", wentBack);
const shownAgain = (title) => entriesOf(wentBack, "prompt", title).map((entry) => entry.detail);
const [firstStatus, secondStatus] = shownAgain("Choose Status:");
const [firstContent, secondContent] = shownAgain("Select Content");
test.assertDeepEqual(secondStatus, firstStatus, "the status picker shows again as it did the first time");
test.assertDeepEqual(secondContent, firstContent, "and so does the content menu, with one picker");
test.assertDeepEqual(wentBack.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.section("cancelling a picker reached from a menu");
const essay = { uuid: "SIM-ESSAY", content: cpSimFixture("essay.md") };
/** @type {[string, string, Record<string, unknown>][]} */
const menuCancels = [
  ["Select Other Content", "Choose Status:", { "Welcome to the Content Pipeline": { button: "selectDocByStatus", fields: { recent: [0] } } }],
  [
    "Create New Draft",
    "Choose destination:",
    { "Welcome to the Content Pipeline": toAddContent, "Add Document to Pipeline": "createNewDoc" },
  ],
  [
    "Convert Draft",
    "Choose Status:",
    { "Welcome to the Content Pipeline": { button: "useCurrentDraft", fields: { recent: [0] } }, "Modify Current Draft": "convertDraft", "Add to Pipeline": "yes" },
  ],
];
for (const [path, picker, answers] of menuCancels) {
  const cancelled = cpSimulation({
    drafts: [olderEssay, essay],
    actions: welcome,
    replies: JSON.parse(cpSimFixture("replies/add-draft.json")),
    answers: { ...answers, [picker]: { cancel: true } },
  });
  cancelled.run("Welcome", "SIM-ESSAY");
  test.assertEqual(entriesOf(cancelled, "prompt", picker).length, 1, `${path}: "${picker}" can be cancelled`);
  test.assert(entriesOf(cancelled, "context", "cancel").length > 0, "which cancels the run");
  test.assertDeepEqual(entriesOf(cancelled, "message"), [], "with no message");
  test.assertDeepEqual(entriesOf(cancelled, "http", "POST"), [], "nothing is added to NocoDB");
  test.assertDeepEqual([...entriesOf(cancelled, "file", "write"), ...entriesOf(cancelled, "draft", "create"), ...entriesOf(cancelled, "callback")], [], "no record, draft or sheet is made");
  test.assertDeepEqual(entriesOf(cancelled, "draft", "update Sample Essay Title"), [], "the draft is not changed");
  test.assertDeepEqual(entriesOf(cancelled, "queue"), [], "and nothing is queued");
}

test.section("Convert Draft, declining to add the draft");
const declined = cpSimulation({
  drafts: [olderEssay, essay],
  actions: welcome,
  replies: JSON.parse(cpSimFixture("replies/add-draft.json")),
  answers: {
    "Welcome to the Content Pipeline": { button: "useCurrentDraft", fields: { recent: [0] } },
    "Modify Current Draft": "convertDraft",
    "Add to Pipeline": "no",
  },
});
declined.run("Welcome", "SIM-ESSAY");
test.assertDeepEqual(
  entriesOf(declined, "message").map((entry) => entry.text),
  ["Document will not be added to the Content Pipeline"],
  "says the draft will not be added, and nothing more",
);
test.assertDeepEqual([...entriesOf(declined, "callback"), ...entriesOf(declined, "file", "write"), ...entriesOf(declined, "http", "POST")], [], "and converts nothing");
test.assertEqual(declined.findDraft("SIM-ESSAY").isTrashed, false, "the draft stays where it is");

test.section("a recent record with no document ID");
const noIDRecord = { id: 78, fields: { Title: "Sheet Without ID", docIDType: "UlyssesID", Destination: "inbox", Status: "Editing" } };
const noIDRun = (answers) => {
  const sim = cpSimulation({
    drafts: [olderEssay],
    actions: welcome,
    files: { "/Library/Data/cp/recentRecords.json": { Content: [noIDRecord] } },
    answers,
  });
  sim.run("Welcome");
  return sim;
};
const opened = noIDRun({ "Welcome to the Content Pipeline": { button: "openDoc", fields: { recent: [0] } } });
test.assertDeepEqual(
  entriesOf(opened, "message").map((entry) => entry.text),
  ['"Sheet Without ID" has no document ID in NocoDB. Add it there, then try again.'],
  "Open shows one error naming the document",
);
test.assert(entriesOf(opened, "context", "cancel").length > 0, "then cancels the run");
test.assertDeepEqual([...entriesOf(opened, "callback"), ...entriesOf(opened, "url"), ...entriesOf(opened, "prompt").slice(1)], [], "before any Ulysses call or further prompt");
const addingContent = noIDRun({ "Welcome to the Content Pipeline": toAddContent, "Add Document to Pipeline": { cancel: true } });
test.assertDeepEqual(
  entriesOf(addingContent, "message"),
  [],
  "a step that does not use the picked record does not load it",
);

test.section("Update Selected Content on a draft in NocoDB that lost its destination tag");
const essayRecent = { id: 101, fields: { Title: "Sample Essay Title", docID: "SIM-ESSAY", docIDType: "DraftsID", Destination: "storytelling", Status: "Drafting", Updated: "2026-10-10T12:00:00.000Z" } };
function updateSelectedUntagged(answers, nocoDestination = "Storytelling") {
  const replies = JSON.parse(cpSimFixture("replies/update-status.json"));
  const fields = replies.http[0].body.records[0].fields;
  if (nocoDestination == "") delete fields.Destination;
  else fields.Destination = nocoDestination;
  const sim = cpSimulation({
    drafts: [olderEssay, { ...essay, tags: ["Pipeline::Drafting"], isArchived: true }],
    actions: welcome,
    files: { "/Library/Data/cp/recentRecords.json": { Content: [essayRecent] } },
    replies,
    answers: {
      "Welcome to the Content Pipeline": { button: "modifyActiveDoc", fields: { recent: [0] } },
      "Choose Action": "updateStatusOfDoc",
      "Choose New Status": "Editing",
      ...answers,
    },
  });
  sim.run("Welcome");
  return sim;
}
const sentFields = (sim) => entriesOf(sim, "http", "PATCH").map((entry) => [entry.detail.body.fields.Destination, entry.detail.body.fields.Status]);
const savedRecent = (sim) => JSON.parse(sim.readFile("/Library/Data/cp/recentRecords.json")).Content.map((record) => [record.id, record.fields.Destination, record.fields.Status]);
const untouched = (sim) => [...entriesOf(sim, "http", "PATCH"), ...entriesOf(sim, "file", "write"), ...entriesOf(sim, "draft", "update Sample Essay Title")];

const selectedConfirmed = updateSelectedUntagged({ "Choose destination:": "ok" });
assertRecordedFlow(test, "cp/welcome-update-missing-destination", selectedConfirmed);
test.assertDeepEqual(
  entriesOf(selectedConfirmed, "prompt").map((entry) => entry.text).slice(-2),
  ["Choose New Status", "Choose destination:"],
  "asks for the status, then for the destination",
);
test.assertDeepEqual(sentFields(selectedConfirmed), [["Storytelling", "Editing"]], "Ok keeps NocoDB's destination with the new status");
test.assertDeepEqual(selectedConfirmed.findDraft("SIM-ESSAY").tags, ["storytelling", "Pipeline::Editing"], "and puts the destination tag back on the draft");
test.assertDeepEqual(savedRecent(selectedConfirmed), [[101, "storytelling", "Editing"]], "the recent record keeps its destination");

const selectedRepicked = updateSelectedUntagged({ "Choose destination:": { button: "ok", fields: { destination: [1] } } });
test.assertDeepEqual(sentFields(selectedRepicked), [["NR.com", "Editing"]], "picking another destination sends that one to NocoDB");
test.assertDeepEqual(selectedRepicked.findDraft("SIM-ESSAY").tags, ["nr.com", "Pipeline::Editing"], "and tags the draft with it");
test.assertDeepEqual(savedRecent(selectedRepicked), [[101, "nr.com", "Editing"]], "and the recent record");

const selectedDeclined = updateSelectedUntagged({ "Choose destination:": { cancel: true } });
test.assert(entriesOf(selectedDeclined, "context", "cancel").length > 0, "cancelling the destination prompt cancels the run");
test.assertDeepEqual([...entriesOf(selectedDeclined, "message"), ...untouched(selectedDeclined)], [], "with no message and nothing changed in the draft, NocoDB or the recent records");
test.assertDeepEqual(selectedDeclined.findDraft("SIM-ESSAY").tags, ["Pipeline::Drafting"], "so the draft keeps its tags");

const statusDeclined = updateSelectedUntagged({ "Choose New Status": { cancel: true } });
test.assertDeepEqual(entriesOf(statusDeclined, "prompt", "Choose destination:"), [], "cancelling the status picker asks nothing more");
test.assertDeepEqual(untouched(statusDeclined), [], "and changes nothing");
test.assertDeepEqual(statusDeclined.findDraft("SIM-ESSAY").tags, ["Pipeline::Drafting"], "so the draft keeps its tags");

const noDestinationAnywhere = updateSelectedUntagged({}, "");
test.assertDeepEqual(
  entriesOf(noDestinationAnywhere, "message").map((entry) => entry.text),
  ['"Sample Essay Title" has no destination in NocoDB. Add it there, then try again.'],
  "a record with no destination either shows one error naming the document",
);
test.assertDeepEqual(entriesOf(noDestinationAnywhere, "prompt").map((entry) => entry.text), ["Welcome to the Content Pipeline", "Choose Action"], "before asking for a status or a destination");
test.assertDeepEqual(untouched(noDestinationAnywhere), [], "and changes nothing");
test.assertDeepEqual(noDestinationAnywhere.findDraft("SIM-ESSAY").tags, ["Pipeline::Drafting"], "the draft keeps its tags");
test.assertDeepEqual(
  [selectedConfirmed, selectedRepicked, selectedDeclined, statusDeclined, noDestinationAnywhere].flatMap((sim) => sim.unverified),
  [],
  "the runs rely only on Drafts behavior verified in the app",
);


test.summary();
