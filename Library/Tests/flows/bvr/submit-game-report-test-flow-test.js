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
const { summary } = testUI;
const { stepLabels } = loadRepoYAML("bvr/ui.yaml").resubmitGameReport;
const tick = (...steps) => ({ button: "submit", fields: { steps: steps.map((step) => stepLabels[step]) } });

/**
 * @param {Record<string, any>} answers
 * @param {{ replies?: SimReplies, headCoachCell?: string, textTo?: string[] }} [setup]
 * @returns {DraftsSimulator}
 */
function testSimulation(answers, { replies = {}, headCoachCell = "555-0100", textTo = textMessage.recipients } = {}) {
  const fixtureJSON = (name) => JSON.parse(bvrSimFixture(name));
  const teams = fixtureJSON("teams.json");
  Object.assign(teams.teamsData[0], { gameReport: { messages: [{ ...textMessage, recipients: textTo }, emailMessage] }, forms: ["sim-score-report"] });
  const staff = fixtureJSON("staff.json");
  staff.people.AD = { name: "Fixture Director", email: "director@example.com", cell: "555-0101" };
  staff.people.HC.cell = headCoachCell;
  const links = fixtureJSON("form-links.json");
  Object.assign(links.terms["2026-fall"], { "sim-score-report": formLink });

  return bvrSimulation({ [summary.menuTitle]: "Done", ...answers }, {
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
const lastSummary = (sim) => sim.entries.filter((entry) => entry.type == "prompt" && entry.detail?.title == summary.menuTitle).at(-1)?.detail?.message.split("\n");

function testRun(sim, uuid) {
  const start = sim.events.length;
  sim.run("Submit Game Report Test", uuid);
  return sim.events.slice(start);
}

function assertTrashedAndOpen(sim, label) {
  const reportID = testGame(sim)?.draftID;
  test.assertDeepEqual([sim.findDraft(reportID)?.isTrashed, sim.editor.uuid], [true, reportID], `${label}: the report ends in the trash, open in the editor`);
}

const stepsDone = (message, form, shortcut) => ({ message, form, shortcut });
const textToCoach = "text message: to 555-0100 (sent)";
const mailToCoach = "mail: to coach@example.com (sent)";
const formOpened = `url: ${formLink}/viewform?usp=pp_url&entry.1004=TEST%20-%20do%20not%20submit&entry.1006=2%20-%201`;
const shortcutRan = "shortcut: Complete Game Day Tasks (success; the script waits for Shortcuts to return)";
const outcome = (step, done) => summary.steps[step][done ? "done" : "notDone"];

test.section("a run from a draft that is not the test report makes a fresh test game and sends only to the head coach");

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
  [1, false, true, true],
  "and is flagged red and tagged test, with the team's tag so a run from it finds the team, and trashing it took it out of the archive",
);
assertTrashedAndOpen(sim, "first run");
test.assertDeepEqual(sends(firstRun), [textToCoach, mailToCoach, formOpened, shortcutRan], "the text and the email go only to the head coach, the form opens prefilled without submitting, the shortcut runs");
test.assertDeepEqual(sim.entries.find((entry) => entry.type == "mail")?.detail?.cc, [], "the email has no CC");
test.assertDeepEqual(prompts(firstRun), ["prompt: Google Form Submitted", `prompt: ${summary.menuTitle}`], "the only questions are the real Google Form Submitted prompt and the summary");
test.assertDeepEqual(
  lastSummary(sim),
  [summary.newGame, outcome("message", true), outcome("form", true), outcome("shortcut", true), summary.next],
  "the summary says it is a new test game, lists each step's outcome and says how to continue or start over",
);
test.assertDeepEqual(
  [testGame(sim)?.opponent, testGame(sim)?.location, testGame(sim)?.score, testGame(sim)?.result, testGame(sim)?.submittedSteps],
  ["TEST - do not submit", "Home", ["2", "1"], "Win", stepsDone(true, true, true)],
  "the test game is saved in its own file with every step finished",
);
test.assertEqual(sim.readFile(teamFilePath), teamFileBefore, "the team file is unchanged byte for byte");
test.assertDeepEqual(sim.findDraft("SIM-SEASON-RECORD"), seasonRecordBefore, "and so is the season record draft");
const reportTitle = report?.content.split("\n")[0].replace("# ", "");
test.assertDeepEqual(
  writes(firstRun),
  [`draft: update ${reportTitle}`, ...Array(4).fill(`file: write ${testFilePath}`), `draft: update ${reportTitle}`],
  "the only writes are the new report, the test file (once when the game is made and once after each step) and the report going to the trash",
);

test.section("a run from the trashed report continues its game: a cancelled text comes back alone");

const cancelSim = testSimulation({ "Google Form Submitted": "yes" }, { replies: { messages: [{ status: "userCancelled" }] } });
testRun(cancelSim, "SIM-ATTENDANCE-FU");
test.assertDeepEqual(testGame(cancelSim)?.submittedSteps, stepsDone(false, true, true), "cancelling the text leaves the message step unfinished");
test.assertDeepEqual(lastSummary(cancelSim)?.slice(1, 4), [outcome("message", false), outcome("form", true), outcome("shortcut", true)], "and the summary says the messages were not sent");
assertTrashedAndOpen(cancelSim, "after the cancelled text");
const cancelReportID = testGame(cancelSim)?.draftID;
const textAgainRun = testRun(cancelSim, cancelReportID);
test.assertDeepEqual(sends(textAgainRun), [textToCoach, mailToCoach], "the next run, from the trashed report, sends only the messages");
test.assertDeepEqual(prompts(textAgainRun), [`prompt: ${summary.menuTitle}`], "with no prompt before the summary");
test.assertEqual(testGame(cancelSim)?.draftID, cancelReportID, "on the same test game");
test.assertDeepEqual(testGame(cancelSim)?.submittedSteps, stepsDone(true, true, true), "which is now fully submitted");
test.assertDeepEqual(
  lastSummary(cancelSim),
  [summary.continuedGame, "Done before this run: Google Form, Complete Game Day Tasks.", outcome("message", true), summary.next],
  "the summary names the steps done before and the one this run did",
);
assertTrashedAndOpen(cancelSim, "after the continued run");
test.assertDeepEqual(writes(textAgainRun), [`file: write ${testFilePath}`, `draft: update ${reportTitle}`], "the run saves the test game and the report, which stays in the trash, with nothing written back over it");

test.section("No at Google Form Submitted brings back only the form");

const formNoSim = testSimulation({ "Google Form Submitted": ["no", "yes"] });
testRun(formNoSim, "SIM-ATTENDANCE-FU");
test.assertDeepEqual(testGame(formNoSim)?.submittedSteps, stepsDone(true, false, true), "No leaves the form unfinished");
test.assertEqual(lastSummary(formNoSim)?.[2], outcome("form", false), "and the summary says so");
const formAgainRun = testRun(formNoSim, testGame(formNoSim)?.draftID);
test.assertDeepEqual(sends(formAgainRun), [formOpened], "the next run, from the trashed report, opens only the form");
test.assertDeepEqual(prompts(formAgainRun), ["prompt: Google Form Submitted", `prompt: ${summary.menuTitle}`], "and asks about it again");
test.assertEqual(lastSummary(formNoSim)?.[2], outcome("form", true), "then reports the Yes");

test.section("a fully submitted test game");

const askRun = testRun(sim, reportID);
const askPrompt = sim.entries.filter((entry) => entry.type == "prompt" && entry.detail?.title == "Game Already Submitted").at(-1)?.detail;
test.assertDeepEqual(prompts(askRun), ["prompt: Game Already Submitted", `prompt: ${summary.menuTitle}`], "asks which steps to do again");
test.assertDeepEqual(
  askPrompt?.fields.map((field) => [field.type, field.allowMultiple, field.options, field.value]),
  [["select", true, [stepLabels.message, stepLabels.form, stepLabels.shortcut], []]],
  "with three check boxes, none checked",
);
test.assertEqual(lastSummary(sim)?.[2], summary.stopped, "nothing checked runs nothing, and the summary says it stopped");
assertTrashedAndOpen(sim, "after nothing was checked");

const tickSim = testSimulation({ "Google Form Submitted": "yes", "Game Already Submitted": tick("shortcut") });
testRun(tickSim, "SIM-ATTENDANCE-FU");
test.assertDeepEqual(sends(testRun(tickSim, testGame(tickSim)?.draftID)), [shortcutRan], "only the checked step runs");
test.assertEqual(lastSummary(tickSim)?.[2], summary.repeated, "and the summary says only the checked steps ran again");

test.section("a stop before any step still trashes the report");

const noCellSim = testSimulation({}, { headCoachCell: "", textTo: ["AD"] });
const noCellRun = testRun(noCellSim, "SIM-ATTENDANCE-FU");
test.assertDeepEqual(sends(noCellRun), [], "a head coach with no cell sends nothing");
test.assert(noCellRun.some((event) => event.startsWith("message(error): The head coach (HC) has no cell")), "the error says why");
test.assertDeepEqual(lastSummary(noCellSim), [summary.newGame, summary.stopped, summary.next], "and the summary says the run stopped, without repeating it");
test.assertEqual(noCellSim.findDraft(testGame(noCellSim)?.draftID)?.isTrashed, true, "after the stop: the report ends in the trash");
test.assertEqual(noCellSim.editor.title, "Error in Submit Game Report Test", "and the error draft, opened after the run, is what is left in the editor");

test.section("a run from any other draft starts over");

const freshRun = testRun(sim, "SIM-ATTENDANCE-FU");
const freshID = testGame(sim)?.draftID;
test.assert(freshID != undefined && freshID != reportID, "a new report draft is made, though the old one is still in the trash");
assertTrashedAndOpen(sim, "fresh run");
test.assertDeepEqual(prompts(freshRun), ["prompt: Google Form Submitted", `prompt: ${summary.menuTitle}`], "the fresh game runs every step, with no resubmit question");
test.assertDeepEqual(sends(freshRun), [textToCoach, mailToCoach, formOpened, shortcutRan], "and sends only to the head coach again");
test.assertEqual(lastSummary(sim)?.[0], summary.newGame, "and the summary says it is a new test game");
test.assertEqual(sim.readFile(teamFilePath), teamFileBefore, "the team file is still unchanged byte for byte");
test.assertDeepEqual(sim.findDraft("SIM-SEASON-RECORD"), seasonRecordBefore, "and so is the season record draft");

test.summary();
