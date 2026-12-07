require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/cp-sim.js");

const test = new TestAssertions("Beyond The Book in the simulator");

const sim = cpSimulation({
  answers: {
    "Beyond The Book": { button: "go", fields: { workingTitle: "The Chapter That Got Away" } },
    "Add to Pipeline": "yes",
    "Choose Status:": "Drafting",
  },
  replies: JSON.parse(cpSimFixture("replies/add-draft.json")),
});
sim.run("Beyond The Book");

assertRecordedFlow(test, "cp/beyond-the-book", sim);

const entriesOf = (type, start = "") => sim.entries.filter((entry) => entry.type.startsWith(type) && entry.text.startsWith(start));

test.section("the draft made");

const [queued] = entriesOf("queue");
const chapter = sim.findDraft(queued?.detail.target.uuid);
test.assertLines(
  chapter?.content.split("\n"),
  ["# Beyond The Book: The Chapter That Got Away", "", "++/beyond the book - intro++", "", ""],
  "the template is filled with the working title",
);
test.assertDeepEqual(chapter?.tags.slice(0, 2), ["beyond the book", "drafting"], "tagged from the template's settings");
test.assertEqual(sim.editor.uuid, chapter?.uuid, "it is open in the editor");
test.assertEqual(queued?.text, "Add Draft to Pipeline", "and Add Draft to Pipeline is queued on it");

test.section("added to the pipeline");

const sent = entriesOf("http", "POST")[0]?.detail.body.fields;
test.assertDeepEqual(
  [sent?.docID, sent?.Title, sent?.Destination, sent?.Status],
  [chapter?.uuid, "The Chapter That Got Away", "Beyond The Book", "Drafting"],
  "NocoDB gets the working title as the title, for Beyond The Book, without asking for the destination",
);
test.assertEqual(JSON.parse(sim.readFile("/Library/Data/cp/recentRecords.json")).Content[0].fields.docID, chapter?.uuid, "and it tops the recent records");
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.summary();
