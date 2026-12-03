require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Load Practice Plan in the simulator");

const sim = bvrSimulation({ "Outstanding Todos": "ok" });
sim.run("Load Practice Plan");

assertRecordedFlow(test, "bvr/practice-plan-load", sim);

test.section("what was opened");

test.assertDeepEqual(
  sim.editor,
  { uuid: "SIM-PLAN-FU-W6", title: "FU Practice Plan W6", pinningEnabled: true },
  "this week's plan is open and pinned",
);
test.assertEqual(sim.workspace, "BVR", "the BVR workspace is showing");
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.summary();
