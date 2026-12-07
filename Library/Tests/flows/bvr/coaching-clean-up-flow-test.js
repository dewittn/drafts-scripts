require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Clean Up Coaching Document in the simulator");

const coachingFixture = bvrSimFixture("coaching.md");
const untidy = [
  "# BVR Coaching",
  "[[FU Practice Plan W5]]",
  "[[FU Practice Plan W4]]",
  "",
  "## Fixture US",
  "[[FU Practice Plan W6]]",
  "",
  "## Notes",
  "- Bring cones",
  "[[FU Practice Plan W6]]",
  "",
].join("\n");
const plans = { W3: "SIM-PLAN-GONE", W4: "SIM-PLAN-FU-W4", W5: "SIM-PLAN-FU-W5", W6: "SIM-PLAN-FU-W6" };
const olderPlans = ["W4", "W5"].map((week) => ({ uuid: `SIM-PLAN-FU-${week}`, content: `# FU Practice Plan ${week}\n`, tags: ["bvr/fixture/us"] }));

function cleanUpSim(content, { files = {} } = {}) {
  const sim = bvrSimulation({}, {
    files: { ...bvrSimTeamFileWith({ practicePlans: plans }), ...files },
    drafts: [...olderPlans, { uuid: "SIM-COACHING", content }],
  });
  sim.run("Clean Up Coaching Document", "SIM-COACHING");
  return sim;
}

const coachingUpdates = (sim) => sim.events.filter((event) => event == "draft: update BVR Coaching").length;

const sim = cleanUpSim(untidy);

assertRecordedFlow(test, "bvr/coaching-clean-up", sim);
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.section("what was moved");

test.assertEqual(
  sim.findDraft("SIM-COACHING").content,
  ["# BVR Coaching", "", "## Fixture US", "[[FU Practice Plan W6]]", "[[FU Practice Plan W4]]", "[[FU Practice Plan W5]]", "", "## Notes", "- Bring cones", ""].join("\n"),
  "a plan link outside its team's section moves under the team, oldest week first, a stray copy of one already there is removed, and a plan whose draft is gone is skipped",
);

test.section("a tidy document");

const tidySim = cleanUpSim(coachingFixture);
test.assertIncludes(tidySim.events, "message(info): The coaching document is already tidy.", "says it is already tidy");
test.assertEqual(coachingUpdates(tidySim), 0, "and does not save the coaching document");

const teamsWithSecond = (endDate) => {
  const teams = JSON.parse(bvrSimFixture("teams.json"));
  const second = { ...teams.teamsData[0], id: "fixture-two", name: "Fixture Two", abbr: "FT", defaultTag: "bvr/fixture/two", calendar: "Fixture Two" };
  const secondFile = JSON.parse(bvrSimFixture("fixture-us.json"));
  Object.assign(secondFile, { teamID: "fixture-two" });
  Object.assign(secondFile.seasons["2026-fall"], { endDate, practicePlans: { W6: "SIM-PLAN-FU-W6" } });
  return {
    "/Library/Data/bvr/teams.json": { teamsData: [...teams.teamsData, second] },
    "/Library/Data/bvr/teams/fixture-two.json": secondFile,
  };
};

test.section("two active teams with a plan of the same name");

const sharedSim = cleanUpSim(untidy, { files: teamsWithSecond("2026-11-20") });
test.assertIncludes(
  sharedSim.events,
  "message(warning): Left in place, more than one team has a plan named: [[FU Practice Plan W6]]",
  "warns that the shared name was left in place",
);
test.assertIncludes(sharedSim.events, "message(success): Moved 2 practice plan links.", "and still moves the other links");
test.assertEqual(
  sharedSim.findDraft("SIM-COACHING").content.split("\n").filter((line) => line == "[[FU Practice Plan W6]]").length,
  2,
  "both copies of the shared link stay",
);

test.section("a team out of season");

const endedSim = cleanUpSim(untidy, { files: teamsWithSecond("2026-06-01") });
test.assert(!endedSim.events.some((event) => event.startsWith("message(warning)")), "a team whose season ended does not make the name shared");
test.assertEqual(endedSim.findDraft("SIM-COACHING").content, sim.findDraft("SIM-COACHING").content, "so the document is cleaned as with one team");

test.section("no coaching document");

const settings = { ...JSON.parse(bvrSimFixture("settings.json")), coachingDraftID: "SIM-NO-COACHING" };
const missingSim = cleanUpSim(untidy, { files: { "/Library/Data/bvr/settings.json": settings } });
test.assertLines(
  missingSim.events,
  [
    "run: Clean Up Coaching Document",
    "workspace: BVR",
    "clipboard: The BVR Coaching draft was not found. Check coachingDraftID in bvr/settings.",
    "message(error): The BVR Coaching draft was not found. Check coachingDraftID in bvr/settings.",
    "draft: update Error in Clean Up Coaching Document",
    "queue: Open Error Draft",
    "script end: Clean Up Coaching Document",
    "run: Open Error Draft",
    "editor: load Error in Clean Up Coaching Document",
    "editor: activate",
    "script end: Open Error Draft",
  ],
  "says the coaching draft was not found, and reports nothing else",
);
test.assertEqual(missingSim.findDraft("SIM-COACHING").content, untidy, "the open draft is left alone");

test.summary();
