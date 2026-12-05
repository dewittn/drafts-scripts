require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/drafts-globals.js");

/** @type {any} */ (globalThis).Gmail = class {
  createDraft() {
    return { success: true, id: "draft1" };
  }
};
require("modules/nr/GmailSender.js");

const test = new TestAssertions("GmailSender");

/** @type {any} */ (globalThis).GitHubMarkdown = {
  create: () => ({ render: (markdown) => `<p>${markdown}</p>` }),
};

let fakeApp = new RecordingApp();
const runContext = new RecordingContext();
setDraftsGlobals({ app: fakeApp, context: runContext, device: { systemName: "macOS" } });

function resetApp() {
  fakeApp = new RecordingApp();
  setDraftsGlobals({ app: fakeApp });
}

const allSettings = loadRepoYAML("nr-settings.yaml");
const settings = allSettings.gmail;
const skipSignature = { button: "no" };

test.section("sending");

let ui = createMockUI({ answers: [skipSignature, { fieldValues: { subject: "Lunch", to: "", email: "jane@example.com" } }] });
new GmailSender(settings, ui).send("Hi Jane");
test.assertEqual(ui.menus[0]?.menuTitle, "Send to Gmail", "asks for missing fields under Gmail's title");
test.assertEqual(ui.menus[0]?.menuItems.length, 4, "keeps Fastmail's fields and button");

test.section("opening Gmail");

const complete = "To: Jane\nEmail: jane@example.com\nSubject: Lunch\n\nHi Jane";

const openPromptShown = (ui) => ui.yesNos.some((menu) => menu.menuMessage == settings.openPrompt.menuMessage);

resetApp();
ui = createMockUI({ answers: [skipSignature, { button: "no" }] });
new GmailSender(settings, ui).send(complete);
test.assert(openPromptShown(ui), "asks whether to open Gmail");
test.assertDeepEqual(fakeApp.opened, [], "no opens nothing");
test.assertEqual(settings.openPrompt.menuItems, undefined, "the open prompt settings are not changed");

resetApp();
new GmailSender(settings, createMockUI({ answers: [skipSignature, { button: "yes" }] })).send(complete);
test.assertDeepEqual(fakeApp.opened, [settings.draftsURL], "yes on a Mac opens the web Drafts folder");

resetApp();
ui = createMockUI();
const failedResult = new GmailSender(settings, ui).send("Email: bad@host.\n\nHi Jane");
test.assertEqual(runContext.fails.length, 1, "a bad address fails the action");
test.assertEqual(failedResult, false, "and returns false");
test.assert(!openPromptShown(ui), "a failed draft does not ask");
test.assertDeepEqual(fakeApp.opened, [], "a failed draft opens nothing");

resetApp();
const cancellingUI = createMockUI({ answers: [skipSignature, { shown: false }] });
const cancelledResult = new GmailSender(settings, cancellingUI).send("Hi Jane");
test.assertEqual(runContext.cancels.length, 1, "cancelling the prompt cancels the action");
test.assertEqual(cancelledResult, false, "and returns false");
test.assert(!openPromptShown(cancellingUI), "a cancelled draft does not ask");
test.assertDeepEqual(fakeApp.opened, [], "a cancelled draft opens nothing");

test.section("settings");

test.assertEqual(settings.signature, allSettings.fastmail.signature, "shares Fastmail's signature");
test.assertDeepEqual(settings.missingFields.messages, allSettings.fastmail.missingFields.messages, "shares the messages");
test.assertEqual(allSettings.fastmail.missingFields.menuSettings.menuTitle, "Send to Fastmail", "Fastmail keeps its title");

test.summary();
