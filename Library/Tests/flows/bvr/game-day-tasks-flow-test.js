require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");
require("../Tests/fixtures/things-fakes.js");
require("modules/nr/ThingsParser.js");

const test = new TestAssertions("Game Day Tasks in the simulator");

const projectTemplate = "/Library/Templates/bvr/fixture-us-game-day-project.mustache";
const thingsParser = { "Things Parser": { callbackApp: "Things" } };
const gameDayAnswers = { "Day of Game": "today", "Name of Opponent": "ok", "Location of Game": "Home" };

const gameDayTasks = (answers, extras = {}) => {
  const run = bvrSimulation(answers, { actions: thingsParser, ...extras });
  run.run("Game Day Tasks", "SIM-ATTENDANCE-FU");
  return run;
};
const queued = (run) => run.entries.filter((entry) => entry.type == "queue");

const sim = gameDayTasks(gameDayAnswers);

assertRecordedFlow(test, "bvr/game-day-tasks", sim);

test.section("the project handed to Things Parser");

const opponentField = sim.entries.find((entry) => entry.type == "prompt" && entry.text == "Name of Opponent")?.detail.fields[0];
test.assertEqual(opponentField?.value, "Sample School", "the opponent starts as today's game in the calendar");

const [handoff] = queued(sim);
test.assertEqual(handoff?.text, "Things Parser", "the project is queued to Things Parser");
test.assertLines(
  handoff?.detail.target.content.split("\n"),
  [
    "Game Day - FU vs Sample School: @area(Fixture Coaching) @when(10-14-2026)",
    "  Checklist for Home vs Sample School (10-14-2026)",
    "  Pack:",
    "    - Cones",
    "    ",
    "  After the game:",
    "    - Record Score",
    "    - Report Score @due(10-15-2026)",
    "",
  ],
  "filled with the game's opponent, date and report due date, and no away-game items",
);
test.assertDeepEqual(handoff?.detail.target.tags, ["bvr/fixture/us"], "tagged with the team's tag");
test.assertDeepEqual(sim.events.filter((event) => event.startsWith("draft:")), [], "and not saved as a draft of its own");
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

useThingsFakes();
const [project] = new ThingsParser().parse(handoff?.detail.target.content);
const parsed = thingsProject(project);
test.assertDeepEqual(
  [parsed.title, parsed.area, parsed.when],
  ["Game Day - FU vs Sample School", "Fixture Coaching", "10-14-2026"],
  "Things Parser reads it as one project in the coaching area on game day",
);
test.assertDeepEqual(
  parsed.headings.map((heading) => heading.title),
  ["Pack", "After the game"],
  "with its headings",
);

test.section("another day with a game");

const anotherDay = gameDayTasks({ ...gameDayAnswers, "Day of Game": ["other", { fields: { date: "2026-10-21" } }] });
const anotherDayOpponent = anotherDay.entries.find((entry) => entry.type == "prompt" && entry.text == "Name of Opponent")?.detail.fields[0];
test.assertEqual(anotherDayOpponent?.value, "Test Prep", "the opponent starts as the picked day's game in the calendar");
test.assertEqual(
  queued(anotherDay)[0]?.detail.target.content.split("\n")[0],
  "Game Day - FU vs Test Prep: @area(Fixture Coaching) @when(10-21-2026)",
  "and the project is for that game on the picked day",
);

test.section("an away game");

const away = gameDayTasks({ ...gameDayAnswers, "Location of Game": "Away" });
test.assert(queued(away)[0]?.detail.target.content.includes("    - Bus snacks"), "adds the away-game items");

test.section("finding the game in the calendar");

const startingOpponent = (run) => run.entries.find((entry) => entry.type == "prompt" && entry.text == "Name of Opponent")?.detail.fields[0]?.value;
const noGameMessage = "message(info): There does not appear to be a game today.";

const eveningGame = gameDayTasks(gameDayAnswers, {
  now: new Date(2026, 9, 28, 7, 0),
  calendarEvents: [{ title: "Game: Home Field vs Evening Academy", startDate: "2026-10-28T19:00:00", endDate: "2026-10-28T20:30:00" }],
});
test.assertEqual(startingOpponent(eveningGame), "Evening Academy", "run at 07:00, today's 19:00 game is found");
test.assertEqual(
  queued(eveningGame)[0]?.detail.target.content.split("\n")[0],
  "Game Day - FU vs Evening Academy: @area(Fixture Coaching) @when(10-28-2026)",
  "and the project is for that game",
);

const dayAfterGame = gameDayTasks(
  { ...gameDayAnswers, "Day of Game": ["other", { fields: { date: "2026-10-15" } }] },
  { now: new Date(2026, 9, 15, 5, 0) },
);
test.assertIncludes(dayAfterGame.events, noGameMessage, "run at 05:00 for the day after a game, no game is found that day");
test.assertEqual(startingOpponent(dayAfterGame), "", "so the opponent does not start as the day before's game");

const practiceFirst = gameDayTasks(gameDayAnswers, {
  now: new Date(2026, 10, 4, 15, 0),
  calendarEvents: [
    { title: "Practice", startDate: "2026-11-04T13:00:00", endDate: "2026-11-04T14:00:00" },
    { title: "Game: Away Park vs Late Hill", startDate: "2026-11-04T16:00:00", endDate: "2026-11-04T17:30:00" },
  ],
});
test.assertEqual(startingOpponent(practiceFirst), "Late Hill", "a practice earlier the same day does not hide the game");

test.section("cancelling a prompt");

for (const [label, answers, promptsShown] of [
  ["cancelling Day of Game", { "Day of Game": { cancel: true } }, ["prompt: Day of Game"]],
  ["cancelling Another Day's date", { "Day of Game": ["other", { cancel: true }] }, ["prompt: Day of Game", "prompt: Day of Game"]],
  ["cancelling Name of Opponent", { "Day of Game": "today", "Name of Opponent": { cancel: true } }, ["prompt: Day of Game", "prompt: Name of Opponent"]],
]) {
  const run = gameDayTasks(answers);
  test.assertDeepEqual(run.events.filter((event) => event.startsWith("prompt:")), promptsShown, `${label}: asks nothing more`);
  test.assertDeepEqual(run.events.filter((event) => event.startsWith("message(")), [], `${label}: stops with no message`);
  test.assertDeepEqual(queued(run), [], `${label}: and queues nothing`);
}

test.section("missing data");

const noProject = gameDayTasks(gameDayAnswers, { withoutFiles: [projectTemplate] });
test.assertIncludes(noProject.events, "message(info): No game day tasks found.", "a team with no game-day project says so");
test.assertDeepEqual(noProject.events.filter((event) => event.startsWith("prompt:")), [], "before any prompt");
test.assertDeepEqual(queued(noProject), [], "and queues nothing");

const noThingsParser = bvrSimulation(gameDayAnswers);
noThingsParser.run("Game Day Tasks", "SIM-ATTENDANCE-FU");
test.assertIncludes(noThingsParser.events, 'message(error): No Drafts action named "Things Parser".', "a missing Things Parser action is an error that names it");
test.assertDeepEqual(queued(noThingsParser).map((entry) => entry.text), ["Open Error Draft"], "and only the error draft's opener is queued");

test.summary();
