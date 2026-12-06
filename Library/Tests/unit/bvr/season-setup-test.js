require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/bvr-stubs.js");
require("modules/cp/filesystems/CloudFS.js");
require("modules/bvr/core/Season.js");
require("modules/bvr/core/Team.js");
require("modules/bvr/storage/TeamFileStore.js");
require("modules/bvr/storage/FormLinkStore.js");

const test = new TestAssertions("Start New Season");

const thisYear = new Date().getFullYear();

/** @type {any} */ (globalThis).Template = SeasonRecordingTemplate;
const rendered = () => RecordingTemplate.made.map((template) => template.settings);

/** @type {any} */ (globalThis).Draft = { find: (uuid) => ({ uuid, displayTitle: `Roster ${uuid}` }) };

let bvr;
let team;
let file;

test.section("Start New Season");

const startResponse = (seasonID, overrides = {}) => ({
  "Start New Season": {
    button: "start",
    fieldValues: {
      seasonID,
      label: "",
      startDate: new Date(2026, 10, 16),
      hasEndDate: false,
      endDate: new Date(2026, 10, 16),
      "form:varsity-score-report": "",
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
const promptFields = (menu = bvr.ui.menus[0]) =>
  Object.fromEntries((menu?.menuItems || []).slice(1).map((item) => [item.data.name, item.data]));

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startResponse(" 2026-winter ")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
RecordingTemplate.made = [];
team.season.startNewSeason();
let startFields = promptFields();
test.assertEqual(startFields.seasonID?.initialText, `${thisYear}-fall`, "suggests <year>-<season> from teams.yaml");
test.assertEqual(startFields.startDate?.initialDate?.getDay(), 1, "suggests a Monday as the first day");
test.assertEqual(startFields.label?.initialText, "", "leaves the name blank, to be taken from the season");
test.assertEqual(startFields.hasEndDate?.initialValue, false, "starts with no last day");
test.assertEqual(startFields.endDate?.initialDate?.getTime(), startFields.startDate?.initialDate?.getTime(), "with the last day picker on the first day");
test.assertEqual(file.currentSeason, "2026-winter", "the new season becomes current");
test.assertEqual(file.seasons["2026-winter"]?.startDate, "2026-11-16", "stores the picked start date");
test.assertEqual(file.seasons["2026-winter"]?.endDate, null, "and no last day while the switch is off");
test.assertEqual(file.seasons["2026-winter"]?.label, "2026 Winter", "a blank name is taken from the season");
test.assertEqual(file.seasons["2026-winter"]?.seasonRecordDraftID, "NEW-RECORD-DRAFT", "stores the new season record draft");
test.assertEqual(file.seasons["2026-fall"].games.length, 2, "the previous season keeps its games");
test.assert(file.saves >= 1, "the team file is saved");
test.assertEqual(rendered()[0]?.templateTags?.current_season, "2026-winter", "record draft gets the season ID tag");
test.assertEqual(rendered()[0]?.templateTags?.current_season_label, "2026 Winter", "record draft gets the label tag");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startResponse("2026-fall")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
test.assertEqual(file.saves, 0, "an existing season is refused without saving");
test.assertEqual(file.currentSeason, "2026-fall", "refusing leaves the current season alone");
test.assertDeepEqual(
  bvr.ui.messages("info"),
  ["Test Team already has a 2026-fall season. Change its details with Edit Season."],
  "says the season exists, and that Edit Season changes it",
);

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startResponse("2026-fall", { label: "Renamed", hasEndDate: true, ccStaff: "WK" })));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
test.assertDeepEqual(
  [file.seasons["2026-fall"].label, file.seasons["2026-fall"].endDate, file.seasons["2026-fall"].ccStaff, file.saves],
  ["2026 Fall", null, undefined, 0],
  "the other details typed for an existing season are not saved",
);
test.assert(bvr.ui.messages("info").some((m) => m.includes("Edit Season")), "and the message points to Edit Season");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startResponse("   ")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
test.assertEqual(file.saves, 0, "a blank season name changes nothing");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI());
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
test.assertEqual(file.saves, 0, "cancelling the prompt changes nothing");

function teamFixtureWithWinter(startDate = null) {
  const winterFile = seasonTeamFile();
  winterFile.seasons["2026-winter"] = TeamFileStore.emptySeason("2026-winter");
  winterFile.seasons["2026-winter"].startDate = startDate;
  return winterFile;
}

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startResponse("2026-winter")));
team = seasonTestTeam(bvr);
file = teamFixtureWithWinter();
team.season.store = new TeamFileStore(file);
RecordingTemplate.made = [];
team.season.startNewSeason();
test.assertEqual(file.currentSeason, "2026-winter", "an existing season without a draft becomes current");
test.assertEqual(file.seasons["2026-winter"].seasonRecordDraftID, "NEW-RECORD-DRAFT", "and gets its record draft");
test.assertEqual(file.seasons["2026-winter"].startDate, "2026-11-16", "and takes the prompted start date when it has none");
test.assert(file.saves >= 1, "and is saved");
test.assertEqual(rendered()[0]?.templateTags?.current_season, "2026-winter", "the draft is for that season");
test.assert(!bvr.ui.messages("info").some((m) => m.includes("already has")), "is not reported as already existing");
test.assert(
  bvr.ui.messages("info").some((m) => m.startsWith("2026-winter already exists, so only") && m.includes("Edit Season")),
  "says only what it lacked was filled in, and that Edit Season changes the rest",
);

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startResponse("2026-winter")));
team = seasonTestTeam(bvr);
file = teamFixtureWithWinter("2026-11-23");
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
test.assertEqual(file.seasons["2026-winter"].startDate, "2026-11-23", "an existing start date is kept");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startResponse("2025-fall")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
file.seasons["2025-fall"].seasonRecordDraftID = "REC-2025-FALL";
file.seasons["2025-fall"].startDate = "2025-09-01";
team.season.store = new TeamFileStore(file);
RecordingTemplate.made = [];
team.season.startNewSeason();
test.assertEqual(file.currentSeason, "2025-fall", "an existing season with a draft is made current");
test.assertEqual(rendered().length, 0, "without a second record draft");
test.assertEqual(file.saves, 1, "and the switch is saved");
test.assert(bvr.ui.messages("info").some((m) => m.includes("now the current season")), "says it is now current");

test.section("season name validation");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startResponse("winter-2027")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
const prompts = bvr.ui.menus;
test.assertEqual(prompts.length, 3, "asks again, up to three times, for a name without a leading year");
test.assertEqual(prompts[1].menuItems[1].data.initialText, "winter-2027", "re-asks with what was typed");
test.assertEqual(file.saves, 0, "never saves an invalid season name");
test.assert(bvr.ui.messages("info").some((m) => m.includes("is not a season name")), "explains the expected shape");
bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startResponse("winter-2027")));
const sharedSettings = bvr.ui.settings("startNewSeason");
team = seasonTestTeam(bvr);
team.season.store = new TeamFileStore(seasonTeamFile());
team.season.startNewSeason();
test.assertEqual(bvr.ui.menus[2]?.menuItems.length, bvr.ui.menus[0]?.menuItems.length, "the third prompt has the same fields as the first, not added to it");
test.assertEqual(sharedSettings.menuSettings.menuItems.length, 1, "the shared ui.yaml settings are left untouched");
test.assertEqual(promptFields(bvr.ui.menus[1]).attendance?.initialText, "AG, HM", "a re-asked prompt keeps the other answers");

test.assertEqual(TeamFileStore.isValidSeasonID("2026-27"), true, "2026-27 is a valid name");
test.assertEqual(TeamFileStore.isValidSeasonID("2026"), false, "a bare year needs a name");
test.assertEqual(TeamFileStore.isValidSeasonID("2026-fall/x"), false, "no slashes");

test.section("Start New Season form links");

const startAndLink = (seasonID, url) => startResponse(seasonID, { "form:varsity-score-report": url });

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startAndLink("2026-winter", "https://docs.google.com/forms/d/e/WINTER/viewform")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
test.assertDeepEqual(
  team.linksFile.terms["2026-winter"],
  { "varsity-score-report": "https://docs.google.com/forms/d/e/WINTER" },
  "a new season saves the link given for its term",
);
test.assertDeepEqual(file.seasons["2026-winter"]?.formURLs, {}, "not on the season");
test.assertEqual(bvr.ui.menus.length, 1, "the link is asked in the one Start New Season prompt");
test.assertEqual(promptFields()["form:varsity-score-report"]?.label, "Varsity score report", "labeled with the form's title");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startAndLink("2026-27", "https://docs.google.com/forms/d/e/NOTERM")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
test.assertDeepEqual(
  file.seasons["2026-27"]?.formURLs,
  { "varsity-score-report": "https://docs.google.com/forms/d/e/NOTERM" },
  "a season with no term keeps its link on the season",
);

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startAndLink("2026-winter", "not a link")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
test.assert(bvr.ui.messages("info").includes("The Varsity score report link is not a link, so it was left as it was."), "a typed link that is not a link is reported");
test.assertDeepEqual([team.linksFile.terms["2026-winter"], file.currentSeason], [undefined, "2026-winter"], "and skipped, while the season still starts");

const sharedThisFall = "https://docs.google.com/forms/d/e/SHARED-FALL";
bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startAndLink(`${thisYear}-fall`, sharedThisFall)));
team = seasonTestTeam(bvr);
team.linksFile.terms[`${thisYear}-fall`] = { "varsity-score-report": sharedThisFall };
file = savable({ schemaVersion: 1, teamID: "test-team", currentSeason: null, seasons: {} });
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
startFields = promptFields();
test.assertEqual(startFields["form:varsity-score-report"]?.initialText, sharedThisFall, "a link the suggested season's term shares is filled in");
test.assertEqual(startFields["form:varsity-score-report"]?.label, `Varsity score report (shared for ${thisYear} Fall)`, "and marked as shared");
test.assertEqual(team.linksFile.saves, 0, "left as it is, it is not saved again");
test.assertDeepEqual(file.seasons[`${thisYear}-fall`]?.formURLs, {}, "nor copied onto the season");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startAndLink(`${thisYear + 1}-winter`, sharedThisFall)));
team = seasonTestTeam(bvr);
team.linksFile.terms[`${thisYear}-fall`] = { "varsity-score-report": sharedThisFall };
team.season.store = new TeamFileStore(seasonTeamFile());
team.season.startNewSeason();
test.assertEqual(team.linksFile.terms[`${thisYear + 1}-winter`], undefined, "a link shown for another term is not saved for the season typed");
test.assert(
  bvr.ui.messages("info").includes(`The form links shown were for ${thisYear} Fall, so they were not saved for ${thisYear + 1}-winter.`),
  "and says so",
);

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startAndLink("2026-winter", "")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
test.assertDeepEqual(file.seasons["2026-winter"]?.formURLs, {}, "a blank link is skipped, to be asked at Submit Game Report");
test.assertEqual(team.linksFile.terms["2026-winter"], undefined, "and nothing is shared");
test.assertEqual(file.currentSeason, "2026-winter", "and the season still starts");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startAndLink("2026-winter", "https://docs.google.com/forms/d/e/W2")));
team = seasonTestTeam(bvr);
file = teamFixtureWithWinter();
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
test.assertEqual(
  team.linksFile.terms["2026-winter"]?.["varsity-score-report"],
  "https://docs.google.com/forms/d/e/W2",
  "completing an existing season asks for its term's missing links",
);

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startAndLink("2026-fall", "https://docs.google.com/forms/d/e/FALL")));
team = seasonTestTeam(bvr);
file = seasonTeamFile();
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
test.assertEqual(team.linksFile.terms["2026-fall"]?.["varsity-score-report"], "https://docs.google.com/forms/d/e/FALL", "an existing current season gets its term's missing link");
test.assertEqual(team.linksFile.saves, 1, "saved once, in the shared file");
test.assertEqual(file.saves, 0, "with the team file untouched");

bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startAndLink("2026-fall", "https://docs.google.com/forms/d/e/TYPED")));
team = seasonTestTeam(bvr);
team.linksFile.terms["2026-fall"] = { "varsity-score-report": "https://docs.google.com/forms/d/e/SHARED" };
team.season.store = new TeamFileStore(seasonTeamFile());
team.season.startNewSeason();
test.assertEqual(
  team.linksFile.terms["2026-fall"]["varsity-score-report"],
  "https://docs.google.com/forms/d/e/SHARED",
  "an existing season keeps a link its term already shares",
);
test.assert(bvr.ui.messages("info").some((m) => m.includes("already has a 2026-fall season")), "while still saying the season exists");

test.section("Start New Season recipients");

function startWith(overrides = {}, startFile = seasonTeamFile()) {
  bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startResponse("2026-winter", overrides)));
  team = seasonTestTeam(bvr);
  team.season.store = new TeamFileStore(startFile);
  team.season.startNewSeason();
  return startFile;
}

file = startWith({ attendance: "AG, HM", gameReport: "wk, ag" });
test.assertEqual(file.seasons["2026-winter"].recipients, null, "lists equal to the team default (in any order or case) save no override");
startFields = promptFields();
test.assertDeepEqual(
  [startFields.attendance, startFields.gameReport].map((field) => [field?.label, field?.initialText]),
  [["Attendance messages to (team default)", "AG, HM"], ["Score messages to (team default)", "AG, WK"]],
  "the prompt is prefilled with the team default lists, marked as such",
);

file = startWith({ attendance: "AG, AN" });
test.assertDeepEqual(file.seasons["2026-winter"].recipients, { attendance: ["AG", "AN"] }, "only a changed list is saved for the season");

file = startWith({ attendance: "AG, ZZ, QQ" });
test.assertEqual(bvr.ui.menus.length, 3, "unknown initials ask again, up to three times");
test.assert(bvr.ui.messages("info").some((m) => m.includes("initials ZZ, QQ")), "naming the unknown initials");
test.assertDeepEqual([file.seasons["2026-winter"], file.saves], [undefined, 0], "and start no season when they stay unknown");

file = startWith({ attendance: "", gameReport: "" });
test.assertEqual(file.seasons["2026-winter"].recipients, null, "blank fields mean the team default");

file = seasonTeamFile();
Object.assign(file.seasons["2026-fall"], { recipients: { gameReport: ["AG", "HM", "WK"] }, coaches: { head: "WK" }, ccStaff: ["HM"] });
file = startWith({ gameReport: "AG, HM, WK", headCoach: "WK", ccStaff: "HM" }, file);
startFields = promptFields();
test.assertDeepEqual(
  [startFields.gameReport, startFields.headCoach, startFields.assistantCoaches, startFields.ccStaff].map((field) => [field?.label, field?.initialText]),
  [["Score messages to", "AG, HM, WK"], ["Head coach", "WK"], ["Assistant coaches (team default)", "HM"], ["CC on team emails", "HM"]],
  "the current season's lists, coaches and CC are carried forward",
);
test.assertDeepEqual(
  [file.seasons["2026-winter"].recipients, file.seasons["2026-winter"].coaches, file.seasons["2026-winter"].ccStaff],
  [{ gameReport: ["AG", "HM", "WK"] }, { head: "WK" }, ["HM"]],
  "and saved on the new season",
);

file = startWith({ label: " Winter Ultimate ", hasEndDate: true, endDate: new Date(2027, 1, 20), headCoach: "wk", assistantCoaches: "AG, HM", ccStaff: "hm; wk" });
test.assertDeepEqual(
  ["label", "endDate", "coaches", "ccStaff"].map((key) => file.seasons["2026-winter"][key]),
  ["Winter Ultimate", "2027-02-20", { head: "WK", assistants: ["AG", "HM"] }, ["HM", "WK"]],
  "saves the typed name, last day, coaches and team email CC",
);

test.section("Start New Season roster draft");

function startWithRoster(rosterBefore, overrides = {}) {
  bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startResponse("2026-winter", overrides)));
  team = seasonTestTeam(bvr);
  team.attendanceDraftID = rosterBefore;
  const rosterFile = seasonTeamFile();
  team.season.store = new TeamFileStore(rosterFile);
  RecordingTemplate.made = [];
  team.season.startNewSeason();
  return rosterFile;
}
const rosterRenders = () => rendered().filter((settings) => settings.templateFile == "bvr/attendance.md");

file = startWithRoster("OLD-ROSTER");
test.assertEqual(file.seasons["2026-winter"].attendanceDraftID, "OLD-ROSTER", "with the switch off, the new season keeps the roster draft");
test.assertEqual(rosterRenders().length, 0, "without making a new draft");
startFields = promptFields();
test.assertEqual(startFields.roster?.label, "Roster draft: Roster OLD-ROSTER", "the prompt names the team's roster draft");
test.assertEqual(startFields.newRoster?.initialValue, false, "and the new-roster switch starts off");

file = startWithRoster("OLD-ROSTER", { newRoster: true });
test.assertEqual(file.seasons["2026-winter"].attendanceDraftID, "NEW-ROSTER-DRAFT", "with the switch on, a new roster draft's ID is saved on the season");
test.assertDeepEqual(rosterRenders()[0]?.draftTags, ["bvr/test"], "tagged with the team's default tag");
test.assertDeepEqual(bvr.pinned, ["NEW-ROSTER-DRAFT"], "and opened in the editor");
test.assert(bvr.ui.messages("success").some((m) => m.includes("Update Roster")), "the message mentions Update Roster");

file = startWithRoster(undefined);
test.assertEqual(promptFields().roster?.label, "The team has no roster draft yet, so a new one is made.", "a team with no roster draft is told one is made");
test.assertEqual(file.seasons["2026-winter"].attendanceDraftID, "NEW-ROSTER-DRAFT", "and gets a new one with the switch off");

startWithRoster(undefined, { label: "Winter Ultimate" });
test.assertEqual(rosterRenders()[0]?.templateTags?.season_label, "Winter Ultimate", "the roster draft is titled with a typed name");

startWithRoster(undefined);
test.assertDeepEqual(
  rosterRenders()[0]?.templateTags,
  { team_abbr: "TT", season_label: "2026 Winter" },
  "the title tags name the team and season",
);

const rosterSettings = rosterRenders()[0];
const rosterTitle = /** @type {string} */ (new CloudFS("/Library/Templates").read(rosterSettings?.templateFile)).split("\n")[0]
  .replace(/\[\[(\w+)\]\]/g, (match, tag) => `${rosterSettings.templateTags[tag]}`);
test.assertEqual(rosterTitle, "# Attendance: TT 2026 Winter", "the new roster draft is titled for the team and new season");
test.assertEqual(
  Team.promoteRoster(`${rosterTitle}\n- [ ] Synthetic Player (7)`, "# Attendance: TT 2026 Winter"),
  undefined,
  "so Update Roster treats it as already updated for that season",
);

file = teamFixtureWithWinter();
bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startResponse("2026-winter")));
team = seasonTestTeam(bvr);
team.attendanceDraftID = "OLD-ROSTER";
team.season.store = new TeamFileStore(file);
team.season.startNewSeason();
test.assertEqual(file.seasons["2026-winter"].attendanceDraftID, "OLD-ROSTER", "completing an existing season without a roster keeps the team's, with the switch off");

test.section("Start New Season default first day");

const RealDate = /** @type {any} */ (Date);
function startPromptOn(year, monthIndex, day) {
  /** @type {any} */ (globalThis).Date = class extends RealDate {
    constructor(...args) {
      if (args.length == 0) super(year, monthIndex, day, 15, 30);
      else super(...args);
    }
  };
  try {
    bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI());
    team = seasonTestTeam(bvr);
    team.season.store = new TeamFileStore(seasonTeamFile());
    team.season.startNewSeason();
  } finally {
    /** @type {any} */ (globalThis).Date = RealDate;
  }
  const fields = promptFields();
  const initialDate = fields.startDate?.initialDate;
  return { seasonID: fields.seasonID?.initialText, firstDay: initialDate && bvr.formatDateYMD(initialDate) };
}

test.assertDeepEqual(startPromptOn(2026, 9, 21), { seasonID: "2026-fall", firstDay: "2026-10-26" }, "on a Wednesday: the coming Monday");
test.assertDeepEqual(startPromptOn(2026, 9, 26), { seasonID: "2026-fall", firstDay: "2026-10-26" }, "on a Monday: that day");
test.assertDeepEqual(startPromptOn(2026, 9, 25), { seasonID: "2026-fall", firstDay: "2026-10-26" }, "on a Sunday: the next day");
test.assertDeepEqual(startPromptOn(2026, 9, 24), { seasonID: "2026-fall", firstDay: "2026-10-26" }, "on a Saturday: two days later");
test.assertDeepEqual(startPromptOn(2026, 11, 31), { seasonID: "2026-fall", firstDay: "2027-01-04" }, "on Dec 31: the Monday in the new year, with this year's season name");
test.assertDeepEqual(startPromptOn(2027, 0, 1), { seasonID: "2027-fall", firstDay: "2027-01-04" }, "on Jan 1: the new year's season name");

test.section("Start New Season and Edit Season fields");

const formFieldLabels = (menu) =>
  (menu?.menuItems || []).filter((item) => item.type != "button" && item.data.name != "seasonID").map((item) => `${item.type} ${item.data.name}: ${item.data.label}`);
bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI());
team = seasonTestTeam(bvr, { attendanceDraftID: "ROSTER-2026-FALL" });
team.season.store = new TeamFileStore(seasonTeamFile());
team.season.startNewSeason();
team.season.editCurrentSeason();
const [createMenu, editMenu] = bvr.ui.menus;
test.assertDeepEqual([createMenu?.menuTitle, editMenu?.menuTitle], ["Start New Season", "Edit Season"], "both prompts are shown");
test.assertEqual(formFieldLabels(editMenu).length, 12, "Edit Season shows its fields");
test.assertDeepEqual(
  formFieldLabels(createMenu),
  formFieldLabels(editMenu),
  "Start New Season asks for every field Edit Season shows, with the same labels in the same order",
);
test.assertEqual(createMenu?.menuItems[1]?.data.name, "seasonID", "with the season first");

test.section("Start New Season dry run");

function dryRunWith(seasonID, overrides) {
  bvr = seasonTestBVR(seasonTeamFilePath, mockBVRUI(startResponse(seasonID, overrides)));
  team = seasonTestTeam(bvr, { attendanceDraftID: "OLD-ROSTER" });
  const dryFile = seasonTeamFile();
  team.season.store = new TeamFileStore(dryFile);
  RecordingTemplate.made = [];
  team.season.startNewSeason({ dryRun: true });
  return dryFile;
}

file = dryRunWith("2026-winter", { label: "Winter Ultimate", "form:varsity-score-report": "https://docs.google.com/forms/d/e/DRY", attendance: "AG, AN", newRoster: true });
test.assertDeepEqual(
  [file.saves, team.linksFile.saves, rendered().length, bvr.pinned.length, file.seasons["2026-winter"], file.currentSeason, team.linksFile.terms],
  [0, 0, 0, 0, undefined, "2026-fall", {}],
  "a dry run saves nothing, makes and opens no drafts, and changes nothing in memory",
);
test.assertLines(
  bvr.ui.pages[0]?.menuMessage.split("\n") || [],
  [
    "Nothing was saved. Start New Season would save this:",
    "",
    "Season: 2026-winter",
    "Name: Winter Ultimate",
    "First Day: 2026-11-16",
    "Last Day: none",
    "Varsity score report: https://docs.google.com/forms/d/e/DRY",
    "Attendance messages to: AG, AN",
    "Score messages to: AG, WK (team default)",
    "Head coach: AG (team default)",
    "Assistant coaches: HM (team default)",
    "CC on team emails: none",
    "Roster draft: start a new one",
  ],
  "it shows one page listing what would be saved",
);

dryRunWith("2026-winter", { hasEndDate: true, endDate: new Date(2027, 1, 20) });
const dryLines = bvr.ui.pages[0]?.menuMessage.split("\n") || [];
test.assertDeepEqual(
  dryLines.filter((line) => /^(Name|Last Day|Roster draft):/.test(line)),
  ["Name: 2026 Winter", "Last Day: 2027-02-20", "Roster draft: keep Roster OLD-ROSTER"],
  "with the name from the season, the last day, and the roster draft kept",
);

file = dryRunWith("2026-fall", {});
test.assertEqual(
  bvr.ui.pages[0]?.menuMessage,
  "2026-fall already exists. Start New Season would make it current and fill in only a missing first day, missing links and missing drafts. Change its other details with Edit Season.",
  "an existing season says what Start New Season would do to it",
);
test.assertEqual(file.saves, 0, "and saves nothing");

test.summary();
