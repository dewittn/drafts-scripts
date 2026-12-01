require("../Tests/fixtures/assertions.js");
require("modules/bvr/utils/TeamEmailList.js");

const test = new TestAssertions("TeamEmailList");

const messy = [
  "# MSG Team Emails: 2026 Fall",
  "",
  "## Player Emails",
  "Ana <ana@school.org>; ben@school.org,",
  "",
  "## Parent Emails",
  "Rosa Diaz <ROSA@example.com>, , ben@school.org",
  "lee@example.com;; lee@example.com",
  "typo@gmail",
  "",
].join("\n");

test.section("reading the list");

let list = new TeamEmailList(messy);
test.assert(list.hasSections, "finds the sections");
test.assertDeepEqual(
  list.recipients,
  ["ana@school.org", "ben@school.org", "rosa@example.com", "lee@example.com"],
  "players then parents, each address once",
);
test.assertDeepEqual(list.invalid, ["typo@gmail"], "lists malformed addresses");

list = new TeamEmailList("# MS Team Emails\n\n## Player Emails\n\n## Parent Emails\nmom@example.com\n");
test.assertDeepEqual(list.recipients, ["mom@example.com"], "an empty player section is fine");

list = new TeamEmailList("# Notes\n\nmom@example.com");
test.assertFalsy(list.hasSections, "a draft without the headings has no sections");
test.assertDeepEqual(list.recipients, [], "and no recipients");

test.section("cleaning");

test.assertEqual(
  new TeamEmailList(messy).cleanedContent,
  [
    "# MSG Team Emails: 2026 Fall",
    "",
    "## Player Emails",
    "ana@school.org, ben@school.org",
    "",
    "## Parent Emails",
    "rosa@example.com, ben@school.org, lee@example.com",
    "typo@gmail",
    "",
  ].join("\n"),
  "rewrites each section as one list, with malformed addresses on their own line",
);

const cleaned = new TeamEmailList(messy).cleanedContent;
test.assertEqual(new TeamEmailList(cleaned).cleanedContent, cleaned, "cleaning twice changes nothing");

test.assertEqual(
  new TeamEmailList("# T\n\n## Player Emails\n\n## Parent Emails\na@example.com").cleanedContent,
  "# T\n\n## Player Emails\n\n## Parent Emails\na@example.com\n",
  "an empty section stays empty",
);

test.summary();
