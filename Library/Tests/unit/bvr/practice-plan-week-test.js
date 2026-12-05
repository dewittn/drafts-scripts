require("../Tests/fixtures/assertions.js");
require("modules/bvr/core/PracticePlan.js");

const pad = (value) => `${value}`.padStart(2, "0");
const ymd = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const getISOMonday = (date) => PracticePlan.isoMonday(date);

const getCurrentWeek = (currentDate, startDate) => PracticePlan.weekNumber(ymd(startDate), currentDate);

const test = new TestAssertions("PracticePlan Week Calculation");

test.section("getISOMonday");

test.assertEqual(
  getISOMonday(new Date(2026, 2, 2)),
  Date.UTC(2026, 2, 2),
  "Monday returns itself (Mar 2, 2026)",
);

test.assertEqual(
  getISOMonday(new Date(2026, 2, 19)),
  Date.UTC(2026, 2, 16),
  "Thursday Mar 19 → Monday Mar 16",
);

test.assertEqual(
  getISOMonday(new Date(2026, 2, 22)),
  Date.UTC(2026, 2, 16),
  "Sunday Mar 22 → Monday Mar 16",
);

test.assertEqual(
  getISOMonday(new Date(2026, 2, 21)),
  Date.UTC(2026, 2, 16),
  "Saturday Mar 21 → Monday Mar 16",
);

test.section("Season Week (start: Mar 2, 2026)");

const seasonStart = new Date(2026, 2, 2);

test.assertEqual(
  getCurrentWeek(new Date(2026, 2, 2), seasonStart),
  1,
  "Mar 2 (Mon, start day) → week 1",
);

test.assertEqual(
  getCurrentWeek(new Date(2026, 2, 6), seasonStart),
  1,
  "Mar 6 (Fri, same week) → week 1",
);

test.assertEqual(
  getCurrentWeek(new Date(2026, 2, 8), seasonStart),
  1,
  "Mar 8 (Sun, same week) → week 1",
);

test.assertEqual(
  getCurrentWeek(new Date(2026, 2, 9), seasonStart),
  2,
  "Mar 9 (Mon, next week) → week 2",
);

test.assertEqual(
  getCurrentWeek(new Date(2026, 2, 16), seasonStart),
  3,
  "Mar 16 (Mon) → week 3",
);

test.assertEqual(
  getCurrentWeek(new Date(2026, 2, 19), seasonStart),
  3,
  "Mar 19 (Thu) → week 3",
);

test.assertEqual(
  getCurrentWeek(new Date(2026, 2, 23), seasonStart),
  4,
  "Mar 23 (Mon) → week 4",
);

test.assertEqual(
  getCurrentWeek(new Date(2026, 2, 25), seasonStart),
  4,
  "Mar 25 (Wed) → week 4",
);

test.section("Season start on non-Monday");

const wedStart = new Date(2026, 2, 4);

test.assertEqual(
  getCurrentWeek(new Date(2026, 2, 4), wedStart),
  1,
  "Start Wed Mar 4, current Wed Mar 4 → week 1",
);

test.assertEqual(
  getCurrentWeek(new Date(2026, 2, 8), wedStart),
  1,
  "Start Wed Mar 4, current Sun Mar 8 → week 1 (same ISO week)",
);

test.assertEqual(
  getCurrentWeek(new Date(2026, 2, 9), wedStart),
  2,
  "Start Wed Mar 4, current Mon Mar 9 → week 2",
);

test.section("Year Boundary");

const decStart = new Date(2025, 11, 29);

test.assertEqual(
  getCurrentWeek(new Date(2026, 0, 5), decStart),
  2,
  "Start Dec 29 2025, current Jan 5 2026 → week 2",
);

test.summary();
