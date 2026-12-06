require("../Tests/fixtures/assertions.js");
require("modules/nr/ItemsToPack.js");

const test = new TestAssertions("ItemsToPack");

test.section("templateTags()");

const deadlines = [
  new Date(2026, 10, 1),
  new Date(2026, 2, 1),
  new Date(2028, 2, 1),
  new Date(2027, 0, 1),
  new Date(2026, 2, 10, 23, 30),
].map((departure) => [departure.toDateString(), ItemsToPack.templateTags("Lisbon", departure).deadline]);
test.assertDeepEqual(
  deadlines,
  [
    ["Sun Nov 01 2026", "2026-10-31"],
    ["Sun Mar 01 2026", "2026-02-28"],
    ["Wed Mar 01 2028", "2028-02-29"],
    ["Fri Jan 01 2027", "2026-12-31"],
    ["Tue Mar 10 2026", "2026-03-09"],
  ],
  "the deadline is the day before departure across a month, a leap day and a year, whatever the time of day",
);
test.assertEqual(ItemsToPack.templateTags("Lisbon", new Date(2026, 9, 21)).destination, "Lisbon", "the destination is passed through");

test.summary();
