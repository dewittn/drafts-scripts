require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/drafts-globals.js");
require("../Tests/fixtures/cp-fakes.js");
require("modules/cp/core/Statuses.js");
require("modules/cp/documents/DocumentFactory.js");
require("modules/cp/managers/DocumentManager.js");
require("modules/cp/managers/MenuOrchestrator.js");
require("modules/cp/managers/NavigationManager.js");

const test = new TestAssertions("Content Pipeline menus shown again in the same run");

setDraftsGlobals({ context: new RecordingContext(), app: new RecordingApp("SHEET-ON-CLIPBOARD") });

const settings = loadRepoYAML("cp/ui.yaml");
const essay = { docID: "DOC-1", Status: "Editing", fields: { Title: "Essay" } };
const published = { docID: "DOC-2", Status: "Published 2026✨", fields: { Title: "Published Essay" } };

/**
 * @param {MockUI} ui
 * @param {object} section
 * @param {() => unknown} show
 * @returns {MenuPrompt}
 */
function assertShownAlike(ui, section, show) {
  const settingsBefore = JSON.stringify(section);
  show();
  const first = JSON.parse(JSON.stringify(ui.menus.at(-1)));
  show();
  test.assertDeepEqual(ui.menus.at(-1), first, "the second showing has the first one's message and items");
  test.assertEqual(JSON.stringify(section), settingsBefore, "and the run's settings are unchanged");
  return first;
}

const pickerRows = (menu) => menu.menuItems.filter((item) => item.type == "picker").map((item) => item.data.columns);

test.section("the status picker");
const statusUI = createMockUI();
const statusSettings = {
  statusList: ["Drafting", "on deck"],
  selectStatus: { menuSettings: { menuTitle: "Choose Status:", menuMessage: "Please select a status" } },
};
const statuses = new Statuses(/** @type {any} */ ({ ui: statusUI, settings: { statuses: statusSettings } }));
const statusMenu = assertShownAlike(statusUI, statusSettings, () => statuses.select("Essay"));
test.assertEqual(statusMenu.menuMessage, "Please select a status for: Essay", "the first showing names the piece");
test.assertDeepEqual(statusMenu.menuItems.map((item) => item.data.name), ["Drafting", "On Deck"], "with one button per status");

test.section("the document ID prompt");
const idUI = createMockUI();
const factorySettings = {
  promptForDocID: { menuSettings: { menuTitle: "Enter", menuMessage: "ID?", menuItems: [{ type: "textField", data: { name: "docID", label: "" } }] } },
};
const factory = new DocumentFactory(/** @type {any} */ ({ ui: idUI, settings: { documentFactory: factorySettings } }));
const idMenu = assertShownAlike(idUI, factorySettings, () => factory.load({ docIDType: "UlyssesID" }));
test.assertEqual(idMenu.menuTitle, "Enter UlyssesID", "the first showing names the ID type");
test.assertDeepEqual(idMenu.menuItems[0].data, { name: "docID", label: "UlyssesID", initialText: "SHEET-ON-CLIPBOARD" }, "and fills its field from the clipboard");

test.section("Modify Active Doc");
const modifyUI = createMockUI();
const manager = new DocumentManager(managerContextWith({ ui: modifyUI, settings, activeDoc: pipelineDocWith({ title: "Essay", docIDType: "DraftsID" }) }));
const modifyMenu = assertShownAlike(modifyUI, settings.modifyActiveDoc, () => manager.modify(undefined, undefined));
test.assertEqual(modifyMenu.menuMessage, `${settings.modifyActiveDoc.menuSettings.menuMessage}Essay`, "the first showing names the document");
test.assertEqual(modifyMenu.menuItems.filter((item) => item.data.value == "convertDraft").length, 1, "and offers to convert a draft once");

test.section("the welcome menu");
const welcomeUI = createMockUI();
const recentRecords = { records: [essay], save: () => true, delete: () => true, selectByIndex: () => undefined };
const welcomeMenus = new MenuOrchestrator(managerContextWith({ ui: welcomeUI, settings, recentRecords }));
const welcomeMenu = assertShownAlike(welcomeUI, settings.welcome, () => welcomeMenus.showWelcome());
test.assertDeepEqual(pickerRows(welcomeMenu), [[["Essay"]]], "the first showing has one picker of the recent records");

test.section("Select Other Content");
const byStatusUI = createMockUI();
const byStatusMenus = new MenuOrchestrator(
  managerContextWith({
    ui: byStatusUI,
    settings,
    database: createMockDatabase([essay]),
    statuses: { select: () => "Editing", generateStatusMenuItems: () => [] },
  }),
);
const byStatusMenu = assertShownAlike(byStatusUI, settings.selectDocByStatus, () => byStatusMenus.showDocumentsByStatus());
test.assertDeepEqual(pickerRows(byStatusMenu), [[["Essay"]]], "the first showing has one picker of the documents at that status");

test.section("Get URL");
const urlUI = createMockUI();
const navigation = new NavigationManager(managerContextWith({ ui: urlUI, settings, database: createMockDatabase([published]) }));
const urlMenu = assertShownAlike(urlUI, settings.getPublishedPostURL, () => navigation.getPublishedPostURL(2026));
test.assertDeepEqual(pickerRows(urlMenu), [[["Published Essay"]]], "the first showing has one picker of that year's posts");

test.summary();
