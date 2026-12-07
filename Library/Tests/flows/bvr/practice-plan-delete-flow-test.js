require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Delete Practice Plan in the simulator");

const teamFilePath = "/Library/Data/bvr/teams/fixture-us.json";
const coachingFixture = bvrSimFixture("coaching.md");

const sim = bvrSimulation({ "Delete Practice Plan": ["W6", "yes"] });
sim.run("Delete Practice Plan", "SIM-PLAN-FU-W6");

assertRecordedFlow(test, "bvr/practice-plan-delete", sim);
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.section("what was deleted");

const teamFile = JSON.parse(sim.readFile(teamFilePath));
test.assertEqual(sim.findDraft("SIM-PLAN-FU-W6").isTrashed, true, "the plan draft is in the trash");
test.assertEqual(
  sim.findDraft("SIM-COACHING").content,
  "# BVR Coaching\n\n## Fixture US\n\n## Notes\n- Bring cones\n",
  "the coaching document loses the plan's link and keeps everything else",
);
test.assertDeepEqual(teamFile.seasons["2026-fall"].practicePlans, {}, "the team file no longer lists the plan");
test.assertEqual(teamFile.seasons["2026-fall"].games.length, 1, "and keeps the rest of the season");

function assertNothingDeleted(run, label, saved = []) {
  test.assertEqual(run.findDraft("SIM-PLAN-FU-W6").isTrashed, false, `${label}: the plan draft is not trashed`);
  test.assertEqual(run.findDraft("SIM-COACHING").content, coachingFixture, `${label}: the coaching document is unchanged`);
  test.assertDeepEqual(
    run.events.filter((event) => event.startsWith("file: write") || event.startsWith("draft: update")),
    saved,
    `${label}: nothing is saved${saved.length == 0 ? "" : " but the error draft"}`,
  );
}

test.section("picking no plan");

const cancelSim = bvrSimulation({ "Delete Practice Plan": { cancel: true } });
cancelSim.run("Delete Practice Plan", "SIM-PLAN-FU-W6");
test.assertLines(
  cancelSim.events,
  ["run: Delete Practice Plan", "workspace: BVR", "prompt: Delete Practice Plan", "script end: Delete Practice Plan"],
  "the run stops at the plan picker",
);
assertNothingDeleted(cancelSim, "cancelled picker");

test.section("answering no");

const declineSim = bvrSimulation({ "Delete Practice Plan": ["W6", "no"] });
declineSim.run("Delete Practice Plan", "SIM-PLAN-FU-W6");
test.assertLines(
  declineSim.events,
  [
    "run: Delete Practice Plan",
    "workspace: BVR",
    "prompt: Delete Practice Plan",
    "prompt: Delete Practice Plan",
    "script end: Delete Practice Plan",
  ],
  "the run stops at the confirmation",
);
assertNothingDeleted(declineSim, "declined");

test.section("no plans this season");

const emptySim = bvrSimulation({}, { files: bvrSimTeamFileWith({ practicePlans: {} }) });
emptySim.run("Delete Practice Plan", "SIM-PLAN-FU-W6");
test.assertLines(
  emptySim.events,
  [
    "run: Delete Practice Plan",
    "workspace: BVR",
    "message(info): Fixture US has no practice plans this season.",
    "script end: Delete Practice Plan",
  ],
  "says the team has no plans, before any prompt",
);
assertNothingDeleted(emptySim, "no plans");

test.section("a plan whose draft is gone");

const goneSim = bvrSimulation(
  { "Delete Practice Plan": ["W5", "yes"] },
  { files: bvrSimTeamFileWith({ practicePlans: { W5: "SIM-PLAN-GONE", W6: "SIM-PLAN-FU-W6" } }) },
);
goneSim.run("Delete Practice Plan", "SIM-PLAN-FU-W6");
test.assertLines(
  goneSim.transcript,
  [
    "run: Delete Practice Plan",
    "workspace: BVR",
    "prompt: Delete Practice Plan",
    "    message: Which plan should be deleted?",
    "    buttons: FU Practice Plan W6, W5 (draft not found)",
    "prompt: Delete Practice Plan",
    "    message: Move this plan to the trash and remove it from the team file and the coaching draft?",
    "",
    "             W5",
    "    buttons: Yes, No",
    `file: write ${teamFilePath}`,
    "message(success): Deleted W5.",
    "script end: Delete Practice Plan",
  ],
  "the picker marks the missing draft, newest first, and only the team file is written",
);
test.assertDeepEqual(
  JSON.parse(goneSim.readFile(teamFilePath)).seasons["2026-fall"].practicePlans,
  { W6: "SIM-PLAN-FU-W6" },
  "the team file drops only the missing plan",
);
test.assertEqual(goneSim.findDraft("SIM-PLAN-FU-W6").isTrashed, false, "this week's plan is not trashed");
test.assertEqual(goneSim.findDraft("SIM-COACHING").content, coachingFixture, "the coaching document is unchanged");

test.section("no team file");

const noFileSim = bvrSimulation({}, { withoutFiles: [teamFilePath] });
noFileSim.run("Delete Practice Plan", "SIM-PLAN-FU-W6");
test.assert(
  noFileSim.events.includes("message(error): Fixture US has no team file. Run Start New Season first."),
  "says the team has no team file",
);
test.assertEqual(noFileSim.events.filter((event) => event.startsWith("prompt:")).length, 0, "before any prompt");
assertNothingDeleted(noFileSim, "no team file", ["draft: update Error in Delete Practice Plan"]);

test.summary();
