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
const savingActions = ["Send To-do\u2019s to things", "DayOne", "Morning Pages Webhook"];
test.assertDeepEqual(queued.map((entry) => entry.text), savingActions, "the to-dos go to Things, the page to Day One, and the webhook goes last");
test.assert(sim.events.lastIndexOf("run: Morning Pages") < sim.events.findIndex((event) => event.startsWith("queue:")), "starting the pages queues nothing");
test.assert(sim.events.indexOf("return to Drafts") < sim.events.indexOf("http: POST https://example.com/hook"), "the webhook is sent after Day One has the page");
test.assertEqual(queued[1].detail.target.templateTags.journal, "Journal", "Day One gets the journal name as a template tag");
test.assert(
  sim.events.indexOf("callback: streaks://x-callback-url/completed/80A47244-0FF2-4F55-919A-D783EF8CF3F2") < sim.events.lastIndexOf("script end: Morning Pages"),
  "the Streaks habit is marked done before the script ends",
);
const saved = sim.findDraft(pageID);
test.assert(saved.isTrashed, "the page is trashed once it is sent on");
test.assert(!saved.content.includes("### To-Dos"), "and its To-Dos section is gone");
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.section("saving the pages when the webhook fails");

const webhook = "Morning Pages Webhook";
const { callbacks } = JSON.parse(nrSimFixture("replies/morning-pages.json"));

function assertPagesStillSaved(name, reply, options = {}) {
  const failing = nrSimulation({
    drafts: [{ uuid: "SIM-PAGES", content: "# Morning Pages\n\nThree pages.", tags: ["morning pages"] }],
    replies: { callbacks, http: [{ method: "POST", url: "https://example.com/hook", ...reply }] },
    ...options,
  });
  failing.run("Morning Pages", "SIM-PAGES");
  const has = (text) => failing.events.some((event) => event.startsWith(text));

  test.assert(has("run: Send To-do\u2019s to things") && has("run: DayOne"), `${name}: Things and Day One still run`);
  test.assert(has("callback: streaks://"), `${name}: the Streaks habit is still marked done`);
  test.assert(failing.findDraft("SIM-PAGES").isTrashed, `${name}: the page is still trashed`);
  test.assertEqual(failing.events.filter((event) => event.startsWith("message(")).length, 1, `${name}: one message`);
  test.assert(has("message(warning): "), `${name}: and it is a warning`);
  test.assert(!has("prompt") && !has("cancel") && !has("fail"), `${name}: nothing waits for a tap, cancels or fails`);
  test.assert(!has("draft: update Error") && !has("run: Open Error Draft"), `${name}: no error draft is made or opened`);
  test.assertEqual(failing.clipboard, "", `${name}: the clipboard is left alone`);
}

assertPagesStillSaved("a refused webhook", { status: 404 });
assertPagesStillSaved("no network", { status: -1, error: "Could not connect to the server." });
assertPagesStillSaved("an empty credential", {}, { credentials: { [webhook]: { url: "", secret: "" } } });
assertPagesStillSaved("no webhook action in Drafts", {}, { actions: { [webhook]: null } });

test.summary();
