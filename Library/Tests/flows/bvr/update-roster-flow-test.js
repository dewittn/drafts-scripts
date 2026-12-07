require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Update Roster in the simulator");

const rosterUUID = "SIM-ATTENDANCE-FU";
const teamFilePath = "/Library/Data/bvr/teams/fixture-us.json";
const lastSeason = bvrSimFixture("attendance.md").replace("# Attendance: FU 2026 Fall", "# Attendance: FU 2025 Fall");
const lastSeasonRoster = [{ uuid: rosterUUID, content: lastSeason, tags: ["bvr/fixture/us"] }];

const updateRoster = (answers, extras = {}) => {
  const run = bvrSimulation(answers, { drafts: lastSeasonRoster, ...extras });
  run.run("Update Roster", rosterUUID);
  return run;
};

const sim = updateRoster({ "Please Verify": "yes" });

assertRecordedFlow(test, "bvr/update-roster", sim);

test.section("what was saved");

const updated = sim.findDraft(rosterUUID).content.split("\n");
const shown = sim.entries.find((entry) => entry.type == "prompt" && entry.text == "Please Verify")?.detail.fields[0].label;
test.assertEqual(shown, updated.join("\n"), "the prompt shows the roster exactly as it is saved");
test.assertEqual(updated[0], "# Attendance: FU 2026 Fall", "the title names the current season");
test.assertDeepEqual(
  updated.slice(7, 10),
  ["- [x] Here Player (12)", "- [ ] Alex Smith (11)", "- [ ] Jordan Lee (13)"],
  "every player moves up a grade",
);
const besidesTitleAndPlayers = (lines) => [...lines.slice(1, 7), ...lines.slice(10)];
test.assertDeepEqual(besidesTitleAndPlayers(updated), besidesTitleAndPlayers(lastSeason.split("\n")), "and nothing else changes");
test.assertEqual(sim.editor.uuid, rosterUUID, "the roster is open in the editor");
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.section("declining the update");

for (const [label, answer] of [
  ["answering No", "no"],
  ["cancelling", { cancel: true }],
]) {
  const run = updateRoster({ "Please Verify": answer });
  test.assertEqual(run.findDraft(rosterUUID).content, lastSeason, `${label}: the roster is left as it was`);
  test.assertDeepEqual(run.events.filter((event) => event.startsWith("draft: update")), [], `${label}: and nothing is saved`);
}

test.section("a roster already updated");

const current = bvrSimulation();
current.run("Update Roster", rosterUUID);
test.assertIncludes(current.events, "message(info): Roster has already been updated!", "says so");
test.assertDeepEqual(current.events.filter((event) => event.startsWith("prompt:")), [], "without a prompt");
test.assertEqual(current.findDraft(rosterUUID).content, bvrSimFixture("attendance.md"), "and leaves the roster alone");

test.section("missing data");

const goneRoster = updateRoster({}, { files: bvrSimTeamFileWith({ attendanceDraftID: "SIM-NO-SUCH-DRAFT" }) });
test.assertIncludes(goneRoster.events, "message(error): Fixture US's roster draft is not on this device. Wait for Drafts to sync, or start a new roster draft in Edit Season.", "a roster draft that is gone is an error");
test.assertEqual(goneRoster.findDraft(rosterUUID).content, lastSeason, "and nothing changes");

const noTeamFile = updateRoster({}, { withoutFiles: [teamFilePath] });
test.assertIncludes(
  noTeamFile.events,
  "message(error): Fixture US has no team file. Run Start New Season first.",
  "a team with no team file says to run Start New Season",
);
test.assertDeepEqual(noTeamFile.events.filter((event) => event.startsWith("prompt:")), [], "before any prompt");
test.assertEqual(noTeamFile.readFile(teamFilePath), undefined, "and writes no team file");

test.summary();
