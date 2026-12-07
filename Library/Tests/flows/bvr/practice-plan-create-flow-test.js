require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Create Practice Plan in the simulator");

const sim = bvrSimulation({
  "Practice Plan": ["pick", { fields: { date: new Date(2026, 9, 21) } }],
});
sim.run("Create Practice Plan", "SIM-PLAN-FU-W6");

assertRecordedFlow(test, "bvr/practice-plan-create", sim);

test.section("what was saved");

const teamFile = JSON.parse(sim.readFile("/Library/Data/bvr/teams/fixture-us.json"));
const planID = teamFile.seasons["2026-fall"].practicePlans.W7;
const plan = sim.findDraft(planID);

test.assert(plan != undefined, "the team file records the new plan as W7");
test.assertDeepEqual(
  { tags: plan.tags, isFlagged: plan.isFlagged, flagType: plan.flagType, isArchived: plan.isArchived },
  { tags: ["bvr/fixture/us"], isFlagged: true, flagType: 3, isArchived: true },
  "the plan is tagged for the team, flagged blue and archived",
);
test.assert(plan.content.includes("## Monday\n- \n"), "Monday's practice is left off the schedule");
test.assert(plan.content.includes("## Wednesday\n- **Game: Away Park vs Test Prep**\n"), "the week's game is highlighted");
test.assert(plan.content.includes("## Friday\n- \n"), "an empty day gets an empty bullet");
test.assert(!plan.content.includes("[[week_id]]"), "the week tag is filled in");
test.assert(plan.content.includes("[[BVR Coaching]]\n[[Attendance: FU 2026 Fall]]\n"), "the plan links the season's attendance draft by its title");
test.assertEqual(sim.findDraft("SIM-PLAN-FU-W6").isFlagged, false, "last week's plan is unflagged");
test.assert(
  sim.findDraft("SIM-COACHING").content.includes("## Fixture US\n[[FU Practice Plan W6]]\n[[FU Practice Plan W7]]\n"),
  "the coaching document links the new plan under the team",
);
test.assertEqual(sim.editor.uuid, planID, "the new plan is open in the editor");

test.section("test plan");

const testSim = bvrSimulation(
  { "Practice Plan": ["pick", { fields: { date: new Date(2026, 9, 21) } }] },
  { actions: { "practice-plan-create-test": { file: "bvr/practice-plan-create-test.js" } } },
);
testSim.run("practice-plan-create-test", "SIM-PLAN-FU-W6");
test.assert(
  testSim.events.includes("message(info): Test plan created. It is not in the season record; trash it when done."),
  "a test plan says it is a test plan",
);

test.section("the week already has a plan");

const existingSim = bvrSimulation({ "Practice Plan": "This Coming Week", "Outstanding Todos": "ok" });
existingSim.run("Create Practice Plan", "SIM-PLAN-FU-W6");
test.assertLines(
  existingSim.events,
  [
    "run: Create Practice Plan",
    "workspace: BVR",
    "prompt: Practice Plan",
    "editor: load FU Practice Plan W6",
    "editor: pinning on",
    "message(info): Attendance draft loaded.",
    "prompt: Outstanding Todos",
    "script end: Create Practice Plan",
  ],
  "this week's plan opens pinned with its todos instead, and nothing is made or saved",
);

test.section("a season with no start date");

const undatedSim = bvrSimulation({}, { files: bvrSimTeamFileWith({ startDate: null }) });
undatedSim.run("Create Practice Plan", "SIM-PLAN-FU-W6");
test.assertLines(
  undatedSim.events,
  [
    "run: Create Practice Plan",
    "workspace: BVR",
    "message(info): Fixture US's current season has no start date. Run Start New Season, or set startDate in its team file.",
    "script end: Create Practice Plan",
  ],
  "says the season has no start date, before any prompt, and saves nothing",
);

test.section("a team that switches its practice plan off");

const teams = JSON.parse(bvrSimFixture("teams.json"));
teams.teamsData[0].templates = { practicePlan: false };
const noPlanSim = bvrSimulation({}, { files: { "/Library/Data/bvr/teams.json": teams } });
noPlanSim.run("Create Practice Plan", "SIM-PLAN-FU-W6");
test.assertLines(
  noPlanSim.events,
  ["run: Create Practice Plan", "workspace: BVR", "message(info): Fixture US has no practice plan.", "script end: Create Practice Plan"],
  "says the team has no practice plan, before any prompt, and makes nothing",
);

test.summary();
