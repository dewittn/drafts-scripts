require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/drafts-globals.js");

setDraftsGlobals({ Template: RecordingTemplate });
require("modules/nr/NewEmail.js");

const test = new TestAssertions("NewEmail");

/** @type {NewEmailSettings} */
const settings = {
  templateFile: "nr/new-email.mustache",
  draftTags: ["email"],
  messages: { missingName: "Enter the name.", invalidAddress: '"[[address]]" is not valid.' },
  menuSettings: {
    menuTitle: "New Email",
    menuMessage: "Who is this email to?",
    menuItems: [
      { type: "textField", data: { name: "name", label: "Name" } },
      { type: "textField", data: { name: "email", label: "Email Address" } },
      { type: "button", data: { name: "Create", value: "create" } },
    ],
  },
};

function run(replies) {
  RecordingTemplate.made = [];
  const ui = createMockUI({ answers: replies });
  const result = new NewEmail(settings, ui).create();
  return { ui, result, made: RecordingTemplate.made[0] };
}

const initialText = (menu, name) => menu.menuItems.find((item) => item.data.name == name).data.initialText;

test.section("create()");

let outcome = run([{ fieldValues: { name: " Jane Smith ", email: " jane@example.com " } }]);
test.assertEqual(RecordingTemplate.made.length, 1, "creates one draft");
test.assertEqual(outcome.made?.settings.templateFile, "nr/new-email.mustache", "uses the configured template");
test.assertDeepEqual(
  outcome.made?.settings.templateTags,
  { name: "Jane Smith", email: "jane@example.com" },
  "trimmed name and address become template tags",
);
test.assertDeepEqual(outcome.made?.settings.draftTags, ["email"], "tags the draft");
test.assertIncludes(outcome.made?.steps, "archive", "archives the draft");
test.assertIncludes(outcome.made?.steps, "save", "saves the draft");
test.assertIncludes(outcome.made?.steps, "activate", "opens the draft");
test.assertEqual(outcome.ui.menus.length, 1, "asks once when the answers are fine");

outcome = run([{ fieldValues: { name: "Jane", email: "" } }]);
test.assertEqual(outcome.made?.settings.templateTags.email, "", "a blank address is allowed");
test.assertEqual(outcome.ui.menus.length, 1, "a blank address does not ask again");

outcome = run([{ fieldValues: { name: "Jane", email: "Jane Smith <jane@example.com>" } }]);
test.assertEqual(outcome.ui.menus.length, 1, "accepts a name and address form");

test.section("Asking again");

outcome = run([
  { fieldValues: { name: "Jane", email: "jane@nowhere" } },
  { fieldValues: { name: "Jane", email: "jane@example.com" } },
]);
test.assertEqual(outcome.ui.menus.length, 2, "asks again for an invalid address");
test.assertEqual(outcome.ui.menus[1].menuMessage, '"jane@nowhere" is not valid.', "shows the typed address");
test.assertEqual(initialText(outcome.ui.menus[1], "name"), "Jane", "keeps the typed name");
test.assertEqual(initialText(outcome.ui.menus[1], "email"), "jane@nowhere", "keeps the typed address");
test.assertEqual(outcome.made?.settings.templateTags.email, "jane@example.com", "uses the corrected address");

outcome = run([
  { fieldValues: { name: "  ", email: "jane@example.com" } },
  { fieldValues: { name: "Jane", email: "jane@example.com" } },
]);
test.assertEqual(outcome.ui.menus[1].menuMessage, "Enter the name.", "asks again for a blank name");
test.assertEqual(RecordingTemplate.made.length, 1, "creates one draft after the retry");
test.assertEqual(settings.menuSettings.menuItems[0].data.initialText, undefined, "the settings are not changed");

test.section("Stopping early");

outcome = run([{ shown: false }]);
test.assertEqual(outcome.result, false, "cancel returns false");
test.assertEqual(RecordingTemplate.made.length, 0, "cancel creates no draft");

outcome = run([
  { fieldValues: { name: "", email: "" } },
  { shown: false },
]);
test.assertEqual(RecordingTemplate.made.length, 0, "cancel on a retry creates no draft");

RecordingTemplate.text = undefined;
outcome = run([{ fieldValues: { name: "Jane", email: "" } }]);
test.assertEqual(outcome.ui.menus.length, 0, "a missing template stops before prompting");
test.assertEqual(outcome.ui.messages("error").length, 1, "a missing template shows an error");
RecordingTemplate.text = "template text";

test.section("EmailDraft reads the result");

const template = FileManager.createCloud().readString(`/Library/Templates/${settings.templateFile}`);
const janeTags = run([{ fieldValues: { name: "Jane Smith", email: "jane@example.com" } }]).made?.settings.templateTags ?? {};
const renderedEmail = Object.entries(janeTags).reduce((text, [tag, value]) => text.replaceAll(`{{{${tag}}}}`, `${value}`), template);
test.assertEqual(renderedEmail.includes("{{"), false, "the template uses only the tags NewEmail sets");
const email = new EmailDraft(renderedEmail);
test.assertEqual(email.subject, "", "blank subject, so Send to Fastmail asks for it");
test.assertDeepEqual(email.recipients, [{ name: "Jane Smith", email: "jane@example.com" }], "reads the recipient");
test.assertEqual(email.body, "Hello Jane Smith,", "the heading and fields stay out of the body");

test.summary();
