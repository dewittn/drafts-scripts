require("../Tests/fixtures/assertions.js");
require("shared/libraries/MarkdownSections.js");

const test = new TestAssertions("MarkdownSections");

const lines = ["# Title", "## Agenda", "a", "### Goals", "b", "### To-Dos", "c", "#### Detail", "d", "### Later", "e", "## Thoughts", "f"];

test.section("section bodies");

test.assertDeepEqual(MarkdownSections.body(lines, "### To-Dos"), ["c", "#### Detail", "d"], "ends a section at the next heading of its level");
test.assertDeepEqual(MarkdownSections.body(lines, "### Later"), ["e"], "ends a section at a higher-level heading");
test.assertDeepEqual(
  MarkdownSections.body(lines, "## Agenda"),
  ["a", "### Goals", "b", "### To-Dos", "c", "#### Detail", "d", "### Later", "e"],
  "keeps lower-level headings inside a section"
);
test.assertEqual(MarkdownSections.body(lines, "### Missing"), undefined, "returns undefined for a missing heading");
test.assertDeepEqual(MarkdownSections.body(["## A", "#hashtag line", "## B"], "## A"), ["#hashtag line"], "does not take #words for headings");

test.section("removing a section");

test.assertDeepEqual(
  MarkdownSections.removeSection(lines, "### To-Dos"),
  ["# Title", "## Agenda", "a", "### Goals", "b", "### Later", "e", "## Thoughts", "f"],
  "removes the heading and its body"
);
test.assertDeepEqual(MarkdownSections.removeSection(lines, "### Missing"), lines, "leaves the lines alone when the heading is missing");

test.section("replacing parts of a game report");

const report = [
  "# Game Report: TT vs Old Rivals (10/1/2026)",
  "",
  "## Team",
  "",
  "Test Team",
  "",
  "## Opponent",
  "",
  "Old Rivals",
  "",
  "## Result",
  "",
  "Win",
  "",
  "## Score",
  "",
  "4 - 2",
  "",
  "## Highlights?",
  "_Check for grammar._",
  "Great defense.  ",
  "",
  "## Other/Comments",
  "Bus was late.",
];
const freshReport = [
  "# Game Report: TT vs New Rivals (10/1/2026)",
  "",
  "## Team",
  "",
  "Test Team",
  "",
  "## Opponent",
  "",
  "New Rivals",
  "",
  "## Result",
  "",
  "Loss",
  "",
  "## Score",
  "",
  "1 - 2",
  "",
  "## Highlights?",
  "_Check for grammar._",
  "",
  "## Other/Comments",
  "",
];
const sections = ["## Opponent", "## Result", "## Score"];

test.assertDeepEqual(MarkdownSections.body(report, "## Other/Comments"), ["Bus was late."], "the last body runs to the end");
test.assertDeepEqual(
  MarkdownSections.replaceBody(["## A", "old", "## B", "keep"], "## A", ["new", "lines"]),
  ["## A", "new", "lines", "## B", "keep"],
  "replaceBody swaps only that section's body",
);
test.assertDeepEqual(MarkdownSections.replaceTitle(["intro", "# Old", "x"], "# New"), ["intro", "# New", "x"], "replaceTitle swaps the first # line");

let transplanted = MarkdownSections.transplant(report, freshReport, sections);
test.assertEqual(transplanted.lines[0], "# Game Report: TT vs New Rivals (10/1/2026)", "the title comes from the rendered report");
test.assertDeepEqual(MarkdownSections.body(transplanted.lines, "## Opponent"), ["", "New Rivals", ""], "Opponent is replaced");
test.assertDeepEqual(MarkdownSections.body(transplanted.lines, "## Result"), ["", "Loss", ""], "Result is replaced");
test.assertDeepEqual(MarkdownSections.body(transplanted.lines, "## Score"), ["", "1 - 2", ""], "Score is replaced");
test.assertDeepEqual(transplanted.lines.slice(18), report.slice(18), "Highlights and Other/Comments are untouched, trailing spaces and all");
test.assertDeepEqual(transplanted.lines.slice(1, 6), report.slice(1, 6), "Team is untouched");
test.assertDeepEqual(transplanted.missing, [], "nothing is missing");
test.assertEqual(report[8], "Old Rivals", "the lines passed in are not changed");

const noScore = report.filter((line, i) => i < 14 || i > 17);
transplanted = MarkdownSections.transplant(noScore, freshReport, sections);
test.assertDeepEqual(transplanted.missing, ["## Score"], "a heading missing from the draft is reported");
test.assertDeepEqual(transplanted.lines.slice(14), noScore.slice(14), "and everything after it is left alone");
test.assertDeepEqual(MarkdownSections.body(transplanted.lines, "## Result"), ["", "Loss", ""], "the other sections are still replaced");

transplanted = MarkdownSections.transplant(report.slice(1), freshReport, sections);
test.assertDeepEqual(transplanted.missing, ["title"], "a draft with no title line reports it");

test.summary();
