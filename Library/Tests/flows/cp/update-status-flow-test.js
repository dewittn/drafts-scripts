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

test.section("a NocoDB record with no destination");

const replies = JSON.parse(cpSimFixture("replies/update-status.json"));
delete replies.http[0].body.records[0].fields.Destination;
const incomplete = cpSimulation({
  drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md"), tags: ["inbox", "Pipeline::Drafting"], isArchived: true }],
  replies,
  answers: { "Choose New Status": "Editing" },
});
incomplete.run("Update Status of Current Draft", "SIM-ESSAY");
test.assertDeepEqual(
  incomplete.entries.filter((entry) => entry.type == "message(error)").map((entry) => entry.text),
  ['"Sample Essay Title" has no destination in NocoDB. Add it there, then try again.'],
  "shows one error naming the document and what is missing",
);
test.assert(incomplete.entries.some((entry) => entry.type == "context" && entry.text.startsWith("cancel")), "then cancels the run");
test.assertEqual(incomplete.entries.filter((entry) => entry.type == "prompt").length, 0, "before asking for a new status");
test.assertEqual(incomplete.entries.some((entry) => entry.type == "http" && entry.text.startsWith("PATCH ")), false, "and nothing is saved");

test.summary();
