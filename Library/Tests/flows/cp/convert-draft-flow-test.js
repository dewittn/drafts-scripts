require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/cp-sim.js");

const test = new TestAssertions("Convert Draft from the Content Pipeline welcome menu in the simulator");

const sim = cpSimulation({
  drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md"), tags: ["inbox", "Pipeline::Writing"], isArchived: true }],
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
  "the sheet goes to the top of the recent records, under the draft's NocoDB record",
);
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.summary();
