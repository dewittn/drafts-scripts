require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Edit Game Score in the simulator");

const teamFilePath = "/Library/Data/bvr/teams/fixture-us.json";
const reportUUID = "SIM-GAME-REPORT";
const recordUUID = "SIM-SEASON-RECORD";
const formLink = "https://docs.google.com/forms/d/e/SIM-SCORE-FORM";

const fixtureJSON = (name) => JSON.parse(bvrSimFixture(name));
const [earlierGame] = fixtureJSON("fixture-us.json").seasons["2026-fall"].games;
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
const allDone = { message: true, form: true, shortcut: true };

const seasonRecord = (tally, rows) =>
  [`# Season Record: FU 2026 Fall (${tally})`, "[[BVR Coaching]]", "", "| Date | Team | Location | Result | Us | Them |", "|:--|:--|:--|:--|:--|:--|", ...rows].join("\n");
const earlierRow = "| 10-08-2026 | Example Academy | Home | Win | 13 | 9 |";
const recordBefore = seasonRecord("2-0-0", [earlierRow, "| 10-14-2026 | Sample School | Home | Win | 15 | 11 |"]);
const report = bvrSimFixture("game-report.md");

const scoreForm = { title: "Sim score report", postData: false, fields: [{ key: "fullScore", title: "Score", entryID: 1006 }] };

/**
 * @param {Record<string, any>} answers
 * @param {{ game?: Record<string, unknown>, submittedSetup?: boolean, withoutFiles?: string[], season?: Record<string, unknown> }} [setup]
 */
function editGame(answers, { game = {}, submittedSetup = false, withoutFiles = [], season = {} } = {}) {
  const games = [{ ...earlierGame, location: "Home" }, { ...recordedGame, ...game }];
  const files = { ...bvrSimTeamFileWith({ games, ...season }) };
  if (submittedSetup) {
    const teams = fixtureJSON("teams.json");
    Object.assign(teams.teamsData[0], { gameReport: { messages: [{ type: "text", recipients: ["HC"], bodyText: "[[game_summary]]" }] }, forms: ["sim-score-report"] });
    const links = fixtureJSON("form-links.json");
    links.terms["2026-fall"]["sim-score-report"] = formLink;
    Object.assign(files, {
      "/Library/Data/bvr/teams.json": teams,
      "/Library/Data/bvr/forms.json": { ...loadRepoYAML("bvr/forms.yaml"), "sim-score-report": scoreForm },
      "/Library/Data/bvr/formLinks.json": links,
    });
  }
  const run = bvrSimulation(answers, {
    now: new Date(2026, 9, 15, 8, 0),
    files,
    withoutFiles,
    drafts: [
      { uuid: recordUUID, content: recordBefore, tags: ["bvr/fixture/us"], isArchived: true },
      { uuid: reportUUID, content: report, tags: ["bvr/fixture/us"], isArchived: true },
    ],
  });
  run.run("Edit Game Score", reportUUID);
  return run;
}

const savedGame = (run) => JSON.parse(run.readFile(teamFilePath) ?? "{}").seasons?.["2026-fall"].games[1];
const writes = (run) => run.events.filter((event) => event.startsWith("file: write") || event.startsWith("draft: update"));
const sends = (run) => run.events.filter((event) => /^(text message|url):/.test(event));
const newScore = { "Edit Game": { button: "save", fields: { score: [12, 15] } } };

const sim = editGame(newScore);

assertRecordedFlow(test, "bvr/edit-game", sim);

test.section("what was saved");

const editPrompt = sim.entries.find((entry) => entry.type == "prompt" && entry.text == "Edit Game")?.detail;
test.assertDeepEqual(
  editPrompt?.fields.map((field) => field.value),
  ["Sample School", ["Home"], [15, 11]],
  "the prompt starts on the recorded opponent, location and score",
);
test.assertDeepEqual(
  [savedGame(sim).score, savedGame(sim).result, savedGame(sim).opponent],
  [["12", "15"], "Loss", "Sample School"],
  "the team file has the new score and result",
);
const reportLines = sim.findDraft(reportUUID).content.split("\n");
test.assertDeepEqual(
  [reportLines[reportLines.indexOf("## Result") + 2], reportLines[reportLines.indexOf("## Score") + 2]],
  ["Loss", "12 - 15"],
  "the report's Result and Score sections change",
);
test.assert(sim.findDraft(reportUUID).content.includes("Jamie Rivera scored four goals."), "and its highlights are kept");
test.assertEqual(
  sim.findDraft(recordUUID).content,
  seasonRecord("1-1-0", [earlierRow, "| 10-14-2026 | Sample School | Home | Loss | 12 | 15 |"]),
  "the season record's row and tally are rebuilt",
);
test.assertIncludes(sim.events, "message(success): Score 15 - 11 → 12 - 15, now a Loss.", "the message names the change");
test.assertDeepEqual(sim.unverified, [], "the report is the run's own draft, so nothing relies on unverified write-back");

test.section("nothing to save");

const cancelled = editGame({ "Edit Game": { cancel: true } });
test.assertDeepEqual(writes(cancelled), [], "cancelling the prompt saves nothing");
test.assertEqual(cancelled.findDraft(reportUUID).content, report, "and leaves the report alone");

const unchanged = editGame({ "Edit Game": "save" });
test.assertIncludes(unchanged.events, "message(info): Nothing changed.", "saving with no change says so");
test.assertDeepEqual(writes(unchanged), [], "and saves nothing");

test.section("a game already submitted");

const resubmitted = editGame(
  { ...newScore, "Re-send the score texts?": "yes", "Open the score forms?": "yes", "Google Form Submitted": "yes" },
  { game: { submitted: true, submittedSteps: allDone }, submittedSetup: true },
);
assertRecordedFlow(test, "bvr/edit-game-submitted", resubmitted);
test.assertDeepEqual(
  sends(resubmitted),
  ["text message: to 555-0100 (sent)", `url: ${formLink}/viewform?usp=pp_url&entry.1006=12%20-%2015`],
  "the texts go again and the score form opens, both with the new score",
);
const resent = resubmitted.entries.find((entry) => entry.type == "text message")?.detail.body;
test.assertEqual(resent, "Fixture US recorded a loss at home against Sample School, with a score of 12 - 15 on 10-14-2026.", "the text gives the new summary");
test.assertDeepEqual(savedGame(resubmitted).submittedSteps, allDone, "and the game stays submitted");

const notResent = editGame(
  { ...newScore, "Re-send the score texts?": "no", "Open the score forms?": "no" },
  { game: { submitted: true, submittedSteps: allDone }, submittedSetup: true },
);
test.assertDeepEqual(sends(notResent), [], "answering No to both sends nothing");
test.assertDeepEqual(savedGame(notResent).score, ["12", "15"], "but the new score is still saved");

test.section("missing data");

const notAReport = bvrSimulation();
notAReport.run("Edit Game Score", recordUUID);
test.assertIncludes(notAReport.events, "message(error): Run Edit Game Score on a game report from the current season.", "run from a draft that is not a game report, it says what to run it on");
test.assertDeepEqual(notAReport.events.filter((event) => event.startsWith("prompt:")), [], "before any prompt");

const noRecordDraft = editGame(newScore, { season: { seasonRecordDraftID: "SIM-NO-SUCH-DRAFT" } });
test.assertIncludes(
  noRecordDraft.events,
  "message(error): Score 15 - 11 → 12 - 15, now a Loss. The season record draft could not be found, so it was not updated.",
  "a season record draft that is gone is named in an error",
);
test.assertDeepEqual(savedGame(noRecordDraft).score, ["12", "15"], "after the team file is saved");

const noTeamFile = editGame(newScore, { withoutFiles: [teamFilePath] });
test.assertIncludes(noTeamFile.events, "message(error): Fixture US has no team file. Run Start New Season first.", "a team with no team file says to run Start New Season");
test.assertDeepEqual(writes(noTeamFile), ["draft: update Error in Edit Game Score"], "and saves nothing but the error draft");

test.summary();
