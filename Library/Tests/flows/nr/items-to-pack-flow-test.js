require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/nr-sim.js");

const test = new TestAssertions("Items to Pack in the simulator");

const tripPrompt = "Prepare for a trip.";
const packingListID = "SIM-DRAFT-2";

const itemsToPackSimulation = (answer) =>
  nrSimulation({
    answers: { [tripPrompt]: answer },
    drafts: [{ uuid: "SIM-NOTE", content: "" }],
    files: { "/Library/Templates/nr/items-to-pack.md": FileManager.createCloud().readString("Library/Templates/nr/items-to-pack.md") },
    actions: {
      "Items to Pack": { file: "nr/items-to-pack.js" },
      "Things Parser": { callbackApp: "Things" },
    },
  });

const trip = (button, depature = "2026-10-21") => ({ button, fields: { destination: "Lisbon", depature } });
const queuedDrafts = (sim) => sim.entries.filter((entry) => entry.type == "queue").map((entry) => [entry.text, entry.detail.target]);
const savedDrafts = (sim) => sim.entries.filter((entry) => entry.type == "draft").map((entry) => entry.text);

test.section("Create in Things");

const created = itemsToPackSimulation(trip("create"));
created.run("Items to Pack", "SIM-NOTE");
test.assertLines(
  created.events,
  [
    "run: Items to Pack",
    "prompt: Prepare for a trip.",
    "queue: Things Parser",
    "script end: Items to Pack",
    "run: Things Parser",
    "leave Drafts: Things (Things Parser)",
    "return to Drafts",
  ],
  "asks for the trip, then hands the packing list to Things Parser",
);
const [[queuedAction, packingList]] = queuedDrafts(created);
test.assertEqual(queuedAction, "Things Parser", "the queued action is Things Parser");
test.assertDeepEqual(packingList.templateTags, { destination: "Lisbon", deadline: "2026-10-20" }, "the list is filled with the destination and a deadline the day before departure");
test.assertIncludes(packingList.content.split("\n")[0].split(" "), "@deadline(2026-10-20)", "the project line carries the deadline in Things Parser's syntax");
test.assert(packingList.content.includes("Lisbon"), "the destination is in the list");
test.assertEqual(packingList.content.includes("[["), false, "no template tag is left unfilled");
test.assertDeepEqual(packingList.tags, ["things"], "the list is tagged things");
test.assertDeepEqual(savedDrafts(created), [], "and is not saved as a draft of its own");

test.section("the deadline across a month and a year");

const deadlines = [
  ["2026-11-01", "2026-10-31"],
  ["2026-03-01", "2026-02-28"],
  ["2027-01-01", "2026-12-31"],
  ["2026-03-10", "2026-03-09"],
].map(([depature]) => {
  const sim = itemsToPackSimulation(trip("create", depature));
  sim.run("Items to Pack", "SIM-NOTE");
  return [depature, queuedDrafts(sim)[0][1].templateTags.deadline];
});
test.assertDeepEqual(
  deadlines,
  [
    ["2026-11-01", "2026-10-31"],
    ["2026-03-01", "2026-02-28"],
    ["2027-01-01", "2026-12-31"],
    ["2026-03-10", "2026-03-09"],
  ],
  "the deadline is the day before departure, written YYYY-MM-DD with zero-padded month and day",
);

test.section("Modify first");

const modified = itemsToPackSimulation(trip("modify"));
modified.run("Items to Pack", "SIM-NOTE");
test.assertDeepEqual(queuedDrafts(modified), [], "queues nothing");
test.assertEqual(savedDrafts(modified).length, 1, "saves the packing list once");
const saved = modified.findDraft(packingListID);
test.assertEqual(saved?.content, packingList.content, "with the same list Create in Things sends");
test.assertDeepEqual(saved?.tags, ["things"], "and the things tag, ready for Things Parser later");

test.section("cancelling the prompt");

const cancelled = itemsToPackSimulation({ cancel: true });
cancelled.run("Items to Pack", "SIM-NOTE");
test.assertLines(cancelled.events, ["run: Items to Pack", "prompt: Prepare for a trip.", "script end: Items to Pack"], "makes no packing list and queues nothing");

test.assertDeepEqual([created, modified, cancelled].flatMap((sim) => sim.unverified), [], "the runs rely only on Drafts behavior verified in the app");

test.summary();
