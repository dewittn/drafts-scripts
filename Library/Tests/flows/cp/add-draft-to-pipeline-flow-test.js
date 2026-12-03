require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/cp-sim.js");

const test = new TestAssertions("Add Draft to Pipeline in the simulator");

const sim = cpSimulation({
  drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md") }],
  replies: JSON.parse(cpSimFixture("replies/add-draft.json")),
  answers: {
    "Add to Pipeline": "yes",
    "Chose Status:": "Drafting",
    "Chose destination:": { button: "ok", fields: { destination: [0] } },
  },
});
sim.run("Add Draft to Pipeline", "SIM-ESSAY");

assertRecordedFlow(test, "cp/add-draft-to-pipeline", sim);

test.section("what was sent and saved");

const sent = sim.entries.find((entry) => entry.type == "http" && entry.text.startsWith("POST "));
test.assertDeepEqual(
  sent?.detail.body.fields,
  {
    docID: "SIM-ESSAY",
    docIDType: "DraftsID",
    Destination: "Inbox",
    Title: "Sample Essay Title",
    Slug: "sample-essay-title",
    Status: "Drafting",
  },
  "NocoDB gets a new record with the draft's title, slug, status and destination",
);

const essay = sim.findDraft("SIM-ESSAY");
test.assertDeepEqual(essay.tags, ["inbox", "Pipeline::Drafting"], "the draft is tagged with its destination and status");
test.assert(essay.isArchived, "and archived");

const recent = JSON.parse(sim.readFile("/Library/Data/cp/recentRecords.json")).Content;
test.assertDeepEqual(
  recent.map((record) => [record.id, record.fields.docID, record.fields.Status]),
  [
    [101, "SIM-ESSAY", "Drafting"],
    [77, "SIM-OLDER", "Editing"],
  ],
  "the new record goes to the top of the recent records, with the id NocoDB returned",
);
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.summary();
