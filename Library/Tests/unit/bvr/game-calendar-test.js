require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-stubs.js");
require("modules/bvr/utils/GameCalendar.js");

const test = new TestAssertions("GameCalendar");

const at = (day, hour = 16) => new Date(2026, 11, day, hour);
const event = (title, day, hour) => ({ title, startDate: at(day, hour) });
let requested = [];
const calendarWith = (events) =>
  new GameCalendar({
    events: (start, end) => {
      requested.push([start, end]);
      return events.filter((e) => e.startDate >= start && e.startDate <= end);
    },
  });

test.section("reading events");

test.assertDeepEqual(
  GameCalendar.gamesIn([event("Practice", 1), event("Game: Away vs Applewild", 2), event("Game Day Bus", 2)]),
  [{ date: at(2), opponent: "Applewild", location: "Away" }],
  "keeps only game events, with their opponent and location",
);
test.assertEqual(GameCalendar.dayLabel(at(2)), "Wednesday 12/2", "names the day and date");

test.section("upcoming games");

const season = [
  event("Game: Home vs Milton", 1, 8),
  event("Game: Away vs Applewild", 1, 16),
  event("Practice", 2),
  event("Game: Home vs Rivers", 3),
  event("Game: Away vs Groton", 5),
  event("Game: Home vs Pingree", 8),
  event("Game: Away vs Brooks", 10),
];
let now = at(1, 12);
let calendar = calendarWith(season);
test.assertDeepEqual(
  calendar.upcoming(now, { count: 4, daysAhead: 21 }).map((g) => g.opponent),
  ["Applewild", "Rivers", "Groton", "Pingree"],
  "the next four games, with today's game listed until it starts",
);
test.assertEqual(requested[0][0].getHours(), 0, "reading from the start of today");
test.assertEqual(
  calendar.upcoming(at(1, 17), { count: 4, daysAhead: 21 })[0].opponent,
  "Rivers",
  "today's game drops off once it has started",
);

test.section("games without a score");

now = at(10, 20);
const recorded = [{ date: at(5).toISOString(), opponent: "groton " }];
test.assertDeepEqual(
  calendar.unreported(now, recorded, { count: 4, daysBack: 14 }).map((g) => g.opponent),
  ["Brooks", "Pingree", "Rivers", "Applewild"],
  "the four most recent games without a score, newest first",
);
test.assertDeepEqual(
  calendar.unreported(at(10, 12), [], { count: 2, daysBack: 14 }).map((g) => g.opponent),
  ["Pingree", "Groton"],
  "a game later today has not happened yet",
);
test.assert(GameCalendar.isRecorded({ date: at(5, 9), opponent: "Groton" }, recorded), "a score on the same day for the same opponent counts");
test.assertFalsy(GameCalendar.isRecorded({ date: at(5), opponent: "Milton" }, recorded), "another opponent that day does not");

test.section("picking");

const games = [{ date: at(2), opponent: "Applewild", location: "Away" }];
/** @type {GamePickMenu} */
const menu = { menuSettings: { menuTitle: "Pick", menuItems: [{ type: "button", data: { name: "Pick a Date", value: "pick" } }] }, button: "{day} vs {opponent}" };

let ui = mockBVRUI({ Pick: { button: "game-0" } });
test.assertDeepEqual(GameCalendar.pick(ui, games, menu), { game: games[0] }, "a game button returns that game");
test.assertDeepEqual(
  ui.getInteractionsByType("buildMenu")[0].menuSettings.menuItems.map((item) => item.data.name),
  ["Wednesday 12/2 vs Applewild", "Pick a Date"],
  "games come before the other buttons",
);
test.assertDeepEqual(GameCalendar.pick(mockBVRUI({ Pick: { button: "pick" } }), games, menu), { choice: "pick" }, "another button returns its value");
test.assertEqual(GameCalendar.pick(mockBVRUI({}), games, menu), undefined, "cancelling returns nothing");

test.summary();
