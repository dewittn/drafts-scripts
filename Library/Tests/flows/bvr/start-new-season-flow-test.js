require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Start New Season in the simulator");

const teamFilePath = "/Library/Data/bvr/teams/fixture-us.json";
const formLinksPath = "/Library/Data/bvr/formLinks.json";
const staff = JSON.parse(bvrSimFixture("staff.json"));
staff.people.AC1 = { name: "Sim Assistant One", email: "one@example.com" };
const files = { "/Library/Data/bvr/staff.json": staff };

const winterAnswers = (overrides = {}) => ({
  button: "start",
  fields: {
    seasonID: "2026-winter",
    label: "Winter Fixture",
    startDate: "2026-11-16",
    hasEndDate: true,
    endDate: "2027-02-20",
    "form:varsity-score-report": "https://docs.google.com/forms/d/e/SIM-WINTER-SCORE/viewform",
    attendance: "HC",
    gameReport: "HC",
    assistantCoaches: "AC1",
    ccStaff: "HC, AC1",
    ...overrides,
  },
});
const readJSON = (sim, path) => JSON.parse(sim.readFile(path) ?? "{}");

const sim = bvrSimulation({ "Start New Season": winterAnswers() }, { files });
sim.run("Start New Season", "SIM-ATTENDANCE-FU");

assertRecordedFlow(test, "bvr/start-new-season", sim);
test.assertDeepEqual(
  sim.unverified,
  ["template: left [[BVR Coaching]] as typed [not verified in Drafts]"],
  "the only unverified behavior is the season record template's link to the coaching draft",
);

test.section("the saved season");

const teamFile = readJSON(sim, teamFilePath);
const winter = teamFile.seasons?.["2026-winter"] ?? {};
test.assertEqual(teamFile.currentSeason, "2026-winter", "the new season is current");
test.assertDeepEqual(
  { label: winter.label, startDate: winter.startDate, endDate: winter.endDate },
  { label: "Winter Fixture", startDate: "2026-11-16", endDate: "2027-02-20" },
  "with the typed name, first day and last day",
);
test.assertDeepEqual(
  { recipients: winter.recipients, coaches: winter.coaches, ccStaff: winter.ccStaff },
  { recipients: { attendance: ["HC"], gameReport: ["HC"] }, coaches: { assistants: ["AC1"] }, ccStaff: ["HC", "AC1"] },
  "the recipients, coaches and team email CC typed",
);
test.assertEqual(winter.attendanceDraftID, "SIM-ATTENDANCE-FU", "the switch off keeps the team's roster draft");
const recordDraft = sim.findDraft(winter.seasonRecordDraftID ?? "");
test.assert(recordDraft?.content.startsWith("# Season Record: FU Winter Fixture") ?? false, "the season record draft exists, titled for the season");
test.assertEqual(teamFile.seasons?.["2026-fall"]?.games?.length, 1, "the previous season keeps its games");
test.assertDeepEqual(
  readJSON(sim, formLinksPath).terms?.["2026-winter"],
  { "varsity-score-report": "https://docs.google.com/forms/d/e/SIM-WINTER-SCORE" },
  "the score form link is cut to its base and shared for the winter term",
);

test.section("a new roster draft");

const newRosterSim = bvrSimulation({ "Start New Season": winterAnswers({ newRoster: true }) }, { files });
newRosterSim.run("Start New Season", "SIM-ATTENDANCE-FU");
const rosterID = readJSON(newRosterSim, teamFilePath).seasons?.["2026-winter"]?.attendanceDraftID;
test.assert(rosterID != undefined && rosterID != "SIM-ATTENDANCE-FU", "the switch on saves a new roster draft on the season");
test.assertEqual(newRosterSim.editor.uuid, rosterID, "and opens it");
test.assert(newRosterSim.findDraft("SIM-ATTENDANCE-FU") != undefined, "leaving the old roster draft in place");

test.section("the dry run");

const dryRunSim = bvrSimulation(
  { "Start New Season": winterAnswers({ newRoster: true }), "Start New Season: Dry Run": "done" },
  { files },
);
const teamFileBefore = dryRunSim.readFile(teamFilePath);
const formLinksBefore = dryRunSim.readFile(formLinksPath);
dryRunSim.run("Start New Season Dry Run", "SIM-ATTENDANCE-FU");

assertRecordedFlow(test, "bvr/start-new-season-dry-run", dryRunSim);
test.assertDeepEqual(
  [dryRunSim.readFile(teamFilePath) == teamFileBefore, dryRunSim.readFile(formLinksPath) == formLinksBefore],
  [true, true],
  "the dry run changes neither the team file nor the shared form links",
);
test.assertDeepEqual(
  dryRunSim.events.filter((event) => /^(file: write|editor: load)/.test(event)),
  [],
  "and writes no file and opens no draft",
);
test.assertEqual(dryRunSim.findDraft(winter.seasonRecordDraftID ?? "SIM-NONE"), undefined, "nor makes a season record draft");

test.summary();
