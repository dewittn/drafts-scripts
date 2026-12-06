require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/cp-sim.js");

const test = new TestAssertions("Update Status of Current Draft in the simulator");

const sim = cpSimulation({
  drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md"), tags: ["inbox", "Pipeline::Drafting"], isArchived: true }],
  replies: JSON.parse(cpSimFixture("replies/update-status.json")),
  answers: { "Choose New Status": "Editing" },
});
sim.run("Update Status of Current Draft", "SIM-ESSAY");

assertRecordedFlow(test, "cp/update-status", sim);

test.section("what was sent and saved");

const sent = sim.entries.find((entry) => entry.type == "http" && entry.text.startsWith("PATCH "));
test.assertDeepEqual(
  [sent?.detail.body.id, sent?.detail.body.fields.Status],
  [101, "Editing"],
  "NocoDB's existing record gets the new status",
);
test.assertDeepEqual(sim.findDraft("SIM-ESSAY").tags, ["inbox", "Pipeline::Editing"], "the draft's status tag is replaced by the new one");

const recent = JSON.parse(sim.readFile("/Library/Data/cp/recentRecords.json")).Content;
test.assertDeepEqual(
  recent.map((record) => [record.id, record.fields.docID, record.fields.Status]),
  [
    [101, "SIM-ESSAY", "Editing"],
    [77, "SIM-OLDER", "Editing"],
  ],
  "the draft moves to the top of the recent records with its new status",
);
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

const entriesOf = (run, type, start = "") => run.entries.filter((entry) => entry.type.startsWith(type) && entry.text.startsWith(start));
const sentFields = (run) => entriesOf(run, "http", "PATCH").map((entry) => [entry.detail.body.fields.Destination, entry.detail.body.fields.Status]);
const savedRecent = (run) =>
  JSON.parse(run.readFile("/Library/Data/cp/recentRecords.json")).Content.map((record) => [record.id, record.fields.docID, record.fields.Destination, record.fields.Status]);
const untouched = (run) => [...entriesOf(run, "http", "PATCH"), ...entriesOf(run, "file", "write"), ...entriesOf(run, "draft", "update Sample Essay Title")];

function updateUntagged(answers, nocoDestination = "Storytelling") {
  const replies = JSON.parse(cpSimFixture("replies/update-status.json"));
  const fields = replies.http[0].body.records[0].fields;
  if (nocoDestination == "") delete fields.Destination;
  else fields.Destination = nocoDestination;
  const run = cpSimulation({
    drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md"), tags: ["Pipeline::Drafting"], isArchived: true }],
    replies,
    answers: { "Choose New Status": "Editing", ...answers },
  });
  run.run("Update Status of Current Draft", "SIM-ESSAY");
  return run;
}

test.section("a draft in NocoDB that lost its destination tag");

const missingDestination = JSON.parse(cpSimFixture("settings.json")).updateStatusOfDoc.missingDestination;

const confirmed = updateUntagged({ "Choose destination:": "ok" });
assertRecordedFlow(test, "cp/update-status-missing-destination", confirmed);
test.assertDeepEqual(
  entriesOf(confirmed, "prompt").map((entry) => [entry.text, entry.detail.message]),
  [
    ["Choose New Status", "The current status of Sample Essay Title is 'Drafting.'"],
    ["Choose destination:", missingDestination],
  ],
  "asks for the status first, then for the destination, saying it is missing from the draft",
);
test.assertDeepEqual(sentFields(confirmed), [["Storytelling", "Editing"]], "the picker starts on NocoDB's destination, so Ok keeps it in NocoDB with the new status");
test.assertDeepEqual(confirmed.findDraft("SIM-ESSAY").tags, ["storytelling", "Pipeline::Editing"], "the destination tag goes back on the draft beside the new status");
test.assertDeepEqual(
  savedRecent(confirmed),
  [
    [101, "SIM-ESSAY", "storytelling", "Editing"],
    [77, "SIM-OLDER", "inbox", "Editing"],
  ],
  "and the recent records get the destination, not a blank",
);
test.assertDeepEqual(entriesOf(confirmed, "message").map((entry) => entry.text), ["Success! Status has been updated to: Editing"], "with no error on the way");

const repicked = updateUntagged({ "Choose destination:": { button: "ok", fields: { destination: [1] } } });
test.assertDeepEqual(sentFields(repicked), [["NR.com", "Editing"]], "picking another destination sends that one to NocoDB");
test.assertDeepEqual(repicked.findDraft("SIM-ESSAY").tags, ["nr.com", "Pipeline::Editing"], "and tags the draft with it");
test.assertDeepEqual(savedRecent(repicked)[0], [101, "SIM-ESSAY", "nr.com", "Editing"], "and saves it in the recent records");

const declinedDestination = updateUntagged({ "Choose destination:": { cancel: true } });
test.assert(entriesOf(declinedDestination, "context", "cancel").length > 0, "cancelling the destination prompt cancels the run");
test.assertDeepEqual(entriesOf(declinedDestination, "message"), [], "with no message");
test.assertDeepEqual(untouched(declinedDestination), [], "and changes nothing in the draft, NocoDB or the recent records");
test.assertDeepEqual(declinedDestination.findDraft("SIM-ESSAY").tags, ["Pipeline::Drafting"], "so the draft keeps its old status and still has no destination");

const declinedStatus = updateUntagged({ "Choose New Status": { cancel: true } });
test.assertDeepEqual(entriesOf(declinedStatus, "prompt", "Choose destination:"), [], "cancelling the status picker asks nothing more");
test.assert(entriesOf(declinedStatus, "context", "cancel").length > 0, "and cancels the run");
test.assertDeepEqual(untouched(declinedStatus), [], "changing nothing in the draft, NocoDB or the recent records");
test.assertDeepEqual(declinedStatus.findDraft("SIM-ESSAY").tags, ["Pipeline::Drafting"], "so the draft keeps its tags");

test.section("a NocoDB record with no destination");

const incomplete = updateUntagged({}, "");
test.assertDeepEqual(
  entriesOf(incomplete, "message").map((entry) => entry.text),
  ['"Sample Essay Title" has no destination in NocoDB. Add it there, then try again.'],
  "shows one error naming the document and what is missing",
);
test.assert(entriesOf(incomplete, "context", "cancel").length > 0, "then cancels the run");
test.assertDeepEqual(entriesOf(incomplete, "prompt"), [], "before asking for a status or a destination");
test.assertDeepEqual(untouched(incomplete), [], "and nothing is saved");
test.assertDeepEqual(incomplete.findDraft("SIM-ESSAY").tags, ["Pipeline::Drafting"], "the draft keeps its tags");

test.assertDeepEqual(
  [confirmed, repicked, declinedDestination, declinedStatus, incomplete].flatMap((run) => run.unverified),
  [],
  "the runs rely only on Drafts behavior verified in the app",
);

test.summary();
