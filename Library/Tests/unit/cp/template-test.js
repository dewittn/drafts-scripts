require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");
require("modules/cp/templates/Template.js");

const test = new TestAssertions("Template");

setDraftsGlobals({ Draft: { create: () => ({}) } });

test.section("flag()");

const flagTypeFor = (color) => new Template({}).flag(color).draft.flagType;
test.assertEqual(flagTypeFor("red"), 1, "red is Drafts flagType 1");
test.assertEqual(flagTypeFor("Orange"), 0, "names are case-insensitive, orange is 0");
test.assertEqual(flagTypeFor("gray"), 6, "gray is 6");
test.assertEqual(flagTypeFor("crimson"), undefined, "an unknown color leaves the draft unflagged");

test.summary();
