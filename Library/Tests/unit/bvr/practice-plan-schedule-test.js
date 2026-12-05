require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-stubs.js");
require("modules/bvr/core/PracticePlan.js");

const test = new TestAssertions("PracticePlan Schedule");

const ymd = (date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

const event = (title, [year, month, day], { hour = 14, notes = "" } = {}) => calendarEvent(title, new Date(year, month - 1, day, hour), { notes });

test.section("isoMonday");

test.assertEqual(PracticePlan.isoMonday(new Date(2026, 2, 2)), Date.UTC(2026, 2, 2), "Monday returns itself (Mar 2, 2026)");
test.assertEqual(PracticePlan.isoMonday(new Date(2026, 2, 19)), Date.UTC(2026, 2, 16), "Thursday Mar 19 → Monday Mar 16");
test.assertEqual(PracticePlan.isoMonday(new Date(2026, 2, 21)), Date.UTC(2026, 2, 16), "Saturday Mar 21 → Monday Mar 16");
test.assertEqual(PracticePlan.isoMonday(new Date(2026, 2, 22)), Date.UTC(2026, 2, 16), "Sunday Mar 22 → Monday Mar 16");

test.section("weekNumber");

/** @type {[string, [number, number, number], number, string][]} */
const seasonWeeks = [
  ["2026-03-02", [2026, 3, 2], 1, "Mar 2 (Mon, start day) → week 1"],
  ["2026-03-02", [2026, 3, 6], 1, "Mar 6 (Fri, same week) → week 1"],
  ["2026-03-02", [2026, 3, 8], 1, "Mar 8 (Sun, same week) → week 1"],
  ["2026-03-02", [2026, 3, 9], 2, "Mar 9 (Mon, next week) → week 2"],
  ["2026-03-02", [2026, 3, 16], 3, "Mar 16 (Mon) → week 3"],
  ["2026-03-02", [2026, 3, 19], 3, "Mar 19 (Thu) → week 3"],
  ["2026-03-02", [2026, 3, 23], 4, "Mar 23 (Mon) → week 4"],
  ["2026-03-02", [2026, 3, 25], 4, "Mar 25 (Wed) → week 4"],
  ["2026-03-04", [2026, 3, 4], 1, "Start Wed Mar 4, current Wed Mar 4 → week 1"],
  ["2026-03-04", [2026, 3, 8], 1, "Start Wed Mar 4, current Sun Mar 8 → week 1 (same ISO week)"],
  ["2026-03-04", [2026, 3, 9], 2, "Start Wed Mar 4, current Mon Mar 9 → week 2"],
  ["2025-12-29", [2026, 1, 5], 2, "Start Dec 29 2025, current Jan 5 2026 → week 2"],
  ["2026-11-16", [2026, 11, 9], 0, "the week before the start is week 0"],
];
seasonWeeks.forEach(([start, [year, month, day], expected, message]) => {
  test.assertEqual(PracticePlan.weekNumber(start, new Date(year, month - 1, day)), expected, message);
});
test.assertThrows(() => PracticePlan.weekNumber("", new Date(2026, 8, 7)), "an empty start date is refused by name", "not a start date");

test.section("planMonday");

test.assertEqual(ymd(PracticePlan.planMonday(new Date(2026, 10, 15, 9))), "2026-11-16", "Sunday plans the coming week");
test.assertEqual(ymd(PracticePlan.planMonday(new Date(2026, 10, 14, 9))), "2026-11-16", "Saturday plans the coming week");
test.assertEqual(ymd(PracticePlan.planMonday(new Date(2026, 10, 18, 9))), "2026-11-16", "Wednesday plans its own week");
test.assertEqual(
  PracticePlan.weekNumber("2026-11-16", PracticePlan.planMonday(new Date(2026, 10, 15, 9))),
  1,
  "a plan made the Sunday before the season starts is week 1, not week 0",
);

test.section("describeEvent");

test.assertEqual(
  PracticePlan.describeEvent(event("Game: Home vs Newton", [2026, 11, 16], { notes: "Main Gym, 4:00" })),
  "**Game: Home vs Newton** (Main Gym, 4:00)",
  "a game shows its title in bold and its notes",
);
test.assertEqual(PracticePlan.describeEvent(event("No Practice", [2026, 11, 20])), "**No Practice**", "no notes, no parentheses");
test.assertEqual(
  PracticePlan.describeEvent(event(" No Practice ", [2026, 11, 20], { notes: "Thanksgiving\n\n break \n" })),
  "**No Practice** (Thanksgiving, break)",
  "note lines join with commas and are trimmed",
);

test.section("scheduleTags");

const monday = new Date(2026, 10, 16);
const events = [
  event("Practice", [2026, 11, 16]),
  event("Game: Away vs Derby", [2026, 11, 16], { hour: 16, notes: "Derby MS" }),
  event("Practice", [2026, 11, 17]),
  event("Team Photos", [2026, 11, 18], { hour: 15 }),
  event("No Practice", [2026, 11, 18], { hour: 8, notes: "Early release" }),
  event("No Practice", [2026, 11, 20], { notes: "Thanksgiving" }),
  event("Game: Home vs Newton", [2026, 11, 23]),
];
const tags = PracticePlan.scheduleTags(events, monday);

test.assertDeepEqual(
  Object.keys(tags),
  ["monday_schedule", "tuesday_schedule", "wednesday_schedule", "thursday_schedule", "friday_schedule", "saturday_schedule", "sunday_schedule"],
  "one tag per day of the week",
);
test.assertEqual(tags.monday_schedule, "- **Game: Away vs Derby** (Derby MS)", "practice is left out of a game day");
test.assertEqual(tags.tuesday_schedule, "- ", "a practice day keeps the empty bullet");
test.assertEqual(tags.wednesday_schedule, "- **No Practice** (Early release)\n- Team Photos", "several events, earliest first; others are not bold");
test.assertEqual(tags.thursday_schedule, "- ", "a day with nothing on the calendar keeps the empty bullet");
test.assertEqual(tags.friday_schedule, "- **No Practice** (Thanksgiving)", "No Practice with its reason");
test.assertEqual(tags.sunday_schedule, "- ", "events from the next week are left out");
test.assertEqual(PracticePlan.scheduleTags([], monday).monday_schedule, "- ", "no calendar events, every day is a practice day");

const allDay = (title, start, endDate) => calendarEvent(title, start, { endDate, isAllDay: true });
const longWeekend = [allDay("Winter Break", new Date(2026, 10, 19), new Date(2026, 10, 23, 23, 59, 59))];
const spanTags = PracticePlan.scheduleTags(longWeekend, monday);
test.assertEqual(spanTags.wednesday_schedule, "- ", "not shown before it starts");
test.assertEqual(spanTags.thursday_schedule, "- Winter Break", "shown on its first day");
test.assertEqual(spanTags.friday_schedule, "- Winter Break", "shown on the days in between");
test.assertEqual(spanTags.sunday_schedule, "- Winter Break", "shown through the end of the week");
test.assertEqual(
  PracticePlan.scheduleTags(longWeekend, new Date(2026, 10, 23)).monday_schedule,
  "- Winter Break",
  "a week it ran into from the week before shows it too",
);
const toMidnight = [allDay("Retreat", new Date(2026, 10, 19), new Date(2026, 10, 21))];
const midnightTags = PracticePlan.scheduleTags(toMidnight, monday);
test.assertEqual(midnightTags.friday_schedule, "- Retreat", "an event ending at midnight covers the day before it");
test.assertEqual(midnightTags.saturday_schedule, "- ", "and not the day it ends at midnight");

test.section("newestFirst");

test.assertDeepEqual(PracticePlan.newestFirst(["W0", "W10", "W2"]), ["W10", "W2", "W0"], "team file weeks, latest first");
test.assertDeepEqual(PracticePlan.newestFirst(["2026W3", "2026W11"]), ["2026W11", "2026W3"], "practicePlans.json keys too");

test.summary();
