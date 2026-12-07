require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Bus Home in the simulator");

const rosterUUID = "SIM-ATTENDANCE-FU";
const submitted = bvrSimFixture("attendance.md").replace("- [ ] Submitted", "- [x] Submitted");
const submittedRoster = [{ uuid: rosterUUID, content: submitted, tags: ["bvr/fixture/us"] }];

const sim = bvrSimulation({}, { drafts: submittedRoster });
sim.run("Bus Home", rosterUUID);

assertRecordedFlow(test, "bvr/bus-home", sim);

test.section("the bus list");

const busList = sim.findDraft(rosterUUID).content.split("\n");
test.assertEqual(busList[2], "_For: 2026-10-14 · Bus home_", "the date line is marked as the bus list");
test.assertDeepEqual(busList.slice(3, 5), ["- [x] Recorded", "- [x] Submitted"], "Recorded and Submitted stay checked");
test.assertDeepEqual(
  busList.slice(7, 10),
  ["- [ ] Here Player (11)", "- [x] Alex Smith (10)", "- [x] Jordan Lee (12)"],
  "the players who were here are unchecked and the absent ones checked",
);
test.assertEqual(sim.editor.uuid, rosterUUID, "the roster is open in the editor");
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

sim.run("Bus Home", rosterUUID);
test.assertEqual(sim.findDraft(rosterUUID).content, submitted, "a second run puts today's attendance back");
test.assertIncludes(sim.events, "message(info): Back to today's attendance.", "and says so");

test.section("attendance not submitted today");

const notReady = "message(info): Submit today's attendance before making the bus list.";
/** @param {string} label @param {string} content @param {Date} now */
function assertNotReady(label, content, now) {
  const run = bvrSimulation({}, { now, drafts: [{ uuid: rosterUUID, content, tags: ["bvr/fixture/us"] }] });
  run.run("Bus Home", rosterUUID);
  test.assertIncludes(run.events, notReady, `${label}: says to submit today's attendance first`);
  test.assertEqual(run.findDraft(rosterUUID).content, content, `${label}: and leaves the roster alone`);
}

assertNotReady("not yet submitted", bvrSimFixture("attendance.md"), bvrSimNow);
assertNotReady("submitted on an earlier day", submitted, new Date(2026, 9, 15, 15, 0));

test.section("a team with no roster draft");

const noRoster = bvrSimulation({}, { files: bvrSimTeamFileWith({ attendanceDraftID: null }), drafts: submittedRoster });
noRoster.run("Bus Home", rosterUUID);
test.assertIncludes(noRoster.events, "message(error): Fixture US has no roster draft. Run Start New Season first.", "stops with an error that says to run Start New Season");
test.assertEqual(noRoster.findDraft(rosterUUID).content, submitted, "and changes nothing");

test.section("a roster draft that is not on this device");

const goneRoster = bvrSimulation({}, { files: bvrSimTeamFileWith({ attendanceDraftID: "SIM-NO-SUCH-DRAFT" }), drafts: submittedRoster });
goneRoster.run("Bus Home", rosterUUID);
test.assertIncludes(goneRoster.events, "message(error): Fixture US's roster draft is not on this device. Wait for Drafts to sync, or start a new roster draft in Edit Season.", "stops with an error that says what to do");
test.assertDeepEqual(
  goneRoster.events.filter((event) => /^(editor|draft):/.test(event)),
  ["draft: update Error in Bus Home", "editor: load Error in Bus Home", "editor: activate"],
  "and loads and saves nothing but the error draft",
);
test.assertEqual(goneRoster.findDraft(rosterUUID).content, submitted, "the old roster is left alone");

test.summary();
