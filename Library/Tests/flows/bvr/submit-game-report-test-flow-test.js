require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Submit Game Report Test in the simulator");

const teamFilePath = "/Library/Data/bvr/teams/fixture-us.json";
const testFilePath = "/Library/Data/bvr/tests/game-report-test.json";
const formLink = "https://docs.google.com/forms/d/e/SIM-SCORE-FORM";
const shortcutReply = { url: "shortcuts://x-callback-url/run-shortcut?name=Complete Game Day Tasks", repeat: true };

const textMessage = { type: "text", recipients: ["HC", "AD"], bodyText: "[[game_summary]]" };
const emailMessage = { type: "email", recipients: ["AD"], ccRecipients: ["ATT"], subjectLine: "[[team_abbr]] game report", bodyText: "[[game_summary]]" };
const scoreForm = {
  title: "Sim score report",
  postData: true,
  fields: [
    { key: "opponent", title: "Opponent", entryID: 1004 },
    { key: "fullScore", title: "Score", entryID: 1006 },
  ],
};

const testUI = loadRepoYAML("bvr/ui.yaml").gameReportTest;
const { stepLabels } = loadRepoYAML("bvr/ui.yaml").resubmitGameReport;
const tick = (...steps) => ({ button: "submit", fields: { steps: steps.map((step) => stepLabels[step]) } });

/**
 * @param {Record<string, any>} answers
 * @param {{ replies?: SimReplies }} [setup]
 * @returns {DraftsSimulator}
 */
function testSimulation(answers, { replies = {} } = {}) {
  const fixtureJSON = (name) => JSON.parse(bvrSimFixture(name));
  const teams = fixtureJSON("teams.json");
  Object.assign(teams.teamsData[0], { gameReport: { messages: [textMessage, emailMessage] }, forms: ["sim-score-report"] });
  const staff = fixtureJSON("staff.json");
  staff.people.AD = { name: "Fixture Director", email: "director@example.com", cell: "555-0101" };
  const links = fixtureJSON("form-links.json");
  Object.assign(links.terms["2026-fall"], { "sim-score-report": formLink });

  return bvrSimulation(answers, {
    files: {
      "/Library/Data/bvr/teams.json": teams,
      "/Library/Data/bvr/staff.json": staff,
      "/Library/Data/bvr/forms.json": { ...loadRepoYAML("bvr/forms.yaml"), "sim-score-report": scoreForm },
      "/Library/Data/bvr/formLinks.json": links,
    },
    replies: { callbacks: [shortcutReply], ...replies },
  });
}

const testFile = (sim) => JSON.parse(sim.readFile(testFilePath) ?? "{}");
const testGame = (sim) => testFile(sim).games?.["fixture-us"];
const sends = (events) => events.filter((event) => /^(text message|mail|url|shortcut):/.test(event));
const prompts = (events) => events.filter((event) => event.startsWith("prompt:"));
const writes = (events) => events.filter((event) => /^(file: write|draft: update|write back)/.test(event));

function testRun(sim, uuid) {
  const start = sim.events.length;
  sim.run("Submit Game Report Test", uuid);
  return sim.events.slice(start);
}

const stepsDone = (message, form, shortcut) => ({ message, form, shortcut });
const textToCoach = "text message: to 555-0100 (sent)";
const mailToCoach = "mail: to coach@example.com (sent)";
const formOpened = `url: ${formLink}/viewform?usp=pp_url&entry.1004=TEST%20-%20do%20not%20submit&entry.1006=2%20-%201`;
const shortcutRan = "shortcut: Complete Game Day Tasks (success; the script waits for Shortcuts to return)";

test.section("a first run makes the test game and its report, and sends only to the head coach");

const sim = testSimulation({ "Google Form Submitted": "yes", "Game Already Submitted": tick() });
const teamFileBefore = sim.readFile(teamFilePath);
const seasonRecordBefore = sim.findDraft("SIM-SEASON-RECORD");
const firstRun = testRun(sim, "SIM-ATTENDANCE-FU");

assertRecordedFlow(test, "bvr/submit-game-report-test", sim);
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

const reportID = testGame(sim)?.draftID;
const report = sim.findDraft(reportID);
test.assertEqual(report?.content.split("\n")[0], "# Game Report: FU vs TEST - do not submit (10-14-2026)", "the report is made from the team's game report template");
test.assertDeepEqual(
  [report?.flagType, report?.isArchived, testUI.mark.tags.every((tag) => report?.tags.includes(tag)), report?.tags.includes("bvr/fixture/us")],
  [1, true, true, true],
  "and is flagged red, archived and tagged test, with the team's tag so a run from it finds the team",
);
test.assertEqual(sim.editor.uuid, reportID, "the new report is open in the editor");
test.assert(firstRun.includes(`message(info): ${testUI.messages.created}`), "one message says how to reset the test");
test.assertDeepEqual(sends(firstRun), [textToCoach, mailToCoach, formOpened, shortcutRan], "the text and the email go only to the head coach, the form opens prefilled without submitting, the shortcut runs");
test.assertDeepEqual(sim.entries.find((entry) => entry.type == "mail")?.detail?.cc, [], "the email has no CC");
test.assertDeepEqual(prompts(firstRun), ["prompt: Google Form Submitted"], "the only question is the real Google Form Submitted prompt");
test.assertDeepEqual(
  [testGame(sim)?.opponent, testGame(sim)?.location, testGame(sim)?.score, testGame(sim)?.result, testGame(sim)?.submittedSteps],
  ["TEST - do not submit", "Home", ["2", "1"], "Win", stepsDone(true, true, true)],
  "the test game is saved in its own file with every step finished",
);
test.assertEqual(sim.readFile(teamFilePath), teamFileBefore, "the team file is unchanged byte for byte");
test.assertDeepEqual(sim.findDraft("SIM-SEASON-RECORD"), seasonRecordBefore, "and so is the season record draft");
test.assertDeepEqual(
  writes(firstRun),
  [`draft: update ${report?.content.split("\n")[0].replace("# ", "")}`, `file: write ${testFilePath}`, `file: write ${testFilePath}`, `file: write ${testFilePath}`, `file: write ${testFilePath}`],
  "the only writes are the new report and the test file, once when the game is made and once after each step",
);

test.section("a cancelled text comes back alone on the next run");

const cancelSim = testSimulation({ "Google Form Submitted": "yes" }, { replies: { messages: [{ status: "userCancelled" }] } });
testRun(cancelSim, "SIM-ATTENDANCE-FU");
test.assertDeepEqual(testGame(cancelSim)?.submittedSteps, stepsDone(false, true, true), "cancelling the text leaves the message step unfinished");
const cancelReportID = testGame(cancelSim)?.draftID;
const textAgainRun = testRun(cancelSim, cancelReportID);
test.assertDeepEqual(sends(textAgainRun), [textToCoach, mailToCoach], "the next run, from the report, sends only the messages");
test.assertDeepEqual(prompts(textAgainRun), [], "with no prompt first");
test.assertEqual(testGame(cancelSim)?.draftID, cancelReportID, "on the same test game");
test.assertDeepEqual(testGame(cancelSim)?.submittedSteps, stepsDone(true, true, true), "which is now fully submitted");

test.section("No at Google Form Submitted brings back only the form");

const formNoSim = testSimulation({ "Google Form Submitted": ["no", "yes"] });
testRun(formNoSim, "SIM-ATTENDANCE-FU");
test.assertDeepEqual(testGame(formNoSim)?.submittedSteps, stepsDone(true, false, true), "No leaves the form unfinished");
const formAgainRun = testRun(formNoSim, testGame(formNoSim)?.draftID);
test.assertDeepEqual(sends(formAgainRun), [formOpened], "the next run opens only the form");
test.assertDeepEqual(prompts(formAgainRun), ["prompt: Google Form Submitted"], "and asks about it again");

test.section("a fully submitted test game");

const askRun = testRun(sim, reportID);
const askPrompt = sim.entries.filter((entry) => entry.type == "prompt").at(-1)?.detail;
test.assertDeepEqual(prompts(askRun), ["prompt: Game Already Submitted"], "asks which steps to do again");
test.assertDeepEqual(
  askPrompt?.fields.map((field) => [field.type, field.allowMultiple, field.options, field.value]),
  [["select", true, [stepLabels.message, stepLabels.form, stepLabels.shortcut], []]],
  "with three check boxes, none checked",
);

const tickSim = testSimulation({ "Google Form Submitted": "yes", "Game Already Submitted": tick("shortcut") });
testRun(tickSim, "SIM-ATTENDANCE-FU");
test.assertDeepEqual(sends(testRun(tickSim, testGame(tickSim)?.draftID)), [shortcutRan], "only the checked step runs");

test.section("trashing the report starts a fresh test");

const trashed = sim.findDraft(reportID);
sim.addDraft({ ...trashed, isTrashed: true });
const freshRun = testRun(sim, "SIM-ATTENDANCE-FU");
const freshID = testGame(sim)?.draftID;
test.assert(freshID != undefined && freshID != reportID, "a new report draft is made");
test.assertEqual(sim.editor.uuid, freshID, "and opened");
test.assertDeepEqual(prompts(freshRun), ["prompt: Google Form Submitted"], "the fresh game runs every step, with no resubmit question");
test.assertDeepEqual(sends(freshRun), [textToCoach, mailToCoach, formOpened, shortcutRan], "and sends only to the head coach again");
test.assertEqual(sim.readFile(teamFilePath), teamFileBefore, "the team file is still unchanged");

test.summary();
