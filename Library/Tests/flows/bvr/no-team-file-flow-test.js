require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("A team with no team file in the simulator");

const teamFilePath = "/Library/Data/bvr/teams/fixture-us.json";
const startNewSeason = { "Start New Season": { file: "bvr/start-new-season.js" } };

test.section("Create Practice Plan");

const planSim = bvrSimulation({}, { withoutFiles: [teamFilePath] });
planSim.run("Create Practice Plan", "SIM-PLAN-FU-W6");
test.assert(
  planSim.events.includes("message(error): Fixture US has no team file. Run Start New Season first."),
  "says the team has no team file and to run Start New Season",
);
test.assertEqual(planSim.events.filter((event) => event.startsWith("prompt:")).length, 0, "before any prompt");
test.assertEqual(planSim.readFile(teamFilePath), undefined, "and writes no team file");

test.section("Start New Season");

const startSim = bvrSimulation(
  {
    "Start New Season": { button: "start", fields: { seasonID: "2026-fall", startDate: new Date(2026, 8, 7) } },
    "Varsity score report form": { button: "save", fields: { url: "" } },
    "Who Gets Messages": { button: "save", fields: { attendance: "", gameReport: "AG, AH" } },
  },
  { withoutFiles: [teamFilePath], actions: startNewSeason },
);
startSim.run("Start New Season", "SIM-ATTENDANCE-FU");
const created = JSON.parse(startSim.readFile(teamFilePath) ?? "{}");
test.assertEqual(created.currentSeason, "2026-fall", "creates the team file with the new season current");
test.assertEqual(created.seasons?.["2026-fall"]?.startDate, "2026-09-07", "and its first day");

test.summary();
