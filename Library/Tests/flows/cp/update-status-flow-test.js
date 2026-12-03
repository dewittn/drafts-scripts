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
test.assert(sim.findDraft("SIM-ESSAY").tags.includes("Pipeline::Editing"), "the draft gets the new status tag");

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

test.summary();
