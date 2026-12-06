require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Weekly Email in the simulator");

const sim = bvrSimulation(
  { "Select Team": "fixture-us", "Weekly Email": "coming", "Last Week": "done" },
  { replies: JSON.parse(bvrSimFixture("replies/weekly-summary.json")) },
);
sim.run("Weekly Email");

assertRecordedFlow(test, "bvr/weekly-email", sim);

test.section("the email draft");

const email = sim.findDraft(sim.editor.uuid);
const lines = email.content.split("\n");
const summary = "We opened last week with a strong win over Example Academy.";
test.assertEqual(lines[0], "# Fixture US: This Week's Schedule (10/12/26)", "it is titled for the week");
test.assertDeepEqual(
  lines.slice(2, 5),
  [
    "To: player.one@example.com, player.two@example.com, parent.one@example.com",
    "CC: Fixture Coach <coach@example.com>",
    "Subject: Fixture US: This Week's Schedule (10/12/26)",
  ],
  "it goes to the team email list, with the season's staff on CC",
);
test.assert(lines.some((line) => line.startsWith(summary)), "the model's summary opens the email");
test.assert(!lines.includes("Last Week:"), "so the last-week list is left out of the email");
test.assert(
  lines.includes("- Wednesday - **Game: Home Field vs. Sample School Field 2, 4:00**"),
  "the schedule lists the game with its notes",
);
test.assert(lines.includes("- Friday - **No Practice** (Teacher conferences)"), "and the day off with its reason");
test.assertEqual(lines[lines.length - 2], "Fixture Coach", "the coaches sign off");
test.assert(email.isArchived, "it is archived");

test.summary();
