require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/bvr-stubs.js");
require("../Tests/fixtures/drafts-globals.js");
require("modules/cp/filesystems/CloudFS.js");
require("modules/bvr/utils/Staff.js");
require("modules/bvr/utils/TeamConfig.js");
require("modules/bvr/utils/TmplSettings.js");
require("modules/bvr/core/Attendance.js");
require("modules/bvr/core/Team.js");

const test = new TestAssertions("Team actions");

const queued = [];
/** @type {any} */ (globalThis).Template = RecordingTemplate;
/** @type {any} */ (globalThis).Action = { find: (name) => ({ name }) };
/** @type {any} */ (globalThis).app = { queueAction: (action, target) => queued.push({ action: action.name, draftID: target.uuid }) };
useCalendars();
/** @type {any} */ (globalThis).adjustDate = (date) => date;
let fakeEditor = useEditor();

const teamBVR = {
  globalTags: { hc_name: "Coach Test" },
  staff: new Staff({ ATT: { email: "attendance@example.com" } }),
  formatDateMDY: () => "10-21-2026",
  formatDateYMD: () => "2026-10-21",
  pinDraft: () => {},
  defaultTemplateFile: "practice-plan.md",
  cleanUpName: (line) => line.replace(/^- \[[ x]\]/, "").replace(/\(.*$/, "").trim(),
};

/** @type {Partial<SeasonData>} */
const withRoster = { attendanceDraftID: "ROSTER" };
const noRoster = { attendanceDraftID: null };

function makeTeam(teamID, answersByTitle = {}, season = withRoster) {
  const ui = mockBVRUI(answersByTitle);
  return { team: bvrTeam(teamID, { ui, bvr: teamBVR, season }), ui };
}

function splitLevelTags(templateTags) {
  const { level_ms, level_us, ...rest } = templateTags;
  return { level_ms, level_us, rest };
}

const sorted = (object) => Object.fromEntries(Object.entries(object).sort(([a], [b]) => a.localeCompare(b)));

test.section("template tags");

RecordingTemplate.made = [];
queued.length = 0;
let { team, ui } = makeTeam("fixture-ms");
team.createEndOfSeasonTasks();
let made = RecordingTemplate.made[0]?.settings;
let tags = splitLevelTags(made?.templateTags || {});
test.assertDeepEqual(
  Object.keys(tags.rest).sort(),
  [
    "attendance_email", "current_season", "current_season_label", "current_year", "game_comments", "game_date", "game_description",
    "game_highlights", "game_isHome", "game_location", "game_opponent", "game_report_due_date", "game_result",
    "game_score", "game_score_them", "game_score_us", "game_summary", "hc_name", "team_abbr", "team_name",
  ],
  "the rest of the tag set: global and team tags, team, season, and game tags",
);
test.assertDeepEqual(
  sorted(tags.rest),
  sorted({
    hc_name: "Coach Test",
    attendance_email: "attendance@example.com",
    team_name: "Fixture MS",
    team_abbr: "FM",
    current_season: "2026-fall",
    current_season_label: "2026 Fall",
    current_year: `${new Date().getFullYear()}`,
  }),
  "with these values (the game tags are undefined without a game)",
);
test.assertDeepEqual(made?.draftTags, ["bvr/fixture/ms"], "tagged with the team's default tag");

test.section("Things projects");

RecordingTemplate.made = [];
queued.length = 0;
({ team, ui } = makeTeam("fixture-us"));
team.createEndOfSeasonTasks();
made = RecordingTemplate.made[0]?.settings;
test.assertEqual(made?.templateFile, "bvr/end-of-season-project.mustache", "End of Season Tasks renders the default end-of-season project");
test.assertDeepEqual(made?.draftTags, ["bvr/fixture/us"], "tagged for the team");
test.assertDeepEqual(queued, [{ action: "Things Parser", draftID: "NEW-1" }], "and queues Things Parser on the new draft");

RecordingTemplate.made = [];
queued.length = 0;
({ team, ui } = makeTeam("fixture-ms", {
  "Day of Game": { button: "today", fieldValues: {} },
  "Name of Opponent": { button: "ok", fieldValues: { opponent: "Old Rivals" } },
  "Location of Game": { button: "Away", fieldValues: {} },
}));
team.createGameDayTasks();
made = RecordingTemplate.made[0]?.settings;
test.assertEqual(made?.templateFile, "bvr/fixture-ms-game-day-project.mustache", "Game Day Tasks renders the team's game-day project");
test.assertDeepEqual(made?.draftTags, ["bvr/fixture/ms"], "tagged for the team");
tags = splitLevelTags(made?.templateTags || {});
test.assertDeepEqual(
  sorted(tags.rest),
  sorted({
    hc_name: "Coach Test",
    attendance_email: "attendance@example.com",
    team_name: "Fixture MS",
    team_abbr: "FM",
    current_season: "2026-fall",
    current_season_label: "2026 Fall",
    current_year: `${new Date().getFullYear()}`,
    game_date: "10-21-2026",
    game_report_due_date: "10-21-2026",
    game_location: "Away",
    game_isHome: false,
    game_opponent: "Old Rivals",
    game_description: "Away vs Old Rivals (10-21-2026)",
    game_summary: "No game recorded.",
    game_highlights: "",
    game_comments: "",
    game_score_us: "",
    game_score_them: "",
  }),
  "with the game's date, opponent, and location from the prompts",
);
test.assertDeepEqual(
  ui.menus.map((menu) => menu.menuTitle),
  ["Day of Game", "Name of Opponent", "Location of Game"],
  "asking for the day, opponent, and location",
);
test.assertDeepEqual(queued, [{ action: "Things Parser", draftID: "NEW-1" }], "and queues Things Parser on the new draft");

const scoredDay = new Date();
scoredDay.setDate(scoredDay.getDate() - 2);
useCalendars({ "Fixture Calendar": [calendarEvent("Game: Away vs Applewild", scoredDay)] });
({ team, ui } = makeTeam("fixture-ms", {
  "Day of Game": { button: "today", fieldValues: {} },
  "Name of Opponent": { button: "ok", fieldValues: { opponent: "Old Rivals" } },
  "Location of Game": { button: "Away", fieldValues: {} },
}));
RecordingTemplate.made = [];
team.createGameDayTasks();
test.assertDeepEqual(
  ui.menus[0].menuItems.map((item) => item.data.value),
  ["today", "other"],
  "Game Day Tasks does not list games without a score",
);
useCalendars();

RecordingTemplate.made = [];
queued.length = 0;
({ team, ui } = makeTeam("fixture-us"));
team.createGameDayTasks();
test.assert(ui.messages("info").includes("No game day tasks found."), "a team without a game-day project says so");
test.assertEqual(RecordingTemplate.made.length + queued.length, 0, "and makes nothing");

test.section("Update Roster");

const roster = (title) =>
  fakeDraft("ROSTER", [title, "[[BVR Coaching]]", "_For: 2026-10-20_", "- [x] Recorded", "- [x] Submitted", "---", "", "- [ ] Synthetic Player (7)"].join("\n"));
const verify = (button) => ({ "Please Verify": { button, fieldValues: {} } });
function updateRosterWith(rosterDraft, answersByTitle = {}) {
  ({ team, ui } = makeTeam("fixture-ms", answersByTitle));
  /** @type {any} */ (globalThis).Draft = { find: (uuid) => (uuid == "ROSTER" ? rosterDraft : undefined) };
  fakeEditor = useEditor();
  team.updateRoster();
}

let rosterDraft = roster("# Attendance: FM 2025 Fall");
updateRosterWith(rosterDraft, verify("yes"));
const verifyPrompt = ui.menus[0];
test.assertEqual(verifyPrompt?.menuItems.slice(-1)[0]?.data?.label?.split("\n")[0], "# Attendance: FM 2026 Fall", "last season's roster is shown retitled for the current season");
test.assertEqual(rosterDraft.lines[0], "# Attendance: FM 2026 Fall", "and on yes the title is updated");
test.assertEqual(rosterDraft.lines.slice(-1)[0], "- [ ] Synthetic Player (8)", "everyone moves up a grade");
test.assertEqual(rosterDraft.updates, 1, "the draft is saved");
test.assertDeepEqual(fakeEditor.loaded.map((loaded) => loaded.uuid), ["ROSTER"], "and loaded in the editor");

rosterDraft = roster("# Attendance: FM 2025 Fall");
updateRosterWith(rosterDraft, verify("no"));
test.assertEqual(rosterDraft.updates, 0, "on no, the roster is left alone");
team.updateRoster();
test.assertDeepEqual(
  ui.menus.map((menu) => menu.menuItems.filter((item) => item.type == "label").length),
  [1, 1],
  "asking twice in one run shows the roster once each time",
);

const openRoster = roster("# Attendance: FM 2025 Fall");
const storedRoster = roster("# Attendance: FM 2025 Fall");
/** @type {any} */ (globalThis).Draft = { find: () => storedRoster };
ui = mockBVRUI(verify("yes"));
team = bvrTeam("fixture-ms", { ui, bvr: teamBVR, season: withRoster, openDraft: openRoster });
fakeEditor = useEditor();
team.updateRoster();
test.assertEqual(openRoster.lines[0], "# Attendance: FM 2026 Fall", "when the roster is the open draft, that draft is the one updated");
test.assertEqual(storedRoster.updates, 0, "not a separate copy that Drafts writes over when the step ends");

rosterDraft = roster("# Attendance: FM 2026 Fall");
updateRosterWith(rosterDraft, verify("yes"));
test.assert(ui.messages("info").includes("Roster has already been updated!"), "a roster titled \"# Attendance: <ABBR> <label>\" is already updated");
test.assertEqual(ui.menus.length, 0, "without a prompt");
test.assertEqual(rosterDraft.updates, 0, "or a save");

updateRosterWith(undefined);
test.assert(
  ui.messages("error").includes("Fixture MS's roster draft is not on this device. Wait for Drafts to sync, or start a new roster draft in Edit Season."),
  "a roster draft that is gone is an error",
);

test.section("No roster draft");

const draftLookups = [];
/** @type {any} */ (globalThis).Draft = {
  find: (uuid) => {
    draftLookups.push(uuid);
    return undefined;
  },
};

({ team, ui } = makeTeam("fixture-ms", {}, noRoster));
team.updateRoster();
test.assertDeepEqual(ui.messages("error"), ["Fixture MS has no roster draft. Run Start New Season first."], "Update Roster on a team with no roster draft ID says so");
test.assertDeepEqual(draftLookups, [], "without looking up a draft with no ID");

({ team, ui } = makeTeam("fixture-ms", {}, noRoster));
team.insertPlayerName();
test.assertDeepEqual(ui.messages("error"), ["Fixture MS has no roster draft. Run Start New Season first."], "Insert Player Name gives the same message");
test.assertEqual(ui.menus.length, 0, "and shows no player picker");
test.assertDeepEqual(draftLookups, [], "and looks up nothing");

test.section("Insert Player Name");

fakeEditor = useEditor();
const playerRoster = {
  ...fakeDraft("ROSTER", "# roster"),
  tasks: ["- [x] Recorded", "- [x] Submitted", "- [ ] Synthetic Player (7)", "- [ ] Another Player (8)"].map((line) => ({ line })),
};
/** @type {any} */ (globalThis).Draft = { find: (uuid) => (uuid == "ROSTER" ? playerRoster : undefined) };
({ team, ui } = makeTeam("fixture-ms", { "Choose Player": { button: "ok", fieldValues: { playerName: [1] } } }));
team.insertPlayerName();
test.assertDeepEqual(
  ui.menus[0]?.menuItems.slice(-1)[0]?.data.columns,
  [["Synthetic Player", "Another Player"]],
  "offers the roster's players, without the Recorded and Submitted lines",
);
test.assertEqual(fakeEditor.text, "Another Player ", "and inserts the picked name");
team.insertPlayerName();
test.assertDeepEqual(
  ui.menus.map((menu) => menu.menuItems.filter((item) => item.type == "picker").length),
  [1, 1],
  "asking twice in one run shows one player picker each time",
);

test.section("Things project that makes no draft");

class DraftlessTemplate extends RecordingTemplate {
  draft = undefined;
}
/** @type {any} */ (globalThis).Template = DraftlessTemplate;
queued.length = 0;
({ team, ui } = makeTeam("fixture-us"));
team.createEndOfSeasonTasks();
test.assertDeepEqual(ui.messages("error"), [], "End of Season Tasks adds no error of its own, since Template reports the missing file");
test.assertDeepEqual(queued, [], "and queues nothing");
/** @type {any} */ (globalThis).Template = RecordingTemplate;

test.section("Bus Ride Home");

const attendanceTaken = (date, submitted = "x") =>
  [
    "# Attendance: FM 2026 Fall",
    "[[BVR Coaching]]",
    `_For: ${date}_`,
    "- [x] Recorded",
    `- [${submitted}] Submitted`,
    "---",
    "",
    "- [x] Here Player (7)",
    "- [ ] Absent Player (8)",
  ].join("\n");

const busList = Attendance.flipBusList(attendanceTaken("2026-10-21"));
test.assertEqual(busList.split("\n")[2], "_For: 2026-10-21 · Bus home_", "the date line is marked as the bus list");
test.assertDeepEqual(busList.split("\n").slice(3, 5), ["- [x] Recorded", "- [x] Submitted"], "Recorded and Submitted are left checked");
test.assertDeepEqual(
  busList.split("\n").slice(-2),
  ["- [ ] Here Player (7)", "- [x] Absent Player (8)"],
  "players who were here are unchecked, absent players are checked",
);
test.assertEqual(Attendance.flipBusList(busList), attendanceTaken("2026-10-21"), "flipping again restores today's attendance");

function busRideHomeWith(attendanceDraft) {
  ({ team, ui } = makeTeam("fixture-ms"));
  /** @type {any} */ (globalThis).draft = attendanceDraft;
  fakeEditor = useEditor();
  team.toggleBusList();
}

let busDraft = fakeDraft("ROSTER", attendanceTaken("2026-10-21"));
busRideHomeWith(busDraft);
test.assertEqual(busDraft.lines[8], "- [x] Absent Player (8)", "Bus Ride Home flips today's submitted attendance");
test.assertEqual(busDraft.updates, 1, "the draft is saved");
test.assertEqual(fakeEditor.text, busDraft.content, "and the editor shows the same text");
test.assert(ui.messages("info").includes("Bus list: checked players are not riding the bus."), "and says it is now the bus list");
busRideHomeWith(busDraft);
test.assert(ui.messages("info").includes("Back to today's attendance."), "running it again says it is back to attendance");

for (const [label, content] of [
  ["attendance not yet submitted", attendanceTaken("2026-10-21", " ")],
  ["attendance submitted on an earlier day", attendanceTaken("2026-10-20")],
]) {
  busDraft = fakeDraft("ROSTER", content);
  busRideHomeWith(busDraft);
  test.assertEqual(busDraft.content, content, `${label}: the draft is left alone`);
  test.assert(ui.messages("info").includes("Submit today's attendance before making the bus list."), `${label}: and says to submit first`);
}

test.section("Attendance with no roster draft");

({ team, ui } = makeTeam("fixture-ms", {}, noRoster));
fakeEditor = useEditor();
test.assertEqual(team.takeAttendance(), false, "Record Attendance stops, so nothing is submitted");
test.assertDoesNotThrow(() => team.toggleBusList(), "Bus Ride Home stops without a script error");
test.assertDoesNotThrow(() => team.clearAttendance(), "Clear Attendance stops without a script error");
test.assertDoesNotThrow(() => team.copyPlayerNames(), "Copy Player Names stops without a script error");
test.assertEqual(ui.messages("error").length, 4, "each shows the missing roster error");
test.assertEqual(fakeEditor.text, "", "and nothing reaches the editor");

test.section("roster date line");

const rosterWithDateLine = (dateLine) =>
  ["# Attendance: FM 2026 Fall", "[[BVR Coaching]]", dateLine, "- [ ] Recorded", "- [ ] Submitted", "---", "", "- [ ] Here Player (7)"]
    .filter((line) => line != null)
    .join("\n");
const repairedLines = (dateLine) => Attendance.withDate(rosterWithDateLine(dateLine), "2026-12-05").split("\n");
const repairedHead = ["_For: 2026-12-05_", "- [ ] Recorded", "- [ ] Submitted"];

for (const [label, dateLine] of [
  ["_For_", "_For_"],
  ["_for_", "_for_"],
  ["For:", "For:"],
  ["_For:", "_For:"],
  ["_For:_", "_For:_"],
  ["_For: _", "_For: _"],
  ["a blank line", ""],
]) {
  test.assertDeepEqual(repairedLines(dateLine).slice(2, 5), repairedHead, `${label} on line 3 becomes today's date line`);
}
test.assertDeepEqual(repairedLines(null).slice(2, 5), repairedHead, "a deleted date line is put back above Recorded and Submitted");
test.assertEqual(repairedLines(null).length, rosterWithDateLine("_For: _").split("\n").length, "without losing a line");
test.assertEqual(repairedLines("_For: 2026-12-04 · Bus home_")[2], "_For: 2026-12-05 · Bus home_", "an old date is replaced where it sits");

({ team, ui } = makeTeam("fixture-ms"));
const undatedRoster = { ...fakeDraft("ROSTER", attendanceTaken("2026-10-21").replace("_For: 2026-10-21_", "_For: _")), tasks: [], resetTask: () => true };
/** @type {any} */ (globalThis).draft = undatedRoster;
test.assertEqual(team.takeAttendance(), false, "Record Attendance on a roster with no date starts a new day");
test.assertEqual(undatedRoster.content.split("\n")[2], "_For: 2026-10-21_", "and writes today's date on the _For: line");

const rosterLines = attendanceTaken("2026-10-21").split("\n");
const rosterWithoutDateLine = Object.assign(fakeDraft("ROSTER", rosterLines.filter((line, index) => index != 2).join("\n")), { tasks: [], resetTask: () => true });
/** @type {any} */ (globalThis).draft = rosterWithoutDateLine;
test.assertEqual(team.takeAttendance(), false, "Record Attendance on a roster whose date line was deleted starts a new day");
test.assertDeepEqual(
  rosterWithoutDateLine.content.split("\n"),
  [...rosterLines.slice(0, 2), "_For: 2026-10-21_", ...rosterLines.slice(3)],
  "and puts the date line back, with Recorded and Submitted below it",
);
const repairedRoster = rosterWithoutDateLine.content;
test.assertEqual(team.takeAttendance(), false, "the next run the same day reads it as a normal roster");
test.assertEqual(rosterWithoutDateLine.content, repairedRoster, "so it is not reset again");
test.assert(ui.messages("info").includes("Attendance has already been submitted today."), "and says today's attendance was already submitted");

test.section("Copy Player Names");

const rosterWithBlank = `${attendanceTaken("2026-10-21")}\n- [ ] `;
test.assertDeepEqual(
  Attendance.playerLines(rosterWithBlank),
  ["- [x] Here Player (7)", "- [ ] Absent Player (8)"],
  "every player line is listed, checked or not, without Recorded, Submitted, or a blank checkbox",
);
test.assertEqual(Attendance.nameList(["Here Player", "Absent Player"]), "- Here Player\n- Absent Player", "names become a Markdown list");
test.assertEqual(Attendance.nameList([]), "", "no names make an empty list");

const cleared = Attendance.uncheckPlayers(attendanceTaken("2026-10-21")).split("\n");
test.assertDeepEqual(cleared.slice(2, 5), attendanceTaken("2026-10-21").split("\n").slice(2, 5), "Clear Attendance leaves the date, Recorded, and Submitted lines");
test.assertDeepEqual(cleared.slice(-2), ["- [ ] Here Player (7)", "- [ ] Absent Player (8)"], "Clear Attendance unchecks every player");

test.section("Team.attendanceDraftID");

const rosterOf = (season) => bvrTeam("fixture-team", { bvr: { teamSettingsFile: "../Tests/fixtures/bvr/teams.json" }, season }).attendanceDraftID;
test.assertEqual(rosterOf({ attendanceDraftID: "ROSTER-FROM-SEASON" }), "ROSTER-FROM-SEASON", "the current season's roster draft comes first");
test.assertEqual(rosterOf({ attendanceDraftID: null }), "ROSTER-FROM-TEAMS-YAML", "else the one in teams.yaml");
test.assertEqual(rosterOf(null), "ROSTER-FROM-TEAMS-YAML", "also when there is no current season");

test.section("Team.promoteRoster");

const keptRoster = [
  "# Attendance: TT 2026 Fall",
  "[[BVR Coaching]]",
  "_For: 2026-11-20_",
  "- [x] Recorded",
  "---",
  "- [ ] Synthetic Player (7)",
  "- [ ] Another Player (8)",
  "- [ ] No Grade",
].join("\n");
const fall2027 = "# Attendance: TT 2027 Fall";
const promoted = Team.promoteRoster(keptRoster, fall2027);
test.assertEqual(promoted?.split("\n")[0], fall2027, "the title becomes the current season's");
test.assertDeepEqual(
  promoted?.split("\n").slice(5),
  ["- [ ] Synthetic Player (8)", "- [ ] Another Player (9)", "- [ ] No Grade"],
  "every grade moves up one, other lines stay",
);
test.assertEqual(promoted?.split("\n")[2], "_For: 2026-11-20_", "the date line is left alone");
test.assertEqual(Team.promoteRoster(promoted, fall2027), undefined, "a roster titled for this season is already updated");
test.assertEqual(
  Team.promoteRoster(keptRoster.replace("2026 Fall", "2026 Winter"), "# Attendance: TT 2026 Winter")?.split("\n")[0],
  undefined,
  "the same season in the new year (January) is still already updated",
);

test.section("choosing a team");

const realLoad = TeamFileStore.load;
/** @type {Record<string, string>} */
let teamStates = {};
TeamFileStore.load = (path) => {
  const state = teamStates[path];
  if (state == "broken") throw new Error(`${path} cannot be used`);
  if (state == undefined || state == "none") return undefined;
  const endDate = state == "ended" ? "2000-01-01" : null;
  return new TeamFileStore(savable({ schemaVersion: 1, teamID: path, currentSeason: "s", seasons: { s: { endDate } } }));
};

/** @param {Record<string, string>} states @param {{ pick?: string, allTeams?: boolean, tag?: string }} [options] */
function chooseTeam(states, { pick, allTeams = false, tag } = {}) {
  teamStates = states;
  /** @type {any} */ (globalThis).draft = { hasTag: (t) => t == tag };
  const ui = mockBVRUI(pick ? { "Select Team": { button: pick, fieldValues: {} } } : {});
  const pickerBVR = { ...teamBVR, ui, teamSettingsFile: "../Tests/fixtures/bvr/teams-picker.json", teamFilePath: (id) => id };
  ServiceContainer.getInstance().register("bvr", () => pickerBVR);
  const chosen = new Team("", { allTeams });
  const menu = ui.menus.find((menu) => menu.menuTitle == "Select Team");
  const offered = menu ? menu.menuItems.map((item) => item.data.value) : undefined;
  return { id: chosen.id, offered, message: menu?.menuMessage, infos: ui.messages("info") };
}

let chosen = chooseTeam({ "team-a": "active", "team-b": "ended", "team-c": "none" });
test.assertEqual(chosen.id, "team-a", "the only active team is used");
test.assertEqual(chosen.offered, undefined, "without a prompt");
test.assert(chosen.infos.includes("Using Team A."), "and says which team");

chosen = chooseTeam({ "team-a": "active", "team-b": "ended", "team-c": "active" }, { pick: "team-c" });
test.assertDeepEqual(chosen.offered, ["team-a", "team-c"], "two active teams are offered, and only those");
test.assertEqual(chosen.id, "team-c", "the picked team is used");

chosen = chooseTeam({ "team-a": "ended", "team-b": "none", "team-c": "broken" }, { pick: "team-b" });
test.assertDeepEqual(chosen.offered, ["team-a", "team-b", "team-c"], "with no active team, every team is offered");
test.assertEqual(chosen.message, "No team is in season. Which team would you like to use?", "saying none is in season (ui.yaml's noneActiveMessage)");

chosen = chooseTeam({ "team-a": "active", "team-b": "broken", "team-c": "active" }, { pick: "team-a" });
test.assertDeepEqual(chosen.offered, ["team-a", "team-c"], "an unreadable team file counts as inactive");

chosen = chooseTeam({ "team-a": "active", "team-b": "ended", "team-c": "none" }, { allTeams: true, pick: "team-b" });
test.assertDeepEqual(chosen.offered, ["team-a", "team-b", "team-c"], "allTeams (Start New Season) offers every team");
test.assertEqual(chosen.id, "team-b", "including one between seasons");

chosen = chooseTeam({ "team-a": "active", "team-b": "ended", "team-c": "none" }, { tag: "bvr/b" });
test.assertEqual(chosen.id, "team-b", "a tagged draft picks its team even between seasons");
test.assertEqual(chosen.offered, undefined, "without a prompt");

TeamFileStore.load = realLoad;

test.section("Archive Notes");

/** @returns {any} */
function teamNote(uuid, title) {
  const note = fakeDraft(uuid, `# ${title}\nSee [[bear:Season Notes]]`, ["bvr/fixture/ms"]);
  return Object.assign(note, { displayTitle: title, isTrashed: false, setTemplateTag() {}, processTemplate: () => note.content });
}

/**
 * @param {any[]} notes
 * @param {string[]} buttons
 * @param {{ bearConfirms?: boolean }} [options]
 */
function archiveNotesWith(notes, buttons, { bearConfirms = true } = {}) {
  const queries = [];
  /** @type {any} */ (globalThis).Draft = class {
    static query(...args) {
      queries.push(args);
      return notes;
    }
  };
  const bear = new FakeCallbacks({ succeeds: bearConfirms, failsWith: "cancelled", fallback: bearConfirms ? { identifier: "BEAR-NOTE" } : {} });
  const bearApp = new RecordingApp();
  setDraftsGlobals({ app: bearApp, CallbackURL: bear, context: new RecordingContext() });

  const notesUI = new MockUI({ settings: bvrUISettings, answers: buttons.map((button) => ({ button })) });
  const asked = [];
  const buildMenu = notesUI.buildMenu.bind(notesUI);
  notesUI.buildMenu = (menu) => {
    asked.push(menu.menuMessage);
    return buildMenu(menu);
  };
  bvrTeam("fixture-ms", { ui: notesUI, bvr: teamBVR }).archiveNotes();
  return { queries, asked, sent: bear.opened, infos: notesUI.messages("info"), errors: bearApp.messages("error") };
}

let notes = [teamNote("NOTE-1", "Scouting notes"), teamNote("NOTE-2", "Drill ideas")];
let archived = archiveNotesWith(notes, ["leave", "archive"]);
test.assertDeepEqual(archived.queries, [["", "archive", ["bvr/fixture/ms"]]], "looks for the team's archived drafts by its tag");
test.assertDeepEqual(
  archived.asked.map((message) => message.split("\n").pop()),
  ["Scouting notes", "Drill ideas"],
  "asks about each note by its title",
);
test.assertEqual(notes[0].isTrashed, false, "a note left in place is not trashed");
test.assertEqual(archived.sent.length, 1, "only the archived note goes to Bear");
test.assertEqual(archived.sent[0].baseURL, "bear://x-callback-url/create", "as a new Bear note");
test.assertEqual(archived.sent[0].parameters.text, "# Drill ideas\nSee [[Season Notes]]", "with the note's text and its Bear links made plain");
test.assertDeepEqual(
  [archived.sent[0].parameters.show_window, archived.sent[0].parameters.open_note],
  ["no", "no"],
  "made in the background, so Drafts stays in front for the next note",
);
test.assertEqual(notes[1].isTrashed, true, "and the archived note is trashed");

notes = [teamNote("NOTE-1", "Scouting notes"), teamNote("NOTE-2", "Drill ideas")];
archived = archiveNotesWith(notes, []);
test.assertEqual(archived.asked.length, 1, "cancelling the prompt stops at that note");
test.assertEqual(archived.sent.length + notes.filter((note) => note.isTrashed).length, 0, "and nothing is sent or trashed");

notes = [teamNote("NOTE-1", "Scouting notes"), teamNote("NOTE-2", "Drill ideas")];
archived = archiveNotesWith(notes, ["archive", "archive"], { bearConfirms: false });
test.assertEqual(archived.asked.length, 1, "when Bear does not confirm the note, the next note is not offered");
test.assertEqual(notes[0].isTrashed, false, "and the note is kept");
test.assertDeepEqual(archived.errors, ["Bear Error - create was not confirmed (cancelled)"], "and the error says so");

archived = archiveNotesWith([], []);
test.assertDeepEqual(archived.infos, ["No team drafts were found!"], "with no archived team drafts, says so");
test.assertEqual(archived.asked.length, 0, "without a prompt");

test.summary();
