require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Submit Game Report in the simulator");

const teamFilePath = "/Library/Data/bvr/teams/fixture-us.json";
const formLinksPath = "/Library/Data/bvr/formLinks.json";
const reportUUID = "SIM-GAME-REPORT";
const formLink = "https://docs.google.com/forms/d/e/SIM-SCORE-FORM";
const shortcutReply = { url: "shortcuts://x-callback-url/run-shortcut?name=Complete Game Day Tasks" };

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
const shortcutEvent = "shortcut: Complete Game Day Tasks (success; the script waits for Shortcuts to return) [not verified in Drafts]";

/**
 * @param {Record<string, any>} answers
 * @param {{ messages?: object[], game?: Record<string, unknown>, season?: Record<string, unknown>, formLinks?: Record<string, string>, report?: string, replies?: SimReplies }} [setup]
 * @returns {DraftsSimulator}
 */
function submitSimulation(
  answers,
  { messages = [textMessage], game = {}, season = {}, formLinks = { "sim-score-report": formLink }, report = reportFixture, replies = {} } = {},
) {
  const fixtureJSON = (name) => JSON.parse(bvrSimFixture(name));
  const teams = fixtureJSON("teams.json");
  Object.assign(teams.teamsData[0], { gameReport: { messages }, forms: ["sim-score-report"] });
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
      "/Library/Data/bvr/forms.json": { ...loadRepoYAML("bvr/forms.yaml"), "sim-score-report": scoreForm },
      [formLinksPath]: links,
    },
    drafts: [{ uuid: reportUUID, content: report, tags: ["bvr/fixture/us"], isArchived: true }],
    replies: { callbacks: [shortcutReply], ...replies },
  });
}

const savedGames = (run) => JSON.parse(run.readFile(teamFilePath) ?? "{}").seasons["2026-fall"].games;
const savedGame = (run) => savedGames(run)[1];
const sends = (run) => run.events.filter((event) => /^(text message|mail|url|shortcut):/.test(event));
const writes = (run) => run.events.filter((event) => event.startsWith("file: write") || event.startsWith("draft: update"));

function assertNothingSentOrSaved(run, label, submitted = false) {
  test.assertDeepEqual(sends(run), [], `${label}: no message, mail, form or shortcut goes out`);
  test.assertDeepEqual(writes(run), [], `${label}: nothing is saved`);
  test.assertEqual(savedGame(run).submitted, submitted, `${label}: the game's submitted flag is unchanged`);
}

const sim = submitSimulation({ "Google Form Submitted": "yes" });
sim.run("Submit Game Report", reportUUID);

assertRecordedFlow(test, "bvr/submit-game-report", sim);

test.section("what was sent");

const detailOf = (run, type) => run.entries.find((entry) => entry.type == type)?.detail;

test.assertEqual(detailOf(sim, "text message")?.body, summary, "the text gives the game summary");
test.assert(sim.events.includes("text message: to 555-0100, 555-0101 (sent)"), "to the cell numbers of the message's staff");
test.assert(sim.events.includes(`url: ${formURL}`), "the score form opens prefilled, with the highlights and comments typed in the report");
test.assertEqual(detailOf(sim, "shortcut")?.input, "(no text)", "Complete Game Day Tasks runs with no input");
test.assertDeepEqual(sim.unverified, [shortcutEvent], "only the shortcut's wait relies on Drafts behavior not verified in the app");

test.section("what was saved");

const saved = savedGame(sim);
test.assertDeepEqual(
  [saved.submitted, saved.highlights, saved.comments, saved.draftID],
  [true, "Jamie Rivera scored four goals.", "The bus was 20 minutes late.", reportUUID],
  "the team file marks the game submitted, with the report's highlights and comments",
);
test.assertEqual(savedGames(sim).length, 2, "and replaces the game rather than adding one");
test.assertEqual(sim.findDraft("SIM-SEASON-RECORD").content, bvrSimFixture("season-record.md"), "the game is already appended, so the season record draft is left alone");
test.assertEqual(sim.findDraft(reportUUID).content, reportFixture, "the report draft is unchanged");
test.assertDeepEqual(writes(sim), [`file: write ${teamFilePath}`], "the team file is the only thing written");

test.section("answering No to Google Form Submitted");

const formNoSim = submitSimulation({ "Google Form Submitted": "no" });
formNoSim.run("Submit Game Report", reportUUID);
test.assertDeepEqual(sends(formNoSim), sends(sim), "sends the same as answering Yes");
test.assertEqual(savedGame(formNoSim).submitted, true, "and still marks the game submitted: the answer is not read");

test.section("a team that sends its report by email");

const emailSim = submitSimulation({ "Google Form Submitted": "yes" }, { messages: [emailMessage] });
emailSim.run("Submit Game Report", reportUUID);
test.assertLines(
  emailSim.transcript.slice(2, 9),
  [
    "mail: to coach@example.com, director@example.com (sent)",
    "    cc: attendance@example.com",
    "    subject: FU game report: Home vs Sample School (10-14-2026)",
    `    body: ${summary}`,
    "",
    "          Highlights: Jamie Rivera scored four goals.",
    `url: ${formURL}`,
  ],
  "the email goes to the staff's addresses with the CC staff, the subject and the body, before the form",
);
test.assertEqual(emailSim.events.filter((event) => event.startsWith("text message:")).length, 0, "and no text is sent");
test.assertEqual(savedGame(emailSim).submitted, true, "the game is marked submitted");

test.section("the season's own recipients");

const seasonListSim = submitSimulation({ "Google Form Submitted": "yes" }, { season: { recipients: { gameReport: ["AD"] } } });
seasonListSim.run("Submit Game Report", reportUUID);
test.assert(
  seasonListSim.events.includes("text message: to 555-0101 (sent)"),
  "the season's game report list (Edit Season) replaces the message's recipients",
);

test.section("already submitted");

const declineSim = submitSimulation({ "Game Already submitted": "no" }, { game: { submitted: true } });
declineSim.run("Submit Game Report", reportUUID);
test.assertLines(
  declineSim.transcript,
  [
    "run: Submit Game Report",
    "workspace: BVR",
    "message(info): this game has already been submitted!",
    "prompt: Game Already submitted",
    "    message: Would you like to submit it anyway?",
    "    buttons: Yes, No",
    "script end: Submit Game Report",
  ],
  "says so and asks before sending again",
);
assertNothingSentOrSaved(declineSim, "answering No", true);

const resendSim = submitSimulation({ "Game Already submitted": "yes", "Google Form Submitted": "yes" }, { game: { submitted: true } });
resendSim.run("Submit Game Report", reportUUID);
test.assertDeepEqual(
  sends(resendSim),
  ["text message: to 555-0100, 555-0101 (sent)", `url: ${formURL}`],
  "answering Yes sends the messages and the form again, but not the shortcut",
);
test.assertEqual(writes(resendSim).length, 1, "and saves the team file");
test.assertEqual(savedGame(resendSim).submitted, true, "with the game still submitted");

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
    "script end: Submit Game Report",
  ],
  "says the report could not be found, before any prompt, and copies the error",
);
assertNothingSentOrSaved(notReportSim, "not a report");

test.section("a message set up wrong");

const { subjectLine: _subjectLine, ...noSubject } = emailMessage;
const setupSim = submitSimulation({}, { messages: [textMessage, noSubject] });
setupSim.run("Submit Game Report", reportUUID);
test.assertLines(
  setupSim.events,
  [
    "run: Submit Game Report",
    "workspace: BVR",
    "clipboard: Fixture US's game report message 2 is an email with no subjectLine. Fix it in teams.yaml or the team's level file.",
    "message(error): Fixture US's game report message 2 is an email with no subjectLine. Fix it in teams.yaml or the team's level file.",
    "script end: Submit Game Report",
  ],
  "names the message to fix",
);
assertNothingSentOrSaved(setupSim, "a message set up wrong");

test.section("a text that is not sent");

const cancelledSim = submitSimulation({ "Google Form Submitted": "yes" }, { replies: { messages: [{ status: "userCancelled" }] } });
cancelledSim.run("Submit Game Report", reportUUID);
test.assertDeepEqual(
  sends(cancelledSim),
  ["text message: to 555-0100, 555-0101 (userCancelled)", `url: ${formURL}`, shortcutEvent],
  "cancelling the Messages window does not stop the form or the shortcut",
);
test.assertEqual(savedGame(cancelledSim).submitted, true, "and the game is still marked submitted: the send's result is not read");

test.section("a message that renders empty");

const emptySim = submitSimulation(
  { "Google Form Submitted": "yes" },
  {
    messages: [textMessage, { type: "text", recipients: ["AD"], bodyText: "[[game_highlights]]" }],
    report: reportFixture.replace("Jamie Rivera scored four goals.\n", ""),
  },
);
emptySim.run("Submit Game Report", reportUUID);
test.assertDeepEqual(
  emptySim.events.filter((event) => event.startsWith("text message:")),
  ["text message: to 555-0100, 555-0101 (sent)"],
  "a message with no text is skipped and the rest are sent",
);

test.section("no form link for the season");

const skipSim = submitSimulation({ "Score Report Form": { button: "save", fields: { url: "" } } }, { formLinks: {} });
skipSim.run("Submit Game Report", reportUUID);
test.assertLines(
  skipSim.events,
  [
    "run: Submit Game Report",
    "workspace: BVR",
    "prompt: Score Report Form",
    "message(info): No Sim score report link for this season, so it was not submitted.",
    "text message: to 555-0100, 555-0101 (sent)",
    shortcutEvent,
    `file: write ${teamFilePath}`,
    "script end: Submit Game Report",
  ],
  "leaving the link blank skips the form, and the messages and shortcut still go",
);
test.assertEqual(savedGame(skipSim).submitted, true, "the game is marked submitted without the form");

const pasteSim = submitSimulation(
  { "Score Report Form": { button: "save", fields: { url: `${formLink}/viewform?usp=sf_link` } }, "Google Form Submitted": "yes" },
  { formLinks: {} },
);
pasteSim.run("Submit Game Report", reportUUID);
test.assertDeepEqual(
  writes(pasteSim),
  [`file: write ${formLinksPath}`, `file: write ${teamFilePath}`],
  "a pasted link is saved for the term, then the team file",
);
test.assert(
  pasteSim.events.indexOf(`file: write ${formLinksPath}`) < pasteSim.events.indexOf("text message: to 555-0100, 555-0101 (sent)"),
  "the link is saved before anything is sent",
);
test.assertEqual(
  JSON.parse(pasteSim.readFile(formLinksPath) ?? "{}").terms["2026-fall"]["sim-score-report"],
  formLink,
  "as the form's base link",
);
test.assert(pasteSim.events.includes(`url: ${formURL}`), "and the form opens from it");

test.summary();
