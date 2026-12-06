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

let created = 0;
let fakeApp = new RecordingApp();
let runContext = new RecordingContext();

function reset() {
  created = 0;
  fakeApp = new RecordingApp();
  runContext = new RecordingContext();
  setDraftsGlobals({
    app: fakeApp,
    context: runContext,
    Draft: { create: () => (created++, { addTag: () => {}, setTemplateTag: () => {}, processTemplate: (text) => text }) },
  });
}

const missingMessage = 'The template file "nr/no-such-template.md" is missing. Nothing was made or changed.';

test.section("a missing template file");

reset();
const missing = new Template({ templateFile: "nr/no-such-template.md", draftTags: ["things"] });
test.assertEqual(created, 0, "makes no draft");
test.assertEqual(missing.templateMissing, true, "says its template is missing");
test.assertDeepEqual(fakeApp.messages("error"), [missingMessage], "shows one error that names the file");
test.assertIncludes(fakeApp.copied[0]?.split("\n") ?? [], '- templateFile: "/Library/Templates/nr/no-such-template.md"', "and copies the full path with the error");
test.assertDeepEqual(runContext.stops, [["cancel", missingMessage]], "cancels the run");
test.assertDoesNotThrow(() => missing.archive().flag("red").save().activate(), "archive, flag, save and activate do nothing");
test.assertEqual(missing.content, "", "and its content is empty, not undefined");

reset();
const found = new Template({ templateFile: "nr/items-to-pack.md" });
test.assertEqual(created, 1, "a template file that exists makes a draft");
test.assertEqual(found.templateMissing, false, "and is not missing");
test.assertDeepEqual(fakeApp.messages("error"), [], "with no error");

test.section("Template.available()");

reset();
test.assertEqual(Template.available("nr/items-to-pack.md", undefined), true, "is true when every named file exists, skipping unset ones");
test.assertDeepEqual(runContext.stops, [], "and does not stop the run");

reset();
test.assertEqual(Template.available("nr/items-to-pack.md", "nr/no-such-template.md"), false, "is false when one is missing");
test.assertDeepEqual(fakeApp.messages("error"), [missingMessage], "and names the missing file");
test.assertDeepEqual(runContext.stops, [["cancel", missingMessage]], "and cancels the run");

test.summary();
