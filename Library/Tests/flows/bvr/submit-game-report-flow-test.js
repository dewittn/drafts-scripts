require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Submit Game Report in the simulator");

const teamFilePath = "/Library/Data/bvr/teams/fixture-us.json";
const formLinksPath = "/Library/Data/bvr/formLinks.json";
const reportUUID = "SIM-GAME-REPORT";
const formLink = "https://docs.google.com/forms/d/e/SIM-SCORE-FORM";
const secondFormLink = "https://docs.google.com/forms/d/e/SIM-SECOND-FORM";
const shortcutReply = { url: "shortcuts://x-callback-url/run-shortcut?name=Complete Game Day Tasks" };
const timeoutReply = { ...shortcutReply, status: "timeout" };

const textMessage = { type: "text", recipients: ["HC", "AD"], bodyText: "[[game_summary]]" };
const emailMessage = {
  type: "email",
  recipients: ["HC", "AD"],
  ccRecipients: ["ATT"],
  subjectLine: "[[team_abbr]] game report: [[game_description]]",
  bodyText: "[[game_summary]]\n\nHighlights: [[game_highlights]]",
};

const scoreForm = {
  title: "Sim score report",
  postData: false,
  fields: [
    { key: "teamName", title: "Team", entryID: 1001 },
    { key: "hcName", title: "Your Name", entryID: 1002 },
    { key: "googleFormDate", title: "Date of Contest", entryID: 1003 },
    { key: "opponent", title: "Opponent", entryID: 1004 },
    { key: "result", title: "Result", entryID: 1005 },
    { key: "fullScore", title: "Score", entryID: 1006 },
    { key: "highlights", title: "Highlights?", entryID: 1007 },
    { key: "comments", title: "Other/Comments", entryID: 1008 },
  ],
};
const secondForm = { title: "Sim second report", postData: false, fields: [{ key: "teamName", title: "Team", entryID: 2001 }] };

const recordedGame = {
  calOpponent: "Sample School",
  opponent: "Sample School",
  location: "Home",
  date: "2026-10-14T16:00:00",
  score: ["15", "11"],
  result: "Win",
  formattedDate: "10-14-2026",
  draftID: reportUUID,
  highlights: "",
  comments: "",
  recorded: true,
  appended: true,
  submitted: false,
};

const reportFixture = bvrSimFixture("game-report.md");
const summary = "Fixture US recorded a win at home against Sample School, with a score of 15 - 11 on 10-14-2026.";
const formURL = [
  `${formLink}/viewform?usp=pp_url`,
  "entry.1001=Fixture%20US",
  "entry.1002=Fixture%20Coach",
  "entry.1003=2026-10-14",
  "entry.1004=Sample%20School",
  "entry.1005=Win",
  "entry.1006=15%20-%2011",
  "entry.1007=Jamie%20Rivera%20scored%20four%20goals.",
  "entry.1008=The%20bus%20was%2020%20minutes%20late.",
].join("&");
const secondFormURL = `${secondFormLink}/viewform?usp=pp_url&entry.2001=Fixture%20US`;

const textSent = "text message: to 555-0100, 555-0101 (sent)";
const textCancelled = "text message: to 555-0100, 555-0101 (userCancelled)";
const formOpened = `url: ${formURL}`;
const shortcutRan = "shortcut: Complete Game Day Tasks (success; the script waits for Shortcuts to return)";
const shortcutTimedOut = "shortcut: Complete Game Day Tasks (timeout; the script waits for Shortcuts to return)";
const teamFileWrite = `file: write ${teamFilePath}`;

const stepsDone = (message, form, shortcut) => ({ message, form, shortcut });
const allDone = stepsDone(true, true, true);
const { stepLabels } = loadRepoYAML("bvr/ui.yaml").resubmitGameReport;
const tick = (...steps) => ({ button: "submit", fields: { steps: steps.map((step) => stepLabels[step]) } });

/**
 * @param {Record<string, any>} answers
 * @param {{ messages?: object[], forms?: string[], game?: Record<string, unknown>, season?: Record<string, unknown>, formLinks?: Record<string, string>, report?: string, replies?: SimReplies }} [setup]
 * @returns {DraftsSimulator}
 */
function submitSimulation(
  answers,
  { messages = [textMessage], forms = ["sim-score-report"], game = {}, season = {}, formLinks = { "sim-score-report": formLink }, report = reportFixture, replies = {} } = {},
) {
  const fixtureJSON = (name) => JSON.parse(bvrSimFixture(name));
  const teams = fixtureJSON("teams.json");
  Object.assign(teams.teamsData[0], { gameReport: { messages }, forms });
  const staff = fixtureJSON("staff.json");
  staff.people.AD = { name: "Fixture Director", email: "director@example.com", cell: "555-0101" };
  const links = fixtureJSON("form-links.json");
  Object.assign(links.terms["2026-fall"], formLinks);
  const seasonGames = [...fixtureJSON("fixture-us.json").seasons["2026-fall"].games, { ...recordedGame, ...game }];

  return bvrSimulation(answers, {
    now: new Date(2026, 9, 14, 19, 30),
    files: {
      ...bvrSimTeamFileWith({ games: seasonGames, ...season }),
      "/Library/Data/bvr/teams.json": teams,
      "/Library/Data/bvr/staff.json": staff,
      "/Library/Data/bvr/forms.json": { ...loadRepoYAML("bvr/forms.yaml"), "sim-score-report": scoreForm, "sim-second-report": secondForm },
      [formLinksPath]: links,
    },
    drafts: [{ uuid: reportUUID, content: report, tags: ["bvr/fixture/us"], isArchived: true }],
    replies: { callbacks: [shortcutReply], ...replies },
  });
}

function submitRun(sim) {
  const start = sim.events.length;
  sim.run("Submit Game Report", reportUUID);
  return sim.events.slice(start);
}

const savedGames = (sim) => JSON.parse(sim.readFile(teamFilePath) ?? "{}").seasons["2026-fall"].games;
const savedGame = (sim) => savedGames(sim)[1];
const sends = (events) => events.filter((event) => /^(text message|mail|url|shortcut):/.test(event));
const writes = (events) => events.filter((event) => event.startsWith("file: write") || event.startsWith("draft: update"));
const prompts = (events) => events.filter((event) => event.startsWith("prompt:"));

function assertRun(sim, events, { label, sent, steps, stepsRun }) {
  test.assertDeepEqual(sends(events), sent, `${label}: what goes out`);
  test.assertDeepEqual(savedGame(sim).submittedSteps, steps, `${label}: the steps saved as finished`);
  test.assertEqual(savedGame(sim).submitted, Object.values(steps).every(Boolean), `${label}: submitted only when all three steps are finished`);
  test.assertDeepEqual(writes(events), Array(stepsRun).fill(teamFileWrite), `${label}: the team file is saved after each of the ${stepsRun} steps that ran, and nothing else is written`);
}

function assertNothingSentOrSaved(sim, events, label, submitted = false, saved = []) {
  test.assertDeepEqual(sends(events), [], `${label}: no message, mail, form or shortcut goes out`);
  test.assertDeepEqual(writes(events), saved, `${label}: nothing is saved${saved.length == 0 ? "" : " but the error draft"}`);
  test.assertEqual(savedGame(sim).submitted, submitted, `${label}: the game's submitted flag is unchanged`);
}

const sim = submitSimulation({ "Google Form Submitted": "yes" });
const firstRun = submitRun(sim);

assertRecordedFlow(test, "bvr/submit-game-report", sim);
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.section("a first run, on a game saved before steps were tracked (submitted: false)");

const detailOf = (run, type) => run.entries.find((entry) => entry.type == type)?.detail;

assertRun(sim, firstRun, { label: "first run", sent: [textSent, formOpened, shortcutRan], stepsRun: 3, steps: allDone });
test.assertEqual(detailOf(sim, "text message")?.body, summary, "the text gives the game summary");
test.assertEqual(detailOf(sim, "shortcut")?.input, "(no text)", "Complete Game Day Tasks runs with no input");
test.assertDeepEqual(prompts(firstRun), ["prompt: Google Form Submitted"], "the only question is whether the form was submitted");
test.assert(firstRun.indexOf(teamFileWrite) < firstRun.indexOf(formOpened), "the sent text is saved before the form opens");

const saved = savedGame(sim);
test.assertDeepEqual(
  [saved.highlights, saved.comments, saved.draftID],
  ["Jamie Rivera scored four goals.", "The bus was 20 minutes late.", reportUUID],
  "the team file keeps the report's highlights and comments",
);
test.assertEqual(savedGames(sim).length, 2, "and replaces the game rather than adding one");
test.assertEqual(sim.findDraft("SIM-SEASON-RECORD").content, bvrSimFixture("season-record.md"), "the game is already appended, so the season record draft is left alone");
test.assertEqual(sim.findDraft(reportUUID).content, reportFixture, "the report draft is unchanged");

test.section("a cancelled text, sent on a second run");

const cancelledSim = submitSimulation({ "Google Form Submitted": "yes" }, { replies: { messages: [{ status: "userCancelled" }] } });
const cancelledRun = submitRun(cancelledSim);
assertRun(cancelledSim, cancelledRun, {
  label: "cancelling the Messages window",
  sent: [textCancelled, formOpened, shortcutRan],
  stepsRun: 3,
  steps: stepsDone(false, true, true),
});

const textLaterRun = submitRun(cancelledSim);
test.assertLines(
  textLaterRun,
  ["run: Submit Game Report", "message(info): Workspace is already loaded.", textSent, teamFileWrite, "script end: Submit Game Report"],
  "the second run sends only the text, with no question about resubmitting",
);
assertRun(cancelledSim, textLaterRun, { label: "the second run", sent: [textSent], stepsRun: 1, steps: allDone });

test.section("No to Google Form Submitted, then a second run");

const formNoSim = submitSimulation({ "Google Form Submitted": ["no", "yes"] });
const formNoRun = submitRun(formNoSim);
assertRun(formNoSim, formNoRun, { label: "answering No", sent: [textSent, formOpened, shortcutRan], stepsRun: 3, steps: stepsDone(true, false, true) });

const formAgainRun = submitRun(formNoSim);
assertRun(formNoSim, formAgainRun, { label: "the second run", sent: [formOpened], stepsRun: 1, steps: allDone });
test.assertDeepEqual(prompts(formAgainRun), ["prompt: Google Form Submitted"], "the second run reopens only the form and asks about it again");

const formCancelSim = submitSimulation({ "Google Form Submitted": { cancel: true } });
assertRun(formCancelSim, submitRun(formCancelSim), {
  label: "cancelling Google Form Submitted",
  sent: [textSent, formOpened, shortcutRan],
  stepsRun: 3,
  steps: stepsDone(true, false, true),
});

test.section("the shortcut times out, then a second run");

const timeoutSim = submitSimulation({ "Google Form Submitted": "yes" }, { replies: { callbacks: [timeoutReply, shortcutReply] } });
const timeoutRun = submitRun(timeoutSim);
assertRun(timeoutSim, timeoutRun, { label: "a timeout", sent: [textSent, formOpened, shortcutTimedOut], stepsRun: 3, steps: stepsDone(true, true, false) });

const shortcutAgainRun = submitRun(timeoutSim);
assertRun(timeoutSim, shortcutAgainRun, { label: "the second run", sent: [shortcutRan], stepsRun: 1, steps: allDone });
test.assertDeepEqual(prompts(shortcutAgainRun), [], "and asks nothing");

const cancelShortcutSim = submitSimulation({ "Google Form Submitted": "yes" }, { replies: { callbacks: [{ ...shortcutReply, status: "cancel" }] } });
assertRun(cancelShortcutSim, submitRun(cancelShortcutSim), {
  label: "a cancelled shortcut",
  sent: [textSent, formOpened, "shortcut: Complete Game Day Tasks (cancelled; the script waits for Shortcuts to return) [not verified in Drafts]"],
  stepsRun: 3,
  steps: stepsDone(true, true, false),
});

test.section("a fully submitted game");

const submittedGame = { submitted: true, submittedSteps: allDone };

const askSim = submitSimulation({ "Game Already Submitted": tick("message") }, { game: submittedGame });
const askRun = submitRun(askSim);
const askPrompt = askSim.entries.find((entry) => entry.type == "prompt")?.detail;
test.assertEqual(askPrompt?.title, "Game Already Submitted", "asks one question");
test.assertDeepEqual(
  askPrompt?.fields.map((field) => [field.type, field.allowMultiple, field.options, field.value]),
  [["select", true, [stepLabels.message, stepLabels.form, stepLabels.shortcut], []]],
  "with a check box for each step, none checked",
);
assertRun(askSim, askRun, { label: "checking the message", sent: [textSent], stepsRun: 1, steps: allDone });

const formOnlySim = submitSimulation({ "Game Already Submitted": tick("form"), "Google Form Submitted": "yes" }, { game: submittedGame });
assertRun(formOnlySim, submitRun(formOnlySim), { label: "checking the form", sent: [formOpened], stepsRun: 1, steps: allDone });

const shortcutOnlySim = submitSimulation({ "Game Already Submitted": tick("shortcut") }, { game: submittedGame });
assertRun(shortcutOnlySim, submitRun(shortcutOnlySim), { label: "checking the shortcut", sent: [shortcutRan], stepsRun: 1, steps: allDone });

const resendCancelledSim = submitSimulation({ "Game Already Submitted": tick("message") }, { game: submittedGame, replies: { messages: [{ status: "userCancelled" }] } });
assertRun(resendCancelledSim, submitRun(resendCancelledSim), {
  label: "a resent text that is cancelled",
  sent: [textCancelled],
  stepsRun: 1,
  steps: allDone,
});

const noneTickedSim = submitSimulation({ "Game Already Submitted": tick() }, { game: submittedGame });
const noneTickedRun = submitRun(noneTickedSim);
test.assertLines(
  noneTickedRun,
  ["run: Submit Game Report", "workspace: BVR", "prompt: Game Already Submitted", "script end: Submit Game Report"],
  "nothing checked: nothing runs",
);
assertNothingSentOrSaved(noneTickedSim, noneTickedRun, "nothing checked", true);

const askCancelSim = submitSimulation({ "Game Already Submitted": { cancel: true } }, { game: submittedGame });
assertNothingSentOrSaved(askCancelSim, submitRun(askCancelSim), "cancelling the question", true);

test.section("a game saved before steps were tracked, as submitted: true");

const oldFormatSim = submitSimulation({ "Game Already Submitted": tick("shortcut") }, { game: { submitted: true } });
const oldFormatRun = submitRun(oldFormatSim);
test.assertDeepEqual(prompts(oldFormatRun), ["prompt: Game Already Submitted"], "reads as fully submitted, so it asks which steps to do again");
assertRun(oldFormatSim, oldFormatRun, { label: "an old submitted game", sent: [shortcutRan], stepsRun: 1, steps: allDone });

const noFlagSim = submitSimulation({ "Google Form Submitted": "yes" }, { game: { submitted: undefined } });
assertRun(noFlagSim, submitRun(noFlagSim), { label: "an old game with no submitted flag", sent: [textSent, formOpened, shortcutRan], stepsRun: 3, steps: allDone });

test.section("a team that sends its report by email");

const emailSim = submitSimulation({ "Google Form Submitted": "yes" }, { messages: [emailMessage] });
const emailRun = submitRun(emailSim);
test.assertLines(
  emailSim.transcript.slice(2, 8),
  [
    "mail: to coach@example.com, director@example.com (sent)",
    "    cc: attendance@example.com",
    "    subject: FU game report: Home vs Sample School (10-14-2026)",
    `    body: ${summary}`,
    "",
    "          Highlights: Jamie Rivera scored four goals.",
  ],
  "the email goes to the staff's addresses with the CC staff, the subject and the body",
);
assertRun(emailSim, emailRun, {
  label: "an email team",
  sent: ["mail: to coach@example.com, director@example.com (sent)", formOpened, shortcutRan],
  stepsRun: 3,
  steps: allDone,
});

const emailCancelSim = submitSimulation({ "Google Form Submitted": "yes" }, { messages: [emailMessage], replies: { mail: [{ status: "userCancelled" }] } });
assertRun(emailCancelSim, submitRun(emailCancelSim), {
  label: "cancelling the Mail window",
  sent: ["mail: to coach@example.com, director@example.com (userCancelled)", formOpened, shortcutRan],
  stepsRun: 3,
  steps: stepsDone(false, true, true),
});

test.section("the season's own recipients");

const seasonListSim = submitSimulation({ "Google Form Submitted": "yes" }, { season: { recipients: { gameReport: ["AD"] } } });
assertRun(seasonListSim, submitRun(seasonListSim), {
  label: "the season's game report list (Edit Season) replaces the message's recipients",
  sent: ["text message: to 555-0101 (sent)", formOpened, shortcutRan],
  stepsRun: 3,
  steps: allDone,
});

test.section("several messages");

const twoTextsSim = submitSimulation(
  { "Google Form Submitted": "yes" },
  { messages: [textMessage, { type: "text", recipients: ["AD"], bodyText: "[[game_summary]]" }], replies: { messages: [{ to: "555-0101", status: "sent" }, { status: "userCancelled" }] } },
);
assertRun(twoTextsSim, submitRun(twoTextsSim), {
  label: "one of two texts cancelled",
  sent: [textSent, "text message: to 555-0101 (userCancelled)", formOpened, shortcutRan],
  stepsRun: 3,
  steps: stepsDone(false, true, true),
});
assertRun(twoTextsSim, submitRun(twoTextsSim), {
  label: "the second run sends both texts again, since the step is the messages together",
  sent: [textSent, "text message: to 555-0101 (sent)"],
  stepsRun: 1,
  steps: allDone,
});

const emptySim = submitSimulation(
  { "Google Form Submitted": "yes" },
  {
    messages: [textMessage, { type: "text", recipients: ["AD"], bodyText: "[[game_highlights]]" }],
    report: reportFixture.replace("Jamie Rivera scored four goals.\n", ""),
  },
);
assertRun(emptySim, submitRun(emptySim), {
  label: "a message that renders empty is skipped and the step still finishes",
  sent: [textSent, formOpened.replace("entry.1007=Jamie%20Rivera%20scored%20four%20goals.", "entry.1007="), shortcutRan],
  stepsRun: 3,
  steps: allDone,
});

const noMessagesSim = submitSimulation({ "Google Form Submitted": "yes" }, { messages: [] });
assertRun(noMessagesSim, submitRun(noMessagesSim), {
  label: "a team with no message has nothing to send, so the step finishes",
  sent: [formOpened, shortcutRan],
  steps: allDone,
  stepsRun: 3,
});

test.section("several forms");

const twoFormsSim = submitSimulation(
  { "Google Form Submitted": ["yes", "no", "yes", "yes"] },
  { forms: ["sim-score-report", "sim-second-report"], formLinks: { "sim-score-report": formLink, "sim-second-report": secondFormLink } },
);
assertRun(twoFormsSim, submitRun(twoFormsSim), {
  label: "No to one of two forms",
  sent: [textSent, formOpened, `url: ${secondFormURL}`, shortcutRan],
  steps: stepsDone(true, false, true),
  stepsRun: 3,
});
assertRun(twoFormsSim, submitRun(twoFormsSim), {
  label: "the second run reopens both forms",
  sent: [formOpened, `url: ${secondFormURL}`],
  steps: allDone,
  stepsRun: 1,
});

test.section("run from a draft that is not a game report");

const notReportSim = submitSimulation({});
notReportSim.run("Submit Game Report", "SIM-ATTENDANCE-FU");
test.assertLines(
  notReportSim.events,
  [
    "run: Submit Game Report",
    "workspace: BVR",
    "clipboard: gameReportDraft could not be found | - draftID: undefined",
    "message(error): gameReportDraft could not be found",
    "draft: update Error in Submit Game Report",
    "queue: Open Error Draft",
    "script end: Submit Game Report",
    "run: Open Error Draft",
    "editor: load Error in Submit Game Report",
    "editor: activate",
    "script end: Open Error Draft",
  ],
  "says the report could not be found, before any prompt, and copies the error",
);
assertNothingSentOrSaved(notReportSim, notReportSim.events, "not a report", false, ["draft: update Error in Submit Game Report"]);

test.section("a message set up wrong");

const { subjectLine: _subjectLine, ...noSubject } = emailMessage;
const setupSim = submitSimulation({}, { messages: [textMessage, noSubject] });
const setupRun = submitRun(setupSim);
test.assertLines(
  setupRun,
  [
    "run: Submit Game Report",
    "workspace: BVR",
    "clipboard: Fixture US's game report message 2 is an email with no subjectLine. Fix it in teams.yaml or the team's level file.",
    "message(error): Fixture US's game report message 2 is an email with no subjectLine. Fix it in teams.yaml or the team's level file.",
    "draft: update Error in Submit Game Report",
    "queue: Open Error Draft",
    "script end: Submit Game Report",
    "run: Open Error Draft",
    "editor: load Error in Submit Game Report",
    "editor: activate",
    "script end: Open Error Draft",
  ],
  "names the message to fix",
);
assertNothingSentOrSaved(setupSim, setupRun, "a message set up wrong", false, ["draft: update Error in Submit Game Report"]);

const setupLaterSim = submitSimulation({ "Google Form Submitted": "yes" }, { messages: [textMessage, noSubject], game: { submittedSteps: stepsDone(true, false, true) } });
assertRun(setupLaterSim, submitRun(setupLaterSim), {
  label: "with the message step already finished, a broken message does not stop the form",
  sent: [formOpened],
  stepsRun: 1,
  steps: allDone,
});

test.section("no form link for the season");

const linkPrompt = "Sim score report form";
const blankLink = { [linkPrompt]: { button: "save", fields: { url: "" } } };
const pastedLink = { [linkPrompt]: { button: "save", fields: { url: `${formLink}/viewform?usp=sf_link` } } };

const skipSim = submitSimulation({ [linkPrompt]: [blankLink[linkPrompt], pastedLink[linkPrompt]], "Google Form Submitted": "yes" }, { formLinks: {} });
const skipRun = submitRun(skipSim);
test.assertLines(
  skipRun,
  [
    "run: Submit Game Report",
    "workspace: BVR",
    `prompt: ${linkPrompt}`,
    "message(info): No Sim score report link for this season, so it was not submitted.",
    textSent,
    teamFileWrite,
    teamFileWrite,
    shortcutRan,
    teamFileWrite,
    "script end: Submit Game Report",
  ],
  "leaving the link blank skips the form, and the message and shortcut still go",
);
assertRun(skipSim, skipRun, { label: "a blank link", sent: [textSent, shortcutRan], steps: stepsDone(true, false, true), stepsRun: 3 });

const pasteRun = submitRun(skipSim);
test.assertDeepEqual(
  writes(pasteRun),
  [`file: write ${formLinksPath}`, teamFileWrite],
  "the second run asks for the link again, saves it for the term, then the team file",
);
test.assert(pasteRun.indexOf(`file: write ${formLinksPath}`) < pasteRun.indexOf(formOpened), "the link is saved before the form opens");
test.assertEqual(JSON.parse(skipSim.readFile(formLinksPath) ?? "{}").terms["2026-fall"]["sim-score-report"], formLink, "as the form's base link");
test.assertDeepEqual(sends(pasteRun), [formOpened], "and only the form opens");
test.assertDeepEqual(savedGame(skipSim).submittedSteps, allDone, "which finishes the game");

test.summary();
