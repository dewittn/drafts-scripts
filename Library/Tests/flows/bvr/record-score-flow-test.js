require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Record Game Score in the simulator");

const sim = bvrSimulation(
  {
    "Day of Game": "game-0",
    "Name of Opponent": "ok",
    "Location of Game": "Home",
    "What was the score?": { button: "go", fields: { score: [15, 11] } },
  },
  { now: new Date(2026, 9, 14, 19, 0) },
);
sim.run("Record Game Score", "SIM-SEASON-RECORD");

assertRecordedFlow(test, "bvr/record-score", sim);

test.section("what was saved");

const record = sim.findDraft("SIM-SEASON-RECORD").content.split("\n");
test.assertEqual(record[0], "# Season Record: FU 2026 Fall (2-0-0)", "the season record's tally counts the new win");
test.assertEqual(
  record[record.length - 1],
  "| 10-14-2026 | Sample School | Home | Win | 15 | 11 |",
  "and the game is added as the last row",
);

const games = JSON.parse(sim.readFile("/Library/Data/bvr/teams/fixture-us.json")).seasons["2026-fall"].games;
const saved = games[games.length - 1];
test.assertDeepEqual(
  [games.length, saved.opponent, saved.location, saved.score, saved.result, saved.recorded, saved.appended, saved.submitted],
  [2, "Sample School", "Home", ["15", "11"], "Win", true, true, false],
  "the team file records the game as recorded and appended, not yet submitted",
);

const report = sim.findDraft(saved.draftID);
test.assertEqual(sim.editor.uuid, saved.draftID, "the game report is open in the editor");
test.assert(report.content.includes("## Score\n\n15 - 11\n"), "the report has the score");
test.assertDeepEqual(sim.unverified, [], "the season record is the run's own draft, so nothing relies on unverified write-back");

test.section("cancelling the game date");

const cancelSim = bvrSimulation({ "Day of Game": ["other", { cancel: true }] }, { now: new Date(2026, 9, 14, 19, 0) });
cancelSim.run("Record Game Score", "SIM-SEASON-RECORD");
const gamesAfterCancel = JSON.parse(cancelSim.readFile("/Library/Data/bvr/teams/fixture-us.json")).seasons["2026-fall"].games;
test.assertEqual(gamesAfterCancel.length, 1, "cancelling Another Day's date prompt records nothing");
test.assertEqual(cancelSim.events.filter((event) => event.startsWith("prompt:")).length, 2, "and asks nothing more");

test.section("a missing game report template");

const noTemplateSim = bvrSimulation(
  {
    "Day of Game": "game-0",
    "Name of Opponent": "ok",
    "Location of Game": "Home",
    "What was the score?": { button: "go", fields: { score: [15, 11] } },
  },
  { now: new Date(2026, 9, 14, 19, 0), withoutFiles: ["/Library/Templates/bvr/game-report.md"] },
);
noTemplateSim.run("Record Game Score", "SIM-SEASON-RECORD");
test.assert(
  noTemplateSim.events.some((event) => event.startsWith("message(error):") && event.includes("game-report.md")),
  "names the missing template in an error",
);
test.assertDeepEqual(
  noTemplateSim.events.filter((event) => /^(file: write|draft: (create|update))/.test(event)),
  [],
  "and writes nothing: no report draft, no team file, no season record",
);
test.assertEqual(
  JSON.parse(noTemplateSim.readFile("/Library/Data/bvr/teams/fixture-us.json")).seasons["2026-fall"].games.length,
  1,
  "the game is not recorded",
);
test.assertEqual(noTemplateSim.findDraft("SIM-SEASON-RECORD").content, bvrSimFixture("season-record.md"), "and the season record draft is unchanged");

test.summary();
