require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/bvr-stubs.js");
require("modules/cp/filesystems/CloudFS.js");
require("modules/bvr/utils/TmplSettings.js");
require("modules/bvr/utils/BVRUtilities.js");
require("modules/bvr/core/Season.js");
require("modules/bvr/core/Game.js");
require("modules/bvr/core/Sport.js");
require("modules/bvr/messages/message_factory.js");
require("modules/bvr/storage/TestGameStore.js");
require("modules/bvr/core/GameReportTest.js");

const test = new TestAssertions("Submit Game Report Test");

setDraftsGlobals({ adjustDate: (date) => date });

const { messages: wording } = loadRepoYAML("bvr/ui.yaml").gameReportTest;
const coach = { name: "Fixture Coach", email: "coach@example.com", cell: "555-0100" };

class TaggingTemplate extends RecordingTemplate {
  constructor(settings) {
    super(settings);
    this.draft = /** @type {any} */ ({ uuid: this.draftID, content: "", tags: [], addTag(tag) { this.tags.push(tag); } });
  }
}

function testSetup({ headCoach = "HC", people = { HC: coach }, saved = {}, drafts = {}, openDraft = fakeDraft("OPEN-DRAFT", "") } = {}) {
  RecordingTemplate.made = [];
  /** @type {any} */ (globalThis).Template = TaggingTemplate;
  const ui = mockBVRUI();
  const team = bvrTeam("fixture-us", {
    ui,
    openDraft,
    bvr: { settings: { headCoach }, staff: new Staff(people), formatDateMDY: () => "10-14-2026", gameReportTestFile: "unused" },
  });
  const file = savable({ schemaVersion: 1, games: saved });
  const gameTest = new GameReportTest(team.dependencies);
  gameTest.store = new TestGameStore(file);
  setDraftsGlobals({ Draft: { find: (uuid) => drafts[uuid] } });
  return { ui, team, file, gameTest };
}

const text = new TextMessage({ type: "text", recipients: ["555-0101", "555-0102"], bodyText: "Score" });
const email = new EmailMessage({ type: "email", recipients: ["director@example.com"], ccRecipients: ["att@example.com"], subjectLine: "Report", bodyText: "Score" });
const gameWith = (messages) => /** @type {any} */ ({ gameReportMessages: () => messages });
const addresses = (messages) => messages?.map((message) => [message.constructor.name, message instanceof TextMessage ? message.recipients : message.toRecipients, message instanceof EmailMessage ? message.ccRecipients : undefined]);

test.section("recipients go to the season's head coach");

let setup = testSetup();
test.assertDeepEqual(
  addresses(setup.gameTest.messages(gameWith([text, email]))),
  [["TextMessage", ["555-0100"], undefined], ["EmailMessage", ["coach@example.com"], undefined]],
  "a text goes to the head coach's cell and an email to the head coach's email, with no CC",
);
test.assertDeepEqual(setup.ui.allMessages, [], "with nothing shown");
test.assertDeepEqual([text.recipients, email.ccRecipients], [["555-0101", "555-0102"], ["att@example.com"]], "the real messages are left as built");
test.assertDeepEqual(setup.gameTest.messages(gameWith([])), [], "a team with no message has nothing to send");
test.assertEqual(setup.gameTest.messages(gameWith(undefined)), undefined, "a message set up wrong still stops the run");

setup = testSetup({ people: { HC: { ...coach, cell: undefined } } });
test.assertEqual(setup.gameTest.messages(gameWith([email, text])), undefined, "a head coach with no cell stops a text");
test.assertDeepEqual(setup.ui.allMessages, [["error", BVRUtilities.fill(wording.noContact, { initials: "HC", field: "cell" })]], "with one error naming the coach and the missing field");

setup = testSetup({ people: { HC: { ...coach, email: "" } } });
test.assertEqual(setup.gameTest.messages(gameWith([text, email])), undefined, "a head coach with no email stops an email, even after a text that could go");
test.assertDeepEqual(setup.ui.allMessages.map(([, message]) => message), [BVRUtilities.fill(wording.noContact, { initials: "HC", field: "email" })], "naming the email");

setup = testSetup({ headCoach: null });
test.assertEqual(setup.gameTest.messages(gameWith([text])), undefined, "a season with no head coach sends nothing");
test.assertDeepEqual(setup.ui.allMessages.map(([, message]) => message), [BVRUtilities.fill(wording.noHeadCoach, { team: "Fixture US" })], "and says so");

test.section("forms open for review, never submitted");

const forms = [{ name: "ms-score-report", title: "MS", url: "https://example.com/form", postData: true, fields: [] }];
test.assertDeepEqual(
  setup.gameTest.forms(/** @type {any} */ ({ resolveGoogleForms: () => forms })).map((form) => form.postData),
  [false],
  "a form set to submit directly is opened prefilled instead",
);

test.section("state is saved to the test file only");

setup = testSetup();
const game = Game.fromJSON(setup.team.dependencies, { opponent: "TEST - do not submit", date: "2026-10-14T00:00:00", draftID: "TEST-REPORT", recorded: true });
game.finishStep("message");
setup.gameTest.save(game);
test.assertEqual(setup.file.saves, 1, "the test file is saved");
test.assertDeepEqual(setup.file.games["fixture-us"]?.submittedSteps, { message: true, form: false, shortcut: false }, "with the game's steps, under the team");
test.assertEqual(setup.team.season.store.season?.games.length, 0, "the season record gets nothing");

test.section("which test game a run uses");

const stepsOf = (message, form, shortcut) => ({ message, form, shortcut });
const savedGame = { opponent: "TEST - do not submit", date: "2026-10-13T00:00:00.000Z", draftID: "KEPT", recorded: true, submittedSteps: stepsOf(true, false, true) };
const reportDraft = () => fakeDraft("KEPT", "# Game Report", ["test"]);

setup = testSetup({ saved: { "fixture-us": savedGame }, openDraft: Object.assign(reportDraft(), { isTrashed: true }) });
let found = setup.gameTest.continuedGame();
test.assertDeepEqual([found?.draftID, found?.submittedSteps.form, RecordingTemplate.made.length], ["KEPT", false, 0], "a run from the trashed test report continues its game and its steps, and makes nothing");

setup = testSetup({ saved: { "fixture-us": savedGame }, openDraft: Object.assign(reportDraft(), { isTrashed: false }) });
test.assertEqual(setup.gameTest.continuedGame()?.draftID, "KEPT", "and so does a run from the report before it is trashed");

setup = testSetup({ saved: { "fixture-us": savedGame }, drafts: { KEPT: { isTrashed: false } } });
test.assertEqual(setup.gameTest.continuedGame(), undefined, "a run from any other draft does not continue it, even while the report is kept");

setup = testSetup({ saved: { "other-team": savedGame }, openDraft: reportDraft() });
test.assertEqual(setup.gameTest.continuedGame(), undefined, "nor does another team's test game");

test.section("a fresh test game");

setup = testSetup({ saved: { "fixture-us": savedGame, "other-team": savedGame } });
found = setup.gameTest.createGame();
const made = RecordingTemplate.made[0];
test.assertDeepEqual(
  [found?.opponent, found?.location, found?.score, found?.result, found?.recorded, found?.submitted, found?.formattedDate, found?.draftID],
  ["TEST - do not submit", "Home", ["2", "1"], "Win", true, false, "10-14-2026", "NEW-1"],
  "is today's recorded game against the test opponent, with no step finished",
);
test.assertEqual(made.settings.templateFile, "bvr/game-report.md", "its report comes from the team's game report template");
test.assertDeepEqual([/** @type {any} */ (made.draft)?.tags, made.flaggedWith], [["test"], "red"], "marked as test data");
test.assertDeepEqual(made.steps, ["flag", "archive", "save"], "marked and saved, and not opened until the run has trashed it");
test.assertDeepEqual([setup.file.games["fixture-us"]?.draftID, setup.file.games["other-team"]?.draftID], ["NEW-1", "KEPT"], "it replaces the team's saved test game, and leaves another team's");
test.assertDeepEqual(setup.ui.allMessages, [], "with nothing shown");

/** @type {any} */ (globalThis).Template = class extends TaggingTemplate {
  constructor(settings) {
    super(settings);
    this.draft = undefined;
  }
};
setup.gameTest.store = new TestGameStore(savable({ schemaVersion: 1, games: {} }));
test.assertEqual(setup.gameTest.createGame(), undefined, "a missing report template makes no game");

test.section("the summary");

const summaryWording = loadRepoYAML("bvr/ui.yaml").gameReportTest.summary;
const summaryOf = (run) => GameReportTest.summary(summaryWording, { isNew: false, stepRan: true, ...run }).split("\n");
const none = stepsOf(false, false, false);
const all = stepsOf(true, true, true);

test.assertDeepEqual(
  summaryOf({ isNew: true, before: none, after: all }),
  [summaryWording.newGame, "Messages: sent", "Google Form: answered Yes", "Complete Game Day Tasks: ran", summaryWording.next],
  "a fresh game that runs every step lists each outcome",
);
test.assertDeepEqual(
  summaryOf({ isNew: true, before: none, after: none }),
  [summaryWording.newGame, "Messages: not sent", "Google Form: answered No or not opened", "Complete Game Day Tasks: did not run", summaryWording.next],
  "and says which did not finish",
);
test.assertDeepEqual(
  summaryOf({ before: stepsOf(false, true, true), after: all }),
  [summaryWording.continuedGame, "Done before this run: Google Form, Complete Game Day Tasks.", "Messages: sent", summaryWording.next],
  "a continued game names the steps done before and lists only the steps this run did",
);
test.assertDeepEqual(
  summaryOf({ before: all, after: all }),
  [summaryWording.continuedGame, "Done before this run: messages, Google Form, Complete Game Day Tasks.", summaryWording.repeated, summaryWording.next],
  "a fully submitted game says only the checked steps ran again",
);
test.assertDeepEqual(
  summaryOf({ before: all, after: all, stepRan: false }),
  [summaryWording.continuedGame, "Done before this run: messages, Google Form, Complete Game Day Tasks.", summaryWording.stopped, summaryWording.next],
  "a cancelled Game Already Submitted prompt says nothing ran",
);
test.assertDeepEqual(
  summaryOf({ isNew: true, before: none, after: none, stepRan: false }),
  [summaryWording.newGame, summaryWording.stopped, summaryWording.next],
  "and so does a run stopped by an error, without repeating it",
);

test.section("the test file");

test.assertEqual(TestGameStore.validate({ schemaVersion: 1, games: {} }), undefined, "an empty file is usable");
test.assertEqual(TestGameStore.validate(null), "the file is empty or not a JSON object", "a half-synced file is not");
test.assertEqual(TestGameStore.validate({ schemaVersion: 2, games: {} }), "unknown schemaVersion 2", "nor is another schema");
test.assertEqual(TestGameStore.validate({ schemaVersion: 1 }), "games is missing or not an object", "nor a file with no games");

setup = testSetup();
const halfSynced = new GameReportTest({ ...setup.team.dependencies, bvr: /** @type {any} */ ({ ...setup.team.bvr, ui: setup.ui, gameReportTestFile: "../Tests/fixtures/bvr/team-file-half-synced.json" }) });
test.assertThrows(() => halfSynced.store, "a half-synced test file stops the run", "cannot be used");
test.assertEqual(setup.ui.allMessages[0]?.[0], "error", "with an error shown first");

test.summary();
