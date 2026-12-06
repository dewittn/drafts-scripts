require("../Tests/fixtures/assertions.js");
require("shared/libraries/Dates.js");

const test = new TestAssertions("Dates");

test.section("formatYMD() and formatMDY()");

test.assertEqual(Dates.formatYMD(new Date(2026, 2, 5)), "2026-03-05", "a one-digit month and day are zero-padded, year first");
test.assertEqual(Dates.formatYMD(new Date(2026, 11, 25)), "2026-12-25", "a two-digit month and day are written as they are");
test.assertEqual(Dates.formatMDY(new Date(2026, 2, 5)), "03-05-2026", "the month-first form pads the same way, year last");

test.summary();
