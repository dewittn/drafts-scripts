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

test.section("missing data");

const noProject = gameDayTasks(gameDayAnswers, { withoutFiles: [projectTemplate] });
test.assertIncludes(noProject.events, "message(info): No game day tasks found.", "a team with no game-day project says so");
test.assertDeepEqual(noProject.events.filter((event) => event.startsWith("prompt:")), [], "before any prompt");
test.assertDeepEqual(queued(noProject), [], "and queues nothing");

const noThingsParser = bvrSimulation(gameDayAnswers);
noThingsParser.run("Game Day Tasks", "SIM-ATTENDANCE-FU");
test.assertIncludes(noThingsParser.events, 'message(error): No Drafts action named "Things Parser".', "a missing Things Parser action is an error that names it");
test.assertDeepEqual(queued(noThingsParser), [], "and nothing is queued");

test.summary();
