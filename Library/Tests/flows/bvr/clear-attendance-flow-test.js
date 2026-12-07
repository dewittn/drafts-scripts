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

test.section("a roster draft in the trash");

for (const [label, runFrom] of [
  ["run from the roster", rosterUUID],
  ["run from another draft", "SIM-PLAN-FU-W6"],
]) {
  const run = bvrSimulation({}, { drafts: [{ uuid: rosterUUID, content: roster, tags: ["bvr/fixture/us"], isTrashed: true }] });
  run.run("Clear Attendance", runFrom);
  const restored = run.findDraft(rosterUUID);
  test.assertDeepEqual([restored.isTrashed, restored.isArchived], [false, true], `${label}: the roster is moved to the archive`);
  test.assertEqual(restored.content, cleared.join("\n"), `${label}: and cleared as usual`);
  test.assertIncludes(run.events, "message(info): Every player has been unchecked.", `${label}: with the usual message`);
  test.assertDeepEqual(run.unverified, [], `${label}: relying only on Drafts behavior verified in the app`);
}

test.section("a team with no roster draft");

const noRoster = bvrSimulation({}, { files: bvrSimTeamFileWith({ attendanceDraftID: null }) });
noRoster.run("Clear Attendance", rosterUUID);
test.assertIncludes(noRoster.events, "message(error): Fixture US has no roster draft. Run Start New Season first.", "stops with an error that says to run Start New Season");
test.assertEqual(noRoster.findDraft(rosterUUID).content, roster, "and changes nothing");

test.section("a roster draft that is not on this device");

const goneRoster = bvrSimulation({}, { files: bvrSimTeamFileWith({ attendanceDraftID: "SIM-NO-SUCH-DRAFT" }) });
goneRoster.run("Clear Attendance", rosterUUID);
test.assertIncludes(goneRoster.events, "message(error): Fixture US's roster draft is not on this device. Wait for Drafts to sync, or start a new roster draft in Edit Season.", "stops with an error that says what to do");
test.assertDeepEqual(
  goneRoster.events.filter((event) => /^(editor|draft):/.test(event)),
  ["draft: update Error in Clear Attendance", "editor: load Error in Clear Attendance", "editor: activate"],
  "and loads and saves nothing but the error draft",
);
test.assertEqual(goneRoster.findDraft(rosterUUID).content, roster, "the old roster is left alone");

test.section("a team with no team file");

const noTeamFile = bvrSimulation({}, { withoutFiles: [teamFilePath] });
noTeamFile.run("Clear Attendance", rosterUUID);
test.assertIncludes(noTeamFile.events, "message(error): Fixture US has no roster draft. Run Start New Season first.", "stops with the same error");
test.assertEqual(noTeamFile.findDraft(rosterUUID).content, roster, "changes nothing");
test.assertEqual(noTeamFile.readFile(teamFilePath), undefined, "and writes no team file");

test.summary();
