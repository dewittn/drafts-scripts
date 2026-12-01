require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-stubs.js");
require("modules/bvr/core/GameCancellation.js");

const test = new TestAssertions("GameCancellation");

const wording = loadRepoYAML("bvr/ui.yaml").cancelGame.wording;
const tuesday = new Date(2026, 11, 1, 15, 30);
const wednesday = new Date(2026, 11, 2, 15, 30);
const applewild = { date: wednesday, opponent: "Applewild", location: "Away" };

test.section("reading the calendar");

test.assertDeepEqual(
  GameCancellation.upcomingGames([
    { title: "Practice", startDate: tuesday },
    { title: "Game: Away vs Applewild", startDate: wednesday },
    { title: "Game Day Bus", startDate: wednesday },
  ]),
  [applewild],
  "keeps only game events, with their opponent and location",
);

test.section("wording");

test.assertEqual(GameCancellation.dayLabel(wednesday), "Wednesday 12/2", "names the day and date");
test.assertEqual(GameCancellation.when(wednesday, new Date(2026, 11, 2, 7)), "today", "a game later today is today's");
test.assertEqual(GameCancellation.when(wednesday, new Date(2026, 11, 1, 23)), "tomorrow", "a game the next day is tomorrow's");
test.assertEqual(GameCancellation.when(new Date(2026, 11, 5), tuesday), "later", "anything after that is by date");
test.assertEqual(GameCancellation.when(new Date(2027, 0, 1), new Date(2026, 11, 31)), "tomorrow", "across a year end");

let message = GameCancellation.message(applewild, wording, { today: tuesday, signOff: "Coach Nelson" });
test.assertEqual(message.subject, "Game Canceled (Wednesday 12/2)", "the subject names the day");
test.assert(
  message.body.includes("Quick update: Tomorrow's game, Wednesday 12/2, against Applewild has been canceled."),
  "a game tomorrow says Tomorrow's",
);
test.assert(message.body.startsWith("Hello,"), "opens with a greeting");
test.assert(message.body.endsWith("Coach Nelson"), "signs off with the coaches");

message = GameCancellation.message(applewild, wording, { today: wednesday, signOff: "" });
test.assert(message.body.includes("Today's game, Wednesday 12/2, against"), "a game today says Today's");

message = GameCancellation.message(applewild, wording, { today: new Date(2026, 10, 28), signOff: "" });
test.assert(message.body.includes("Our game on Wednesday 12/2 against Applewild"), "a later game is named by date");

test.section("picking a game");

let created = [];
const teamEmail = { create: (email) => created.push(email) };
let calendarEvents = [];
let calendarRange = [];
/** @type {any} */ (globalThis).Calendar = {
  find: (name) =>
    name == "MSG Soccer"
      ? { events: (start, end) => (calendarRange.push([start, end]), calendarEvents) }
      : undefined,
};

function run({ events = [], button = "1", calendar = "MSG Soccer", cancel = false } = {}) {
  created = [];
  calendarRange = [];
  calendarEvents = events;
  const ui = mockBVRUI(cancel ? {} : { "Cancel Game": { button } });
  const team = { calendar, coachNames: ["Coach Nelson", "Coach Amy"] };
  new GameCancellation({ bvr: { ui }, team, tmplSettings: {} }, /** @type {any} */ (teamEmail)).create(tuesday);
  return ui;
}
const twoGames = [
  { title: "Game: Home vs Milton", startDate: tuesday },
  { title: "Game: Away vs Applewild", startDate: wednesday },
];

let ui = run({ events: twoGames });
const buttons = ui.getInteractionsByType("buildMenu")[0].menuSettings.menuItems.map((item) => item.data.name);
test.assertDeepEqual(buttons, ["Tuesday 12/1 vs Milton", "Wednesday 12/2 vs Applewild"], "lists each game as a button");
test.assertEqual(calendarRange[0][0].getHours(), 0, "starting from the start of today");
test.assertEqual(calendarRange[0][1].getDate(), 22, "through the days ahead in ui.yaml");
test.assertEqual(created[0]?.subject, "Game Canceled (Wednesday 12/2)", "emails the team about the picked game");
test.assert(created[0]?.body.endsWith("Coach Nelson and Coach Amy"), "signed by the season's coaches");

ui = run({ events: twoGames, cancel: true });
test.assertEqual(created.length, 0, "cancelling the picker sends nothing");

ui = run({ events: [{ title: "Practice", startDate: tuesday }] });
test.assertEqual(created.length, 0, "no games makes no email");
test.assert(
  ui.getInteractionsByType("appMessage").some((m) => m.message == "No games on the calendar in the next 21 days."),
  "and says so",
);

ui = run({ calendar: "Missing" });
test.assert(ui.getInteractionsByType("appMessage").some((m) => m.messageType == "error"), "a missing calendar is an error");

test.summary();
