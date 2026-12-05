require("../Tests/fixtures/assertions.js");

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

let openedURLs = [];
/** @type {any} */ (globalThis).app = { openURL: (url) => openedURLs.push(url) };

/** @type {any} */ (globalThis).device = { systemName: "macOS" };

let openAnswer = "no";

let cancelled = [];
let failed = [];
/** @type {any} */ (globalThis).context = {
  cancel: (message) => cancelled.push(message),
  fail: (message) => failed.push(message),
};

function makeUI(fieldValues = {}) {
  const ui = { menus: [], yesNoMenus: [], messages: [] };
  ui.yesNoPrompt = (menu) => {
    ui.yesNoMenus.push(menu);
    menu.menuItems = [];
    return menu.menuMessage == settings.openPrompt.menuMessage ? openAnswer : "no";
  };
  ui.buildMenu = (menu) => {
    ui.menus.push(menu);
    return { show: () => true, fieldValues };
  };
  ui.displayAppMessage = (type, message) => ui.messages.push({ type, message });
  return ui;
}

const allSettings = loadRepoYAML("nr-settings.yaml");
const settings = allSettings.gmail;

test.section("sending");

let ui = makeUI({ subject: "Lunch", to: "", email: "jane@example.com" });
new GmailSender(settings, ui).send("Hi Jane");
test.assertEqual(ui.menus[0]?.menuTitle, "Send to Gmail", "asks for missing fields under Gmail's title");
test.assertEqual(ui.menus[0]?.menuItems.length, 4, "keeps Fastmail's fields and button");

test.section("opening Gmail");

const complete = "To: Jane\nEmail: jane@example.com\nSubject: Lunch\n\nHi Jane";

const openPromptShown = (ui) => ui.yesNoMenus.some((menu) => menu.menuMessage == settings.openPrompt.menuMessage);

openedURLs = [];
openAnswer = "no";
ui = makeUI();
new GmailSender(settings, ui).send(complete);
test.assert(openPromptShown(ui), "asks whether to open Gmail");
test.assertDeepEqual(openedURLs, [], "no opens nothing");
test.assertEqual(settings.openPrompt.menuItems, undefined, "the open prompt settings are not changed");

openedURLs = [];
openAnswer = "yes";
new GmailSender(settings, makeUI()).send(complete);
test.assertDeepEqual(openedURLs, [settings.draftsURL], "yes on a Mac opens the web Drafts folder");

openedURLs = [];
ui = makeUI();
const failedResult = new GmailSender(settings, ui).send("Email: bad@host.\n\nHi Jane");
test.assertEqual(failed.length, 1, "a bad address fails the action");
test.assertEqual(failedResult, false, "and returns false");
test.assert(!openPromptShown(ui), "a failed draft does not ask");
test.assertDeepEqual(openedURLs, [], "a failed draft opens nothing");

openedURLs = [];
const cancellingUI = makeUI();
cancellingUI.buildMenu = () => ({ show: () => false, fieldValues: {} });
const cancelledResult = new GmailSender(settings, cancellingUI).send("Hi Jane");
test.assertEqual(cancelled.length, 1, "cancelling the prompt cancels the action");
test.assertEqual(cancelledResult, false, "and returns false");
test.assert(!openPromptShown(cancellingUI), "a cancelled draft does not ask");
test.assertDeepEqual(openedURLs, [], "a cancelled draft opens nothing");
openAnswer = "no";

test.section("settings");

test.assertEqual(settings.signature, allSettings.fastmail.signature, "shares Fastmail's signature");
test.assertDeepEqual(settings.missingFields.messages, allSettings.fastmail.missingFields.messages, "shares the messages");
test.assertEqual(allSettings.fastmail.missingFields.menuSettings.menuTitle, "Send to Fastmail", "Fastmail keeps its title");

test.summary();
