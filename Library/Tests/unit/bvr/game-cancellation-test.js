require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-stubs.js");
require("modules/bvr/core/GameCancellation.js");

const test = new TestAssertions("GameCancellation");

const wording = loadRepoYAML("bvr/ui.yaml").cancelGame.wording;
const tuesday = new Date(2026, 11, 1, 15, 30);
const wednesday = new Date(2026, 11, 2, 15, 30);
const applewild = { date: wednesday, opponent: "Applewild", location: "Away" };

test.section("wording");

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
class RecordingTeamEmail extends TeamEmail {
  /** @param {Partial<TeamEmailMessage>} email */
  create(email) {
    created.push(email);
  }
}
let calendarEvents = [];
/** @type {any} */ (globalThis).Calendar = {
  find: (name) =>
    name == "Fixture Calendar"
      ? { events: (start, end) => calendarEvents.filter((e) => e.startDate >= start && e.startDate < end) }
      : undefined,
};

const coaches = new Staff({ NE: { coachName: "Coach Nelson" }, AM: { coachName: "Coach Amy" } });

function run({ events = [], responses = {}, teamID = "fixture-ms" } = {}) {
  created = [];
  calendarEvents = events;
  const ui = mockBVRUI(responses);
  const team = bvrTeam(teamID, { ui, bvr: { staff: coaches }, season: { coaches: { head: "NE", assistants: ["AM"] } } });
  new GameCancellation(team.dependencies, new RecordingTeamEmail(team.dependencies)).create(new Date(2026, 11, 1, 12));
  return ui;
}
const twoGames = [
  { title: "Game: Home vs Milton", startDate: tuesday },
  { title: "Game: Away vs Applewild", startDate: wednesday },
];
const pick = (button) => ({ "Cancel Game": { button } });

let ui = run({ events: twoGames, responses: pick("game-1") });
const buttons = ui.menus[0].menuItems.map((item) => item.data.name);
test.assertDeepEqual(buttons, ["Tuesday 12/1 vs Milton", "Wednesday 12/2 vs Applewild", "Pick a Date"], "lists the upcoming games and Pick a Date");
test.assertEqual(created[0]?.subject, "Game Canceled (Wednesday 12/2)", "emails the team about the picked game");
test.assert(created[0]?.body.endsWith("Coach Nelson and Coach Amy"), "signed by the season's coaches");

ui = run({ events: twoGames });
test.assertEqual(created.length, 0, "cancelling the picker sends nothing");

ui = run({ events: twoGames, responses: { "Cancel Game": { button: "pick", fieldValues: { date: wednesday } } } });
test.assertEqual(created[0]?.subject, "Game Canceled (Wednesday 12/2)", "Pick a Date finds the game on that day");

ui = run({ events: twoGames, responses: { "Cancel Game": { button: "pick", fieldValues: { date: new Date(2026, 11, 4) } } } });
test.assertEqual(created.length, 0, "a day with no game sends nothing");
test.assert(
  ui.allMessages.some(([, message]) => message == "There is no game on the calendar on Friday 12/4."),
  "and says so",
);

ui = run({ teamID: "fixture-us" });
test.assert(ui.messages("error").length > 0, "a missing calendar is an error");

test.summary();
