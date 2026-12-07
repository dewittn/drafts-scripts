require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Clear Attendance in the simulator");

const rosterUUID = "SIM-ATTENDANCE-FU";
const teamFilePath = "/Library/Data/bvr/teams/fixture-us.json";
const roster = bvrSimFixture("attendance.md");
const rosterLines = roster.split("\n");

const sim = bvrSimulation();
sim.run("Clear Attendance", rosterUUID);

assertRecordedFlow(test, "bvr/clear-attendance", sim);

test.section("what was saved");

const cleared = sim.findDraft(rosterUUID).content.split("\n");
test.assertDeepEqual(cleared.slice(0, 5), rosterLines.slice(0, 5), "the title, date, Recorded and Submitted lines are kept");
test.assertDeepEqual(
  cleared.slice(5),
  rosterLines.slice(5).map((line) => line.replace("- [x]", "- [ ]")),
  "and every player is unchecked",
);
test.assertEqual(sim.editor.uuid, rosterUUID, "the roster is open in the editor");
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.section("run from another draft of the team");

const fromPlan = bvrSimulation();
fromPlan.run("Clear Attendance", "SIM-PLAN-FU-W6");
test.assertEqual(fromPlan.findDraft(rosterUUID).content, cleared.join("\n"), "the roster is cleared the same way");
test.assertEqual(fromPlan.editor.uuid, rosterUUID, "and opened in the editor");
test.assertEqual(fromPlan.findDraft("SIM-PLAN-FU-W6").content, bvrSimFixture("practice-plan.md"), "the draft it ran from is left alone");
test.assertDeepEqual(fromPlan.unverified, [], "nothing relies on unverified write-back");

test.section("a team with no roster draft");

const noRoster = bvrSimulation({}, { files: bvrSimTeamFileWith({ attendanceDraftID: null }) });
noRoster.run("Clear Attendance", rosterUUID);
test.assertIncludes(noRoster.events, "message(error): attendanceDraftID is undefined!", "stops with an error");
test.assertEqual(noRoster.findDraft(rosterUUID).content, roster, "and changes nothing");

test.section("a team with no team file");

const noTeamFile = bvrSimulation({}, { withoutFiles: [teamFilePath] });
noTeamFile.run("Clear Attendance", rosterUUID);
test.assertIncludes(noTeamFile.events, "message(error): attendanceDraftID is undefined!", "stops with the same error");
test.assertEqual(noTeamFile.findDraft(rosterUUID).content, roster, "changes nothing");
test.assertEqual(noTeamFile.readFile(teamFilePath), undefined, "and writes no team file");

test.summary();
