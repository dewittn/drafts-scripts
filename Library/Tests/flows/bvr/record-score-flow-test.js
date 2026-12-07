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

test.section("another day");

const scoreOnAnotherDay = (date, answers) => {
  const run = bvrSimulation(
    {
      "Day of Game": ["other", { fields: { date } }],
      "Location of Game": "Away",
      "What was the score?": { button: "go", fields: { score: [9, 15] } },
      ...answers,
    },
    { now: new Date(2026, 9, 22, 19, 0) },
  );
  run.run("Record Game Score", "SIM-SEASON-RECORD");
  const runGames = JSON.parse(run.readFile("/Library/Data/bvr/teams/fixture-us.json")).seasons["2026-fall"].games;
  return { run, saved: runGames[runGames.length - 1] };
};

const withGame = scoreOnAnotherDay("2026-10-21", { "Name of Opponent": "ok" });
test.assertEqual(
  withGame.run.entries.find((entry) => entry.type == "prompt" && entry.text == "Name of Opponent")?.detail.fields[0]?.value,
  "Test Prep",
  "a picked day with a game starts the opponent as that day's game",
);
test.assertDeepEqual(
  [withGame.saved.opponent, withGame.saved.formattedDate, withGame.saved.result],
  ["Test Prep", "10-21-2026", "Loss"],
  "and the game is saved for that opponent on the picked day",
);

const noGame = scoreOnAnotherDay("2026-10-19", { "Name of Opponent": { button: "ok", fields: { opponent: "Scrimmage School" } } });
test.assertIncludes(noGame.run.events, "message(info): There does not appear to be a game today.", "a picked day with no game says so");
test.assertDeepEqual(
  [noGame.saved.opponent, noGame.saved.formattedDate],
  ["Scrimmage School", "10-19-2026"],
  "and the game is saved with the opponent typed in, on the picked day",
);

test.section("finding the game in the calendar");

const scoreFromCalendar = (dayOfGame, now, calendarEvents = []) => {
  const run = bvrSimulation(
    {
      "Day of Game": dayOfGame,
      "Name of Opponent": "ok",
      "Location of Game": "Home",
      "What was the score?": { button: "go", fields: { score: [15, 11] } },
    },
    { now, calendarEvents },
  );
  run.run("Record Game Score", "SIM-SEASON-RECORD");
  const runGames = JSON.parse(run.readFile("/Library/Data/bvr/teams/fixture-us.json")).seasons["2026-fall"].games;
  return { run, saved: runGames[runGames.length - 1] };
};
const startingOpponent = (run) => run.entries.find((entry) => entry.type == "prompt" && entry.text == "Name of Opponent")?.detail.fields[0]?.value;

const eveningGame = scoreFromCalendar("today", new Date(2026, 9, 28, 7, 0), [
  { title: "Game: Home Field vs Evening Academy", startDate: "2026-10-28T19:00:00", endDate: "2026-10-28T20:30:00" },
]);
test.assertEqual(startingOpponent(eveningGame.run), "Evening Academy", "run at 07:00, today's 19:00 game is found");
test.assertEqual(eveningGame.saved.opponent, "Evening Academy", "and saved as the opponent");

const dayAfterGame = scoreFromCalendar(["other", { fields: { date: "2026-10-15" } }], new Date(2026, 9, 15, 5, 0));
test.assertIncludes(dayAfterGame.run.events, "message(info): There does not appear to be a game today.", "run at 05:00 for the day after a game, no game is found that day");
test.assertEqual(startingOpponent(dayAfterGame.run), "", "so the opponent does not start as the day before's game");

const practiceFirst = scoreFromCalendar("today", new Date(2026, 10, 4, 18, 0), [
  { title: "Practice", startDate: "2026-11-04T13:00:00", endDate: "2026-11-04T14:00:00" },
  { title: "Game: Away Park vs Late Hill", startDate: "2026-11-04T16:00:00", endDate: "2026-11-04T17:30:00" },
]);
test.assertEqual(startingOpponent(practiceFirst.run), "Late Hill", "a practice earlier the same day does not hide the game");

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
  ["draft: update Error in Record Game Score"],
  "and writes nothing but the error draft: no report draft, no team file, no season record",
);
test.assertEqual(
  JSON.parse(noTemplateSim.readFile("/Library/Data/bvr/teams/fixture-us.json")).seasons["2026-fall"].games.length,
  1,
  "the game is not recorded",
);
test.assertEqual(noTemplateSim.findDraft("SIM-SEASON-RECORD").content, bvrSimFixture("season-record.md"), "and the season record draft is unchanged");

test.summary();
