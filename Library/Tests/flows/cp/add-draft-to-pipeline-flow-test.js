require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/cp-sim.js");

const test = new TestAssertions("Add Draft to Pipeline in the simulator");

const sim = cpSimulation({
  drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md") }],
  replies: JSON.parse(cpSimFixture("replies/add-draft.json")),
  answers: {
    "Add to Pipeline": "yes",
    "Choose Status:": "Drafting",
    "Choose destination:": { button: "ok", fields: { destination: [0] } },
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

test.section("an Author Update, whose title keeps its prefix");

const authorUpdate = cpSimulation({
  drafts: [{ uuid: "SIM-UPDATE", content: "# Author Update: December 2026\n\nWhat happened this month." }],
  replies: JSON.parse(cpSimFixture("replies/add-draft.json")),
  answers: {
    "Add to Pipeline": "yes",
    "Choose Status:": "Drafting",
    "Choose destination:": { button: "ok", fields: { destination: [3] } },
  },
});
authorUpdate.run("Add Draft to Pipeline", "SIM-UPDATE");

assertRecordedFlow(test, "cp/add-author-update-to-pipeline", authorUpdate);

const sentUpdate = authorUpdate.entries.find((entry) => entry.type == "http" && entry.text.startsWith("POST "));
test.assertDeepEqual(
  [sentUpdate?.detail.body.fields.Title, sentUpdate?.detail.body.fields.Slug],
  ["Author Update: December 2026", "december-2026"],
  "NocoDB gets the title with its prefix and a slug without it",
);
const recentUpdate = JSON.parse(authorUpdate.readFile("/Library/Data/cp/recentRecords.json")).Content[0];
test.assertEqual(recentUpdate.fields.Title, "Author Update: December 2026", "and the recent records show the title with its prefix");
test.assertDeepEqual(authorUpdate.unverified, [], "the run relies only on Drafts behavior verified in the app");

const entriesOf = (sim, type, start = "") => sim.entries.filter((entry) => entry.type.startsWith(type) && entry.text.startsWith(start));

test.section("cancelling a picker");

function cancelledRun(action, answers) {
  const cancelled = cpSimulation({
    drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md") }],
    replies: JSON.parse(cpSimFixture("replies/add-draft.json")),
    answers: { "Add to Pipeline": "yes", ...answers },
  });
  cancelled.run(action, "SIM-ESSAY");
  return cancelled;
}

/** @type {[string, string, Record<string, unknown>][]} */
const cancels = [
  ["Add Draft to Pipeline", "Choose Status:", {}],
  ["Add Draft to Pipeline", "Choose destination:", { "Choose Status:": "Drafting" }],
  ["Update Status of Current Draft", "Choose Status:", {}],
  ["Update Status of Current Draft", "Choose destination:", { "Choose Status:": "Drafting" }],
];
for (const [action, picker, answers] of cancels) {
  const cancelled = cancelledRun(action, { ...answers, [picker]: { cancel: true } });
  test.assertEqual(entriesOf(cancelled, "prompt", picker).length, 1, `${action}: "${picker}" can be cancelled`);
  test.assertEqual(entriesOf(cancelled, "context", "cancel").length > 0, true, "which cancels the run");
  test.assertDeepEqual(entriesOf(cancelled, "message(error)"), [], "with no error message");
  test.assertDeepEqual(entriesOf(cancelled, "http", "POST"), [], "nothing is added to NocoDB");
  test.assertDeepEqual(entriesOf(cancelled, "file", "write"), [], "or to the recent records");
  test.assertDeepEqual(entriesOf(cancelled, "draft", "update Sample Essay Title"), [], "the draft is not changed");
  test.assertDeepEqual(cancelled.findDraft("SIM-ESSAY").tags, [], "and keeps no status or destination tag");
  test.assertDeepEqual(entriesOf(cancelled, "queue"), [], "and nothing is queued");
}

test.section("a draft in NocoDB that lost its pipeline and destination tags");

const missingDestination = JSON.parse(cpSimFixture("settings.json")).addDocToPipeline.missingDestination;
function addUntagged(answers) {
  const replies = JSON.parse(cpSimFixture("replies/update-status.json"));
  replies.http[0].body.records[0].fields.Destination = "Storytelling";
  const run = cpSimulation({
    drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md") }],
    replies,
    answers,
  });
  run.run("Add Draft to Pipeline", "SIM-ESSAY");
  return run;
}
const sentDestination = (run) => entriesOf(run, "http", "PATCH").map((entry) => [entry.detail.body.fields.Destination, entry.detail.body.fields.Status]);

const restored = addUntagged({ "Choose destination:": "ok" });
assertRecordedFlow(test, "cp/add-draft-missing-destination", restored);
test.assertDeepEqual(
  entriesOf(restored, "prompt").map((entry) => [entry.text, entry.detail.message]),
  [["Choose destination:", missingDestination]],
  "asks only for the destination, saying it is missing from the draft",
);
test.assertDeepEqual(restored.findDraft("SIM-ESSAY").tags, ["storytelling", "Pipeline::Drafting"], "Ok puts NocoDB's destination and status back on the draft");
test.assertEqual(restored.findDraft("SIM-ESSAY").isArchived, true, "and archives it");
test.assertDeepEqual([...entriesOf(restored, "http", "P"), ...entriesOf(restored, "file", "write")], [], "with nothing sent to NocoDB or saved to the recent records");

const moved = addUntagged({ "Choose destination:": { button: "ok", fields: { destination: [1] } } });
test.assertDeepEqual(moved.findDraft("SIM-ESSAY").tags, ["nr.com", "Pipeline::Drafting"], "picking another destination tags the draft with it");
test.assertDeepEqual(sentDestination(moved), [["NR.com", "Drafting"]], "and sends it to NocoDB with the status NocoDB had");
test.assertDeepEqual(entriesOf(moved, "message(error)"), [], "with no error");

const declined = addUntagged({ "Choose destination:": { cancel: true } });
test.assert(entriesOf(declined, "context", "cancel").length > 0, "cancelling the destination prompt cancels the run");
test.assertDeepEqual(
  [...entriesOf(declined, "message"), ...entriesOf(declined, "http", "P"), ...entriesOf(declined, "file", "write"), ...entriesOf(declined, "draft", "update Sample Essay Title")],
  [],
  "with no message and nothing changed in the draft, NocoDB or the recent records",
);
test.assertDeepEqual(declined.findDraft("SIM-ESSAY").tags, [], "so the draft keeps no tags");
test.assertEqual(declined.findDraft("SIM-ESSAY").isArchived, false, "and stays in the inbox");

test.assertDeepEqual([restored, moved, declined].flatMap((run) => run.unverified), [], "the runs rely only on Drafts behavior verified in the app");

test.summary();
