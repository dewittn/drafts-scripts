require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/nr-sim.js");

const test = new TestAssertions("Morning Pages in the simulator");

const sim = nrSimulation({
  replies: JSON.parse(nrSimFixture("replies/morning-pages.json")),
  answers: { "Morning Pages": "Go" },
});
sim.run("Morning Pages");
const pageID = sim.editor.uuid;
const started = sim.findDraft(pageID);
sim.run("Morning Pages", pageID);

assertRecordedFlow(test, "nr/morning-pages", sim);

test.section("starting the pages");

test.assertEqual(started.content.split("\n")[0], "# Morning Pages for 10/14/2026", "the page is titled with today's date");
test.assertDeepEqual(started.tags, ["morning pages"], "and tagged as a morning page");
test.assert(!started.content.includes("<|>"), "the cursor marker is removed from the saved page");

test.section("saving the pages");

const queued = sim.entries.filter((entry) => entry.type == "queue");
test.assertDeepEqual(queued.map((entry) => entry.text), ["Send To-do\u2019s to things", "DayOne"], "the to-dos go to Things before the page goes to Day One");
test.assertEqual(queued[1].detail.target.templateTags.journal, "Journal", "Day One gets the journal name as a template tag");
test.assert(
  sim.events.indexOf("callback: streaks://x-callback-url/completed/80A47244-0FF2-4F55-919A-D783EF8CF3F2") < sim.events.lastIndexOf("script end: Morning Pages"),
  "the Streaks habit is marked done before the script ends",
);
const saved = sim.findDraft(pageID);
test.assert(saved.isTrashed, "the page is trashed once it is sent on");
test.assert(!saved.content.includes("### To-Dos"), "and its To-Dos section is gone");
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.summary();
