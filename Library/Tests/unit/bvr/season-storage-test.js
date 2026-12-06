require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/bvr-stubs.js");
require("modules/cp/filesystems/CloudFS.js");
require("modules/bvr/core/Season.js");
require("modules/bvr/core/PracticePlan.js");
require("modules/bvr/core/Game.js");
require("modules/bvr/utils/TmplSettings.js");
require("modules/bvr/services/GoogleForm.js");
require("modules/bvr/utils/Staff.js");
require("modules/bvr/core/Team.js");
require("modules/bvr/storage/TeamFileStore.js");
require("modules/bvr/storage/FormLinkStore.js");

const test = new TestAssertions("Season storage");

const missingTeamFilePath = "../Tests/fixtures/bvr/no-such-team.json";

/** @type {any} */ (globalThis).Template = SeasonRecordingTemplate;

/** @type {any} */ (globalThis).Draft = { find: (uuid) => ({ uuid, displayTitle: `Roster ${uuid}` }) };

function fakeGame(draftID, result = "Win") {
  return {
    draftID,
    appended: true,
    tmplSettingsRecordRow: {},
    toJSON() {
      return { draftID, result, appended: true };
    },
  };
}

test.section("storage selection");

let bvr = seasonTestBVR(seasonTeamFilePath);
let team = seasonTestTeam(bvr);
test.assertEqual(team.season.store.hasFile, true, "uses the team file when it exists");
test.assertEqual(team.season.currentSeasonID, "2026-fall", "season ID comes from currentSeason");
test.assertEqual(team.season.currentSeasonLabel, "2026 Fall", "label comes from the season entry");
test.assertEqual(team.season.currentSeasonRecord.length, 2, "games come from the current season only");
test.assertEqual(team.season.seasonRecordDraftID, "REC-2026-FALL", "season record draft comes from the entry");
test.assertEqual(team.season.startDate, "2026-09-07", "start date comes from the entry");
test.assertDeepEqual(bvr.ui.messages("info"), [], "no migration message for a migrated team");

bvr = seasonTestBVR(missingTeamFilePath);
team = seasonTestTeam(bvr);
test.assertEqual(team.season.store.hasFile, false, "without a team file, the season starts from a new, unsaved one");
test.assertEqual(team.season.currentSeasonID, null, "which has no current season");
test.assertDeepEqual(team.season.currentSeasonRecord, [], "and no games");
test.assertDoesNotThrow(() => new PracticePlan(team.dependencies).create(), "Create Practice Plan without a team file does not throw");
test.assertDoesNotThrow(() => new Game(team.dependencies, "ANY-DRAFT").submitReport(), "nor does Submit Game Report");
test.assertDeepEqual(
  bvr.ui.messages("error"),
  ["Test Team has no team file. Run Start New Season first.", "Test Team has no team file. Run Start New Season first."],
  "each says the team has no team file and to run Start New Season",
);
test.assertEqual(bvr.ui.menus.length, 0, "before any prompt");
test.assertDeepEqual(bvr.ui.messages("info"), [], "and there is no records.json fallback");

test.section("TeamFileStore");

let file = seasonTeamFile();
let store = new TeamFileStore(file);
test.assertEqual(store.practicePlanKey("W4"), "W4", "practice plans are keyed by week alone");
store.savePracticePlan("W4", "PLAN-4");
test.assertDeepEqual(file.seasons["2026-fall"].practicePlans, { W1: "PLAN-1", W4: "PLAN-4" }, "plan saved in the current season");
test.assertEqual(file.saves, 1, "saving a plan writes the team file");
store.deletePracticePlan("W4");
test.assertDeepEqual(file.seasons["2026-fall"].practicePlans, { W1: "PLAN-1" }, "deleting a plan drops its week");
test.assertEqual(file.saves, 2, "deleting a plan writes the team file");
store.deletePracticePlan("W9");
test.assertEqual(file.saves, 2, "deleting an unknown week writes nothing");

store.setCurrentSeason("2025-fall");
test.assertEqual(store.seasonRecordDraftID, undefined, "an empty season record draft ID reads as none");
test.assertEqual(store.startDate, undefined, "a null start date reads as none");
test.assertDeepEqual(store.practicePlans, { W3: "OLD-PLAN" }, "plans follow the current season");

test.assertEqual(store.seasonFor("2026-winter"), undefined, "seasonFor finds no unknown season");
store.addSeason("2026-winter", { startDate: "2026-11-16" });
test.assertEqual(store.seasonFor("2026-winter")?.startDate, "2026-11-16", "addSeason creates the entry");
test.assertDeepEqual(
  Object.keys(file.seasons["2026-winter"]),
  [
    "label", "startDate", "endDate", "formURLs", "recipients", "coaches", "ccStaff",
    "attendanceDraftID", "teamEmailsDraftID", "seasonRecordDraftID", "games", "practicePlans",
  ],
  "a new entry has every schema key",
);
test.assertEqual(file.seasons["2026-winter"].label, "2026 Winter", "a new entry is labeled from its ID");
test.assertEqual(TeamFileStore.seasonLabel("2026-27"), "2026-27", "an unusual ID is its own label");

store = new TeamFileStore(savable({ schemaVersion: 1, teamID: "x", currentSeason: null, seasons: {} }));
test.assertDeepEqual(store.games, [], "no current season means no games");
test.assertEqual(store.label, null, "no current season means no label");
test.assertEqual(store.isActiveOn("2026-10-19"), false, "no current season means not active");
test.assertEqual(store.seasonFor(null), undefined, "no season ID finds no season");
test.assertThrows(() => (store.games = []), "writing games with no current season throws", "The team file for x has no season null.");
test.assertThrows(
  () => store.updateSeason("2026-fall", { startDate: "2026-09-01" }),
  "updating a season the file lacks throws",
  "The team file for x has no season 2026-fall.",
);

const seasonEnding = (endDate) =>
  new TeamFileStore(savable({ schemaVersion: 1, teamID: "x", currentSeason: "2026-fall", seasons: { "2026-fall": { endDate } } }));
test.assertEqual(seasonEnding(null).isActiveOn("2026-10-19"), true, "a season with no last day stays active");
test.assertEqual(seasonEnding("2026-11-20").isActiveOn("2026-10-19"), true, "active before its last day");
test.assertEqual(seasonEnding("2026-10-19").isActiveOn("2026-10-19"), true, "and on it");
test.assertEqual(seasonEnding("2026-10-18").isActiveOn("2026-10-19"), false, "not after it");

file = seasonTeamFile();
store = new TeamFileStore(file);
test.assertDeepEqual(store.formURLs, {}, "a season with the old formURL: null has no form URLs");
store.saveFormURL("varsity-score-report", "https://docs.google.com/forms/d/e/VARSITY");
test.assertDeepEqual(
  file.seasons["2026-fall"].formURLs,
  { "varsity-score-report": "https://docs.google.com/forms/d/e/VARSITY" },
  "saveFormURL stores the URL by form name in the current season",
);
test.assertEqual("formURL" in file.seasons["2026-fall"], false, "and drops the old null formURL key");
test.assertEqual(file.saves, 1, "and saves the team file");

test.section("Season.updateWith");

bvr = seasonTestBVR(seasonTeamFilePath);
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
team.season.updateWith(fakeGame("GAME-3"));
test.assertDeepEqual(
  file.seasons["2026-fall"].games.map((g) => g.draftID),
  ["GAME-1", "GAME-2", "GAME-3"],
  "a new game is added to the current season",
);
team.season.updateWith(fakeGame("GAME-1", "Draw"));
test.assertEqual(file.seasons["2026-fall"].games.length, 3, "an existing game is replaced, not duplicated");
test.assertEqual(file.seasons["2026-fall"].games[0].result, "Draw", "the replacement holds the new data");
test.assertEqual(file.seasons["2025-fall"].games.length, 1, "other seasons are untouched");
test.assertEqual(file.saves, 2, "each update writes the team file");

file = savable({ schemaVersion: 1, teamID: "test-team", currentSeason: null, seasons: {} });
team.season.store = new TeamFileStore(file);
team.season.updateWith(fakeGame("GAME-4"));
test.assertEqual(file.saves, 0, "no current season: nothing is saved");
test.assert(
  bvr.ui.messages("error").some((message) => message.includes("Start New Season")),
  "no current season: says to run Start New Season",
);

test.section("PracticePlan");

bvr = seasonTestBVR(seasonTeamFilePath);
team = seasonTestTeam(bvr);
let plan = new PracticePlan(team.dependencies);
const planMonday = PracticePlan.planMonday(new Date());
const week = PracticePlan.weekNumber("2026-09-07", planMonday);
test.assertEqual(plan.teamStartDate, "2026-09-07", "week counts from the season's start date");
test.assertEqual(plan.planID, `W${week}`, "team file plan IDs are W<week>");
test.assertDeepEqual(plan.practicePlans, { W1: "PLAN-1" }, "plans come from the current season");

file = seasonTeamFile();
file.seasons["2026-fall"].startDate = null;
team.season.store = new TeamFileStore(file);
test.assertEqual(new PracticePlan(team.dependencies).teamStartDate, "2026-08-31", "no season start date falls back to teams.yaml");

test.section("season without a start date");

bvr = seasonTestBVR(seasonTeamFilePath);
team = seasonTestTeam(bvr, { startDate: undefined });
file = seasonTeamFile();
file.seasons["2026-fall"].startDate = null;
team.season.store = new TeamFileStore(file);
test.assertDoesNotThrow(() => new PracticePlan(team.dependencies).create(), "Create Practice Plan does not throw");
test.assertDoesNotThrow(() => new PracticePlan(team.dependencies).load(), "Load Practice Plan does not throw");
test.assertEqual(
  bvr.ui.messages("info").filter((m) => m.includes("has no start date")).length,
  2,
  "each says the season has no start date",
);

bvr = seasonTestBVR(seasonTeamFilePath);
team = seasonTestTeam(bvr, { startDate: "" });
file = seasonTeamFile();
file.seasons["2026-fall"].startDate = null;
team.season.store = new TeamFileStore(file);
test.assertDoesNotThrow(() => new PracticePlan(team.dependencies).create(), "an empty start date in teams.yaml does not throw");
test.assertEqual(
  bvr.ui.messages("info").filter((m) => m.includes("has no start date")).length,
  1,
  "it counts as no start date",
);

test.section("unusable team file");

bvr = seasonTestBVR("../Tests/fixtures/bvr/team-file-half-synced.json");
team = seasonTestTeam(bvr);
test.assertThrows(() => team.season.currentSeasonRecord, "a half-synced team file stops the action", "cannot be used");
test.assert(
  bvr.ui.messages("error").some((message) => message.includes("Nothing was changed")),
  "shows an error saying nothing was changed",
);
test.assertDeepEqual(bvr.ui.messages("info"), [], "and shows nothing else");

file = savable({ teamID: "test-team", seasons: {} });
test.assertThrows(() => new TeamFileStore(file).save(), "refuses to save a file that would not load back", "not saved");
test.assertEqual(file.saves, 0, "nothing was written");

test.section("no current season");

const noSeasonFile = () => savable({ schemaVersion: 1, teamID: "test-team", currentSeason: null, seasons: {} });

bvr = seasonTestBVR(seasonTeamFilePath);
team = seasonTestTeam(bvr);
team.season.store = new TeamFileStore(noSeasonFile());
new PracticePlan(team.dependencies).create();
new PracticePlan(team.dependencies).load();
const game = new Game(team.dependencies, "ANY-DRAFT");
game.recordResult();
test.assertEqual(game.recorded, false, "Record Game Score records nothing");
test.assertEqual(bvr.ui.menus.length, 0, "no prompt appears before the check");
test.assertEqual(
  bvr.ui.allMessages.filter(([, message]) => message.includes("Run Start New Season first")).length,
  3,
  "each says to run Start New Season",
);

const noSeasonTags = new TmplSettings(bvrTeam("fixture-ms", { season: null }).gblTmplSettings, {}).templateTags;
test.assertEqual(noSeasonTags.current_season, "", "current_season is empty, never \"null\"");
test.assertEqual(noSeasonTags.current_season_label, "", "current_season_label is empty too");

test.section("form links");

test.assertEqual(
  GoogleForm.baseURL("https://docs.google.com/forms/d/e/ABC/viewform?usp=sf_link"),
  "https://docs.google.com/forms/d/e/ABC",
  "a pasted viewform link is cut to the base link",
);
test.assertEqual(GoogleForm.baseURL(" https://docs.google.com/forms/d/e/ABC/ "), "https://docs.google.com/forms/d/e/ABC", "spaces and a trailing slash go");
test.assertEqual(GoogleForm.baseURL("https://docs.google.com/forms/d/ABC/edit#responses"), "https://docs.google.com/forms/d/ABC", "an edit link is cut too");
test.assertEqual(GoogleForm.baseURL("not a link"), undefined, "text that is not a link gives nothing");

const varsityLinkPrompt = "Varsity score report form";
const urlResponse = (url, title = varsityLinkPrompt) => ({ [title]: { button: "save", fieldValues: { url } } });

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(urlResponse("https://docs.google.com/forms/d/e/NEW/viewform?usp=sf_link")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
test.assertEqual(team.season.ensureFormURL("varsity-score-report"), "https://docs.google.com/forms/d/e/NEW", "a missing link is asked for and cleaned");
test.assertDeepEqual(team.linksFile.terms["2026-fall"], { "varsity-score-report": "https://docs.google.com/forms/d/e/NEW" }, "and saved for the whole 2026 fall term");
test.assertEqual(team.linksFile.saves, 1, "with one save of the shared file");
test.assertEqual(file.saves, 0, "and none of the team file");
const urlPrompt = bvr.ui.menus[0];
test.assert(urlPrompt?.menuMessage.endsWith("Varsity score report, 2026 Fall"), "the prompt names the form and season");
test.assertEqual(urlPrompt?.menuTitle, varsityLinkPrompt, "and is titled for the form it asks about");
test.assertDeepEqual(urlPrompt?.menuItems.map((item) => item.type), ["button", "textField"], "with one text field");
test.assertEqual(team.season.ensureFormURL("varsity-score-report"), "https://docs.google.com/forms/d/e/NEW", "a saved link is used without asking");
test.assertEqual(bvr.ui.menus.length, 1, "so the prompt appears once");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(urlResponse("  ")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
test.assertEqual(team.season.ensureFormURL("varsity-score-report"), undefined, "a blank answer gives no link");
test.assertEqual(file.saves, 0, "and saves nothing");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(urlResponse("docs dot google")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
test.assertEqual(team.season.ensureFormURL("varsity-score-report"), undefined, "a non-link answer gives no link");
test.assertEqual(file.saves, 0, "and saves nothing");
test.assert(bvr.ui.messages("info").some((m) => m.includes("not a link")), "and says so");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(urlResponse("https://docs.google.com/forms/d/e/MS", "MS score report form")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
file.seasons["2026-fall"].formURLs = { "varsity-score-report": "https://docs.google.com/forms/d/e/VARSITY" };
team.season.store = new TeamFileStore(file);
let submitted = new Game(team.dependencies, "ANY-DRAFT").resolveGoogleForms();
test.assertDeepEqual(
  submitted.map((form) => [form.name, form.url, form.postData]),
  [
    ["ms-score-report", "https://docs.google.com/forms/d/e/MS", true],
    ["varsity-score-report", "https://docs.google.com/forms/d/e/VARSITY", false],
  ],
  "Submit Game Report gets every form with this season's link",
);
test.assertEqual(team.linksFile.terms["2026-fall"]["ms-score-report"], "https://docs.google.com/forms/d/e/MS", "the asked-for link is saved for the term");
test.assertEqual(team.linksFile.terms["2026-fall"]["varsity-score-report"], "https://docs.google.com/forms/d/e/VARSITY", "the season's old link moved up to the term");
test.assertDeepEqual(file.seasons["2026-fall"].formURLs, {}, "and left the season");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI());
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
submitted = new Game(team.dependencies, "ANY-DRAFT").resolveGoogleForms();
test.assertDeepEqual(submitted, [], "cancelled prompts skip the forms");
test.assertEqual(
  bvr.ui.messages("info").filter((m) => m.includes("link for this season, so it was not submitted")).length,
  2,
  "each skipped form is reported",
);

test.section("Edit Season");

const savedLink = "https://docs.google.com/forms/d/e/SAVED";
const editAnswers = (overrides = {}) => ({
  "Edit Season": {
    button: "save",
    fieldValues: {
      label: "2026 Fall",
      startDate: new Date(2026, 8, 7),
      hasEndDate: false,
      endDate: new Date(2026, 8, 7),
      "form:varsity-score-report": savedLink,
      attendance: "AG, HM",
      gameReport: "AG, WK",
      headCoach: "AG",
      assistantCoaches: "HM",
      ccStaff: "",
      newRoster: false,
      ...overrides,
    },
  },
});
const editFixture = () => seasonTeamFile();
function runEdit(answers, yesNo = {}, editFile = editFixture(), sharedTerms = { "2026-fall": { "varsity-score-report": savedLink } }) {
  bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(answers, yesNo));
  team = seasonTestTeam(bvr);
  Object.assign(team.linksFile.terms, JSON.parse(JSON.stringify(sharedTerms)));
  team.season.store = new TeamFileStore(editFile);
  team.season.editCurrentSeason();
  return editFile;
}
const yesNoTitles = () => bvr.ui.yesNos.map((menu) => menu.menuTitle);
const editFields = () => {
  const menu = bvr.ui.menus[0];
  return Object.fromEntries((menu?.menuItems || []).slice(1).map((item) => [item.data.name, item.data]));
};

file = runEdit(editAnswers());
let fields = editFields();
test.assertEqual(fields.label?.initialText, "2026 Fall", "prefills the name");
test.assertEqual(fields.startDate?.initialDate?.getDate(), 7, "prefills the first day from the season");
test.assertEqual(fields.startDate?.initialDate?.getMonth(), 8, "as a local date");
test.assertEqual(fields.hasEndDate?.initialValue, false, "the last-day switch is off when there is none");
test.assertEqual(fields["form:varsity-score-report"]?.initialText, savedLink, "prefills the link in effect");
test.assertEqual(fields["form:varsity-score-report"]?.label, "Varsity score report (shared for 2026 Fall)", "and marks a shared link");
test.assertEqual(file.saves + team.linksFile.saves, 0, "unchanged answers save nothing");
test.assert(bvr.ui.messages("info").includes("Nothing changed."), "and say so");

file = runEdit(editAnswers({ label: "Fall 2026", hasEndDate: true, endDate: new Date(2026, 10, 14) }));
test.assertEqual(file.seasons["2026-fall"].label, "Fall 2026", "saves a new name");
test.assertEqual(file.seasons["2026-fall"].endDate, "2026-11-14", "saves a last day when the switch is on");
test.assertEqual(file.saves, 1, "in one save");
test.assertEqual(team.linksFile.saves, 0, "without touching the shared links");
test.assertDeepEqual(bvr.ui.messages("success"), ["Updated Fall 2026: name, last day."], "the message lists what changed");

file = editFixture();
file.seasons["2026-fall"].endDate = "2026-11-14";
file = runEdit(editAnswers({ hasEndDate: false }), {}, file);
test.assertEqual(file.seasons["2026-fall"].endDate, null, "switching the last day off clears it");

file = runEdit(editAnswers({ startDate: new Date(2026, 8, 14) }), { "Change the first day?": "yes" });
test.assertDeepEqual(yesNoTitles(), ["Change the first day?"], "a new first day with plans asks first");
test.assertEqual(file.seasons["2026-fall"].startDate, "2026-09-14", "and saves it on yes");
test.assertDeepEqual(file.seasons["2026-fall"].practicePlans, { W1: "PLAN-1" }, "existing plans keep their week keys");

file = runEdit(editAnswers({ startDate: new Date(2026, 8, 14), label: "Renamed" }), { "Change the first day?": "no" });
test.assertEqual(file.seasons["2026-fall"].startDate, "2026-09-07", "on no, the first day stays");
test.assertEqual(file.seasons["2026-fall"].label, "2026 Fall", "and nothing else changes either");
test.assertEqual(file.saves, 0, "and nothing is saved");

file = editFixture();
file.seasons["2026-fall"].practicePlans = {};
file = runEdit(editAnswers({ startDate: new Date(2026, 8, 14) }), {}, file);
test.assertDeepEqual(yesNoTitles(), [], "without plans, a new first day needs no warning");
test.assertEqual(file.seasons["2026-fall"].startDate, "2026-09-14", "and is saved");

file = runEdit(editAnswers({ "form:varsity-score-report": "  " }), { "Clear form links?": "yes" });
test.assertEqual(team.linksFile.terms["2026-fall"]["varsity-score-report"], undefined, "a blanked shared link is cleared on yes");
test.assertDeepEqual(bvr.ui.messages("success"), ["Updated 2026 Fall: Varsity score report link."], "and listed as changed");

file = runEdit(editAnswers({ "form:varsity-score-report": "" }), { "Clear form links?": "no" });
test.assertEqual(team.linksFile.terms["2026-fall"]["varsity-score-report"], savedLink, "a blanked link is kept on no");
test.assertEqual(file.saves + team.linksFile.saves, 0, "with nothing saved");

file = runEdit(editAnswers({ "form:varsity-score-report": "https://docs.google.com/forms/d/e/NEWER/viewform?usp=sf_link" }));
test.assertEqual(team.linksFile.terms["2026-fall"]["varsity-score-report"], "https://docs.google.com/forms/d/e/NEWER", "a new link is cleaned and shared with the term");
test.assertEqual(file.saves, 0, "without saving the team file");
test.assertDeepEqual(bvr.ui.messages("success"), ["Updated 2026 Fall: Varsity score report link (shared)."], "the message says it is shared");

file = runEdit(editAnswers({ "form:varsity-score-report": "not a link" }));
test.assertEqual(team.linksFile.terms["2026-fall"]["varsity-score-report"], savedLink, "a non-link leaves the saved link");
test.assert(bvr.ui.messages("info").some((m) => m.includes("is not a link")), "and says so");

file = editFixture();
file.seasons["2026-fall"].formURLs = { "varsity-score-report": "https://docs.google.com/forms/d/e/OWN" };
file = runEdit(editAnswers({ "form:varsity-score-report": "https://docs.google.com/forms/d/e/OWN2" }), {}, file);
fields = editFields();
test.assertEqual(fields["form:varsity-score-report"]?.initialText, "https://docs.google.com/forms/d/e/OWN", "an override is the link shown");
test.assertEqual(fields["form:varsity-score-report"]?.label, "Varsity score report", "without the shared mark");
test.assertEqual(file.seasons["2026-fall"].formURLs["varsity-score-report"], "https://docs.google.com/forms/d/e/OWN2", "editing it changes the override");
test.assertEqual(team.linksFile.terms["2026-fall"]["varsity-score-report"], savedLink, "and leaves the shared link");

file = editFixture();
file.seasons["2026-fall"].formURLs = { "varsity-score-report": "https://docs.google.com/forms/d/e/OWN" };
file = runEdit(editAnswers({ "form:varsity-score-report": "" }), { "Clear form links?": "yes" }, file);
test.assertDeepEqual(file.seasons["2026-fall"].formURLs, {}, "a confirmed clear removes the override");
test.assertEqual(team.linksFile.terms["2026-fall"]["varsity-score-report"], undefined, "and the shared link");

file = runEdit({});
test.assertEqual(file.saves + team.linksFile.saves, 0, "cancelling the prompt changes nothing");

test.section("shared form links");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI());
team = seasonTestTeam(bvr);
file = seasonTeamFile();
file.seasons["2026-fall"].formURLs = { "varsity-score-report": "https://docs.google.com/forms/d/e/PASTED" };
team.season.store = new TeamFileStore(file);
test.assertEqual(team.season.ensureFormURL("varsity-score-report"), "https://docs.google.com/forms/d/e/PASTED", "a link saved on the season still works");
test.assertEqual(team.linksFile.terms["2026-fall"]?.["varsity-score-report"], "https://docs.google.com/forms/d/e/PASTED", "and moves up to the term");
test.assertDeepEqual(file.seasons["2026-fall"].formURLs, {}, "and off the season");
test.assertEqual(team.linksFile.saves, 1, "one save of the shared file");
test.assertEqual(file.saves, 1, "one save of the team file");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI());
team = seasonTestTeam(bvr);
team.linksFile.terms["2026-fall"] = { "varsity-score-report": "https://docs.google.com/forms/d/e/SAME" };
file = seasonTeamFile();
file.seasons["2026-fall"].formURLs = { "varsity-score-report": "https://docs.google.com/forms/d/e/SAME" };
team.season.store = new TeamFileStore(file);
team.season.ensureFormURL("varsity-score-report");
test.assertDeepEqual(file.seasons["2026-fall"].formURLs, {}, "a season link equal to the shared one is dropped");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI());
team = seasonTestTeam(bvr);
team.linksFile.terms["2026-fall"] = { "varsity-score-report": "https://docs.google.com/forms/d/e/SHARED" };
file = seasonTeamFile();
file.seasons["2026-fall"].formURLs = { "varsity-score-report": "https://docs.google.com/forms/d/e/OWN" };
team.season.store = new TeamFileStore(file);
test.assertEqual(team.season.ensureFormURL("varsity-score-report"), "https://docs.google.com/forms/d/e/OWN", "a different season link wins, as an override");
test.assertEqual(file.saves + team.linksFile.saves, 0, "and nothing moves");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI());
team = seasonTestTeam(bvr);
team.linksFile.terms["2026-fall"] = { "varsity-score-report": "https://docs.google.com/forms/d/e/SHARED" };
team.season.store = new TeamFileStore(seasonTeamFile());
test.assertEqual(team.season.ensureFormURL("varsity-score-report"), "https://docs.google.com/forms/d/e/SHARED", "another team's shared link is found without asking");
test.assertEqual(bvr.ui.menus.length, 0, "so no prompt appears");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(urlResponse("https://docs.google.com/forms/d/e/OWNTERMLESS")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
file.seasons["2026-27"] = TeamFileStore.emptySeason("2026-27");
file.currentSeason = "2026-27";
team.season.store = new TeamFileStore(file);
test.assertEqual(team.season.term, undefined, "a 2026-27 season has no term");
team.season.ensureFormURL("varsity-score-report");
test.assertEqual(file.seasons["2026-27"].formURLs["varsity-score-report"], "https://docs.google.com/forms/d/e/OWNTERMLESS", "so its link is saved on the season");
test.assertDeepEqual(team.linksFile.terms, {}, "and nothing is shared");

bvr = seasonTestBVR(missingTeamFilePath, mockBVRUI(editAnswers()));
team = seasonTestTeam(bvr);
team.season.editCurrentSeason();
test.assertEqual(bvr.ui.menus.length, 0, "a team without a team file gets no prompt");
test.assert(bvr.ui.messages("error").includes("Test Team has no team file. Run Start New Season first."), "and is told to run Start New Season");

test.section("Edit Season recipients and roster");

file = runEdit(editAnswers());
fields = editFields();
test.assertEqual(fields.attendance?.label, "Attendance messages to (team default)", "a list with no season override says it is the team default");
test.assertEqual(fields.attendance?.initialText, "AG, HM", "and shows the default");
test.assertEqual(fields.roster?.label, "Roster draft: Roster ROSTER-2026-FALL", "the roster draft is shown by title");
test.assertEqual(fields.newRoster?.initialValue, false, "the new-roster switch starts off");

file = runEdit(editAnswers({ gameReport: "AG, HM, WK" }));
test.assertDeepEqual(file.seasons["2026-fall"].recipients, { gameReport: ["AG", "HM", "WK"] }, "a changed list is saved as a season override");
test.assertDeepEqual(bvr.ui.messages("success"), ["Updated 2026 Fall: recipients."], "and listed as changed");

file = editFixture();
file.seasons["2026-fall"].recipients = { gameReport: ["AG", "HM", "WK"] };
file = runEdit(editAnswers({ gameReport: "AG, HM, WK" }), {}, file);
fields = editFields();
test.assertEqual(fields.gameReport?.label, "Score messages to", "an override is not marked as the team default");
test.assertEqual(fields.gameReport?.initialText, "AG, HM, WK", "and is shown");
test.assertEqual(file.saves, 0, "unchanged, it saves nothing");

file = editFixture();
file.seasons["2026-fall"].recipients = { gameReport: ["AG", "HM", "WK"] };
file = runEdit(editAnswers({ gameReport: "AG, WK" }), {}, file);
test.assertEqual(file.seasons["2026-fall"].recipients, null, "setting a list back to the default removes the override");

file = runEdit(editAnswers());
fields = editFields();
test.assertEqual(fields.headCoach?.label, "Head coach (team default)", "coaches without an override are marked as the team default");
test.assertEqual(fields.assistantCoaches?.initialText, "HM", "and show the team's");

file = runEdit(editAnswers({ headCoach: "wk", assistantCoaches: "AG, HM" }));
test.assertDeepEqual(file.seasons["2026-fall"].coaches, { head: "WK", assistants: ["AG", "HM"] }, "changed coaches are saved for the season");
test.assertDeepEqual(bvr.ui.messages("success"), ["Updated 2026 Fall: coaches."], "and listed");

file = editFixture();
file.seasons["2026-fall"].coaches = { head: "WK" };
file = runEdit(editAnswers({ headCoach: "AG" }), {}, file);
test.assertEqual(file.seasons["2026-fall"].coaches, null, "setting the coaches back to the team's removes the override");

file = runEdit(editAnswers({ assistantCoaches: "HM, NOPE" }));
test.assertEqual(bvr.ui.menus.length, 3, "unknown coach initials ask again");

file = runEdit(editAnswers({ ccStaff: "hm; wk" }));
test.assertDeepEqual(file.seasons["2026-fall"].ccStaff, ["HM", "WK"], "team email CC initials are saved for the season");
test.assertDeepEqual(bvr.ui.messages("success"), ["Updated 2026 Fall: team email CC."], "and listed");

file = editFixture();
file.seasons["2026-fall"].ccStaff = ["HM"];
file = runEdit(editAnswers({ ccStaff: "HM" }), {}, file);
test.assertEqual(editFields().ccStaff?.initialText, "HM", "the saved CC initials are shown");
test.assertEqual(file.saves, 0, "and unchanged, save nothing");

file = editFixture();
file.seasons["2026-fall"].ccStaff = ["HM"];
file = runEdit(editAnswers({ ccStaff: "" }), {}, file);
test.assertEqual(file.seasons["2026-fall"].ccStaff, null, "a blank CC field copies no one");

file = runEdit(editAnswers({ ccStaff: "HM, NOPE" }));
test.assertEqual(bvr.ui.menus.length, 3, "unknown CC initials ask again");

file = runEdit(editAnswers({ attendance: "AG, NOPE" }));
test.assertEqual(bvr.ui.menus.length, 3, "unknown initials ask again, up to three times");
test.assertEqual(bvr.ui.menus[1].menuItems.find((i) => i.data.name == "attendance").data.initialText, "AG, NOPE", "with what was typed");
test.assertEqual(file.saves, 0, "and save nothing when they stay unknown");

file = runEdit(editAnswers({ newRoster: true }));
test.assertEqual(file.seasons["2026-fall"].attendanceDraftID, "NEW-ROSTER-DRAFT", "the switch starts a new roster draft for the season");
test.assertDeepEqual(bvr.pinned, ["NEW-ROSTER-DRAFT"], "and opens it");
test.assertDeepEqual(bvr.ui.messages("success"), ["Updated 2026 Fall: roster draft."], "and lists it");

test.section("shared schema fixture");

const cases = /** @type {{ labels: Record<string, string>, seasonKeys: string[], teamFiles: { name: string, valid: boolean, data: unknown }[] }} */ (DataFile.load("../Tests/fixtures/bvr/schema-cases.json"));
for (const [id, label] of Object.entries(cases.labels)) {
  test.assertEqual(TeamFileStore.seasonLabel(id), label, `label of ${id}`);
}
test.assertDeepEqual(Object.keys(TeamFileStore.emptySeason("2026-fall")), cases.seasonKeys, "season entry keys");
for (const { name, valid, data } of cases.teamFiles) {
  test.assertEqual(TeamFileStore.validate(data) == undefined, valid, `validate: ${name}`);
}

test.section("a stored game with no date");

bvr = seasonTestBVR(seasonTeamFilePath);
team = seasonTestTeam(bvr);
file = seasonTeamFile();
file.seasons["2026-fall"].games.push(/** @type {GameRecord} */ (/** @type {unknown} */ ({ draftID: "UNDATED", opponent: "Milton", recorded: true })));
team.season.store = new TeamFileStore(file);
const undated = new Game(team.dependencies, "UNDATED");
test.assertEqual(Number.isNaN(undated.date.getTime()), false, "loading it never makes an Invalid Date");
test.assertDoesNotThrow(() => undated.submitReport(), "Submit Game Report does not throw");
test.assertDoesNotThrow(() => undated.editGame(), "nor does Edit Game");
const undatedMessage = "A game in the season record has no date (vs Milton). Add its date to the team file, then try again.";
test.assertDeepEqual(bvr.ui.messages("error"), [undatedMessage, undatedMessage], "each names the game and stops");
test.assertEqual(file.saves, 0, "and nothing is saved");

test.section("no report draft to look up");

const lookups = [];
/** @type {any} */ (globalThis).Calendar = { find: (name) => lookups.push(`Calendar ${name}`) && undefined };
/** @type {any} */ (globalThis).Draft = { find: (uuid) => lookups.push(`Draft ${uuid}`) && undefined };
bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI({ "Day of Game": { button: "today" } }));
bvr.formatDateMDY = () => "10-14-2026";
team = seasonTestTeam(bvr, { calendar: "TT" });
new Game(team.dependencies, "NOT-RECORDED").recordResult();
new Game(team.dependencies, "NOT-RECORDED").submitReport();
test.assertDeepEqual(lookups, ["Calendar TT", "Calendar TT"], "only the team's calendar is looked up: a game with no report draft looks up no draft");
test.assert(bvr.ui.messages("error").includes("gameReportDraft could not be found"), "Submit Game Report still says the report draft could not be found");

test.summary();
