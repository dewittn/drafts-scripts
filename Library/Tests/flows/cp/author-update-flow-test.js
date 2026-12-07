require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/cp-sim.js");

const test = new TestAssertions("Author Update in the simulator");

const toPipeline = { "Add to Pipeline": "yes", "Choose Status:": "Drafting" };

function authorUpdate(answers, extras = {}) {
  const sim = cpSimulation({ answers, replies: JSON.parse(cpSimFixture("replies/add-draft.json")), ...extras });
  sim.run("Author Update");
  return sim;
}

const entriesOf = (sim, type, start = "") => sim.entries.filter((entry) => entry.type.startsWith(type) && entry.text.startsWith(start));
const monthButtons = (sim) => entriesOf(sim, "prompt", "Author Update")[0]?.detail.buttons.map((button) => button.title);

const sim = authorUpdate({ "Author Update": "November 2026", ...toPipeline });

assertRecordedFlow(test, "cp/author-update", sim);

test.section("the update made");

test.assertDeepEqual(monthButtons(sim), ["October 2026", "November 2026"], "the months offered are this month and next, named the way Date.js formats \"%B Y\"");
const [queued] = entriesOf(sim, "queue");
const update = sim.findDraft(queued?.detail.target.uuid);
test.assertEqual(update?.content.split("\n")[0], "# Author Update: November 2026", "the new draft is titled with the picked month");
test.assertEqual(update?.content.includes("[["), false, "with no template tag left unfilled");
test.assertDeepEqual(update?.tags.slice(0, 2), ["author update", "drafting"], "tagged from the template's settings");
test.assertEqual(sim.editor.uuid, update?.uuid, "it is open in the editor");
test.assertEqual(queued?.text, "Add Draft to Pipeline", "and Add Draft to Pipeline is queued on it");

test.section("added to the pipeline");

const sent = entriesOf(sim, "http", "POST")[0]?.detail.body.fields;
test.assertDeepEqual(
  [sent?.docID, sent?.Title, sent?.Destination, sent?.Status],
  [update?.uuid, "Author Update: November 2026", "Author Update", "Drafting"],
  "NocoDB gets the new draft as an Author Update, without asking for the destination",
);
test.assertEqual(JSON.parse(sim.readFile("/Library/Data/cp/recentRecords.json")).Content[0].fields.docID, update?.uuid, "and it tops the recent records");
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.section("at the end of the year");

const december = authorUpdate({ "Author Update": { cancel: true } }, { now: new Date(2026, 11, 31, 9, 0) });
test.assertDeepEqual(monthButtons(december), ["December 2026", "January 2027"], "next month is in the next year");

test.section("cancelling the month");

test.assertDeepEqual(
  [...entriesOf(december, "draft"), ...entriesOf(december, "queue"), ...entriesOf(december, "http"), ...entriesOf(december, "editor")],
  [],
  "makes no draft, queues nothing, sends nothing and opens nothing",
);
test.assertDeepEqual(entriesOf(december, "message"), [], "with no message");
test.assert(entriesOf(december, "context", "cancel").length > 0, "and cancels the run");

test.summary();
