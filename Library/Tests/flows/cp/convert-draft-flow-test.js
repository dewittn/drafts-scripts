require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/cp-sim.js");

const test = new TestAssertions("Convert Draft from the Content Pipeline welcome menu in the simulator");

const seededRecent = JSON.parse(cpSimFixture("recent-records.json"));
seededRecent.Content.unshift({
  id: 101,
  fields: { Title: "Sample Essay Title", docID: "SIM-ESSAY", docIDType: "DraftsID", Destination: "inbox", Status: "Writing", Updated: "2026-10-10T12:00:00.000Z" },
});

const sim = cpSimulation({
  drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md"), tags: ["inbox", "Pipeline::Writing"], isArchived: true }],
  files: { "/Library/Data/cp/recentRecords.json": seededRecent },
  actions: { Welcome: { file: "cp/welcome.js" } },
  replies: JSON.parse(cpSimFixture("replies/convert-draft.json")),
  answers: {
    "Welcome to the Content Pipeline": { button: "useCurrentDraft", fields: { recent: [0] } },
    "Modify Current Draft": "convertDraft",
  },
});
sim.run("Welcome", "SIM-ESSAY");

assertRecordedFlow(test, "cp/convert-draft", sim);

test.section("what was sent to Ulysses and NocoDB");

const callbacks = (action) =>
  sim.entries.filter((entry) => entry.type == "callback" && entry.text == `ulysses://x-callback-url/${action}`).map((entry) => entry.detail.parameters);

test.assertDeepEqual(
  callbacks("attach-keywords").map(({ id, keywords }) => [id, keywords.split(", ")]),
  [["SIM-SHEET", ["Pipeline", "inbox", "Writing"]]],
  "the new sheet is tagged with the pipeline tag, the draft's destination and its status",
);
test.assertDeepEqual(
  callbacks("attach-note").map(({ text }) => text.split("\n").length),
  [1, 2],
  "it gets the excerpt note, then one note with a Drafts link for each pipeline action",
);

const sent = sim.entries.find((entry) => entry.type == "http" && entry.text.startsWith("PATCH "));
test.assertDeepEqual(
  [sent?.detail.body.id, sent?.detail.body.fields.docID, sent?.detail.body.fields.docIDType],
  [101, "SIM-SHEET", "UlyssesID"],
  "the draft's NocoDB record now points at the sheet",
);

test.section("what happens to the draft");

test.assertEqual(sim.findDraft("SIM-ESSAY").isTrashed, true, "the converted draft goes to the trash");

const recent = JSON.parse(sim.readFile("/Library/Data/cp/recentRecords.json")).Content;
test.assertDeepEqual(
  recent.map((record) => [record.id, record.fields.docID, record.fields.docIDType, record.fields.Destination]),
  [
    [101, "SIM-SHEET", "UlyssesID", "inbox"],
    [77, "SIM-OLDER", "DraftsID", "inbox"],
  ],
  "the sheet's entry replaces the draft's, under the same NocoDB record",
);
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.section("a draft in NocoDB that lost its destination tag");

const entriesOf = (run, type, start = "") => run.entries.filter((entry) => entry.type.startsWith(type) && entry.text.startsWith(start));

function convertUntagged(destinationAnswer) {
  const replies = JSON.parse(cpSimFixture("replies/convert-draft.json"));
  replies.http[0].body.records[0].fields.Destination = "Storytelling";
  const run = cpSimulation({
    drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md"), tags: ["Pipeline::Writing"], isArchived: true }],
    actions: { Welcome: { file: "cp/welcome.js" } },
    replies,
    answers: {
      "Welcome to the Content Pipeline": { button: "useCurrentDraft", fields: { recent: [0] } },
      "Modify Current Draft": "convertDraft",
      "Choose destination:": destinationAnswer,
    },
  });
  run.run("Welcome", "SIM-ESSAY");
  return run;
}
const missingDestination = JSON.parse(cpSimFixture("settings.json")).convertDraft.missingDestination;
const sentDestination = (run) => entriesOf(run, "http", "PATCH").map((entry) => entry.detail.body.fields.Destination);
const newSheetGroup = (run) => entriesOf(run, "callback", "ulysses://x-callback-url/new-sheet").map((entry) => entry.detail.parameters.group);

const confirmed = convertUntagged("ok");
assertRecordedFlow(test, "cp/convert-draft-missing-destination", confirmed);
test.assertDeepEqual(
  entriesOf(confirmed, "prompt", "Choose destination:").map((entry) => entry.detail.message),
  [missingDestination],
  "asks for the destination, saying it is missing from the draft",
);
test.assertDeepEqual(newSheetGroup(confirmed), ["f61KZwMNx4207TcoS8U8cg"], "the picker starts on NocoDB's destination, so Ok converts the draft there");
test.assertDeepEqual(sentDestination(confirmed), ["Storytelling"], "and NocoDB keeps that destination");
test.assertDeepEqual(confirmed.findDraft("SIM-ESSAY").tags, ["Pipeline::Writing", "storytelling"], "the destination tag goes back on the draft");
test.assertEqual(confirmed.findDraft("SIM-ESSAY").isTrashed, true, "before the converted draft goes to the trash");

const repicked = convertUntagged({ button: "ok", fields: { destination: [1] } });
test.assertDeepEqual(newSheetGroup(repicked), ["_irtj5J8siY8DXj0E4ckmA"], "picking another destination converts the draft there");
test.assertDeepEqual(sentDestination(repicked), ["NR.com"], "and NocoDB gets the new destination");

const declinedDestination = convertUntagged({ cancel: true });
test.assert(entriesOf(declinedDestination, "context", "cancel").length > 0, "cancelling the picker cancels the run");
test.assertDeepEqual(entriesOf(declinedDestination, "message"), [], "with no message");
test.assertDeepEqual(
  [...entriesOf(declinedDestination, "callback"), ...entriesOf(declinedDestination, "http", "PATCH"), ...entriesOf(declinedDestination, "file", "write")],
  [],
  "and makes no sheet, changes nothing in NocoDB and leaves the recent records alone",
);
test.assertDeepEqual(entriesOf(declinedDestination, "draft", "update Sample Essay Title"), [], "the draft is not changed");
test.assertDeepEqual(declinedDestination.findDraft("SIM-ESSAY").tags, ["Pipeline::Writing"], "and keeps its tags");
test.section("a draft in NocoDB that lost its status tag");

function convertWithTags(tags, { withoutStatus = false } = {}) {
  const replies = JSON.parse(cpSimFixture("replies/convert-draft.json"));
  if (withoutStatus) delete replies.http[0].body.records[0].fields.Status;
  const run = cpSimulation({
    drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md"), tags, isArchived: true }],
    actions: { Welcome: { file: "cp/welcome.js" } },
    replies,
    answers: {
      "Welcome to the Content Pipeline": { button: "useCurrentDraft", fields: { recent: [0] } },
      "Modify Current Draft": "convertDraft",
      "Choose destination:": "ok",
    },
  });
  run.run("Welcome", "SIM-ESSAY");
  return run;
}
const sheetKeywords = (run) => entriesOf(run, "callback", "ulysses://x-callback-url/attach-keywords").map((entry) => entry.detail.parameters.keywords);
const sentStatus = (run) => entriesOf(run, "http", "PATCH").map((entry) => entry.detail.body.fields.Status);

const noStatusTag = convertWithTags(["inbox"]);
assertRecordedFlow(test, "cp/convert-draft-missing-status", noStatusTag);
test.assertDeepEqual(entriesOf(noStatusTag, "prompt", "Choose destination:"), [], "the status comes back from NocoDB without a prompt");
test.assertDeepEqual(sheetKeywords(noStatusTag), ["Pipeline, inbox, Writing"], "so the sheet gets NocoDB's status keyword");
test.assertDeepEqual(sentStatus(noStatusTag), ["Writing"], "and NocoDB keeps its status");

const noTags = convertWithTags([]);
test.assertDeepEqual(entriesOf(noTags, "prompt", "Choose destination:").length, 1, "with neither tag, the destination is asked for");
test.assertDeepEqual(sheetKeywords(noTags), ["Pipeline, inbox, Writing"], "and the status still comes back from NocoDB");
test.assertDeepEqual(sentStatus(noTags), ["Writing"], "so NocoDB never gets an empty status");

const noStatusAnywhere = convertWithTags(["inbox"], { withoutStatus: true });
test.assertDeepEqual(
  entriesOf(noStatusAnywhere, "message").map((entry) => entry.text),
  ['"Sample Essay Title" has no status in NocoDB. Add it there, then try again.'],
  "a record with no status either shows one error naming the document",
);
test.assert(entriesOf(noStatusAnywhere, "context", "cancel").length > 0, "and cancels the run");
test.assertDeepEqual(
  [...entriesOf(noStatusAnywhere, "prompt").slice(2), ...entriesOf(noStatusAnywhere, "callback"), ...entriesOf(noStatusAnywhere, "http", "P"), ...entriesOf(noStatusAnywhere, "file", "write")],
  [],
  "before any further prompt, sheet, NocoDB change or recent record",
);
test.assertDeepEqual(noStatusAnywhere.findDraft("SIM-ESSAY").tags, ["inbox"], "and the draft keeps its tags");

test.section("a draft not yet in NocoDB");

const notInNocoDB = JSON.parse(cpSimFixture("replies/convert-draft.json"));
notInNocoDB.http[0].body.records = [];
notInNocoDB.http.splice(1, 0, JSON.parse(cpSimFixture("replies/add-draft.json")).http[1]);
const added = cpSimulation({
  drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md"), tags: ["inbox", "Pipeline::Writing"], isArchived: true }],
  actions: { Welcome: { file: "cp/welcome.js" } },
  replies: notInNocoDB,
  answers: {
    "Welcome to the Content Pipeline": { button: "useCurrentDraft", fields: { recent: [0] } },
    "Modify Current Draft": "convertDraft",
    "Add to Pipeline": "yes",
  },
});
added.run("Welcome", "SIM-ESSAY");
test.assertEqual(entriesOf(added, "http", "POST").length, 1, "it is added to NocoDB first");
test.assertDeepEqual(
  entriesOf(added, "http", "PATCH").map((entry) => [entry.detail.body.id, entry.detail.body.fields.docID]),
  [[101, "SIM-SHEET"]],
  "then the record NocoDB just made is pointed at the sheet",
);
test.assertDeepEqual(entriesOf(added, "message(error)"), [], "with no error on the way");
test.assertEqual(entriesOf(added, "message").at(-1)?.text, "Draft has been converted to a sheet.", "and the draft is converted");

test.section("Ulysses does not make the sheet");

const refusedReplies = JSON.parse(cpSimFixture("replies/convert-draft.json"));
refusedReplies.callbacks[0] = { url: "ulysses://x-callback-url/new-sheet", status: "error", response: { errorCode: "5", errorMessage: "Group not found" } };
const refused = cpSimulation({
  drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md"), tags: ["inbox", "Pipeline::Writing"], isArchived: true }],
  actions: { Welcome: { file: "cp/welcome.js" } },
  replies: refusedReplies,
  answers: {
    "Welcome to the Content Pipeline": { button: "useCurrentDraft", fields: { recent: [0] } },
    "Modify Current Draft": "convertDraft",
  },
});
refused.run("Welcome", "SIM-ESSAY");
test.assertDeepEqual(
  entriesOf(refused, "message(error)").map((entry) => entry.text),
  ["Ulysses Error 5 - Group not found"],
  "shows only Ulysses's error, not a second one of its own",
);
test.assertDeepEqual(entriesOf(refused, "http", "PATCH"), [], "changes nothing in NocoDB");
test.assertEqual(refused.findDraft("SIM-ESSAY").isTrashed, false, "and keeps the draft");

test.assertDeepEqual(
  [confirmed, repicked, declinedDestination, noStatusTag, noTags, noStatusAnywhere, added, refused].flatMap((run) => run.unverified),
  [],
  "the runs rely only on Drafts behavior verified in the app",
);

test.summary();
