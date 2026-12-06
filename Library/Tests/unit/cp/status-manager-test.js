require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/cp-fakes.js");
require("modules/cp/managers/StatusManager.js");

const test = new TestAssertions("StatusManager.updateStatus() at the status that converts");

const settings = loadRepoYAML("cp/ui.yaml");

/** @param {DocIDType} docIDType */
function chooseConvertStatus(docIDType) {
  const ui = createMockUI({ answersByTitle: { "Choose New Status": { button: "Writing" } } });
  const database = createMockDatabase([{ docID: "DOC-1", Status: "Drafting", Destination: "essay site" }]);
  const saved = [];
  const context = managerContextWith({
    ui,
    settings,
    database,
    destinations: { select: () => undefined, lookupDocConversionData: () => ({ convertDoc: true, newDocType: "sheet" }) },
    recentRecords: { records: [], save: () => saved.push("recent") > 0, delete: () => true, selectByIndex: () => undefined },
    activeDoc: pipelineDocWith({ title: "Essay", docID: "DOC-1", docIDType, status: "Drafting", destination: "essay site", inPipeline: true }),
  });

  const result = new StatusManager(context).updateStatus();
  return { result, ui, saved, updates: database.getQueriesByType("update").length, status: context.activeDoc?.status };
}

test.section("a draft");
const onDraft = chooseConvertStatus("DraftsID");
test.assertDeepEqual(onDraft.result, { action: "convertDoc", newDocType: "sheet" }, "asks for the draft to be converted");
test.assertEqual(onDraft.updates, 0, "and leaves saving to the conversion");

test.section("a sheet");
const onSheet = chooseConvertStatus("UlyssesID");
test.assertEqual(onSheet.result, true, "is not converted again");
test.assertEqual(onSheet.status, "Writing", "takes the new status");
test.assertEqual(onSheet.updates, 1, "saves it to the database");
test.assertDeepEqual(onSheet.saved, ["recent"], "and to the recent records");
test.assertDeepEqual(onSheet.ui.messages("success"), [`${settings.updateStatusOfDoc.successMessage}Writing`], "and says so");

test.section("a Bear note");
test.assertEqual(chooseConvertStatus("BearID").result, true, "is not converted either");

test.section("the status menu");

const menuSettings = settings.updateStatusOfDoc.menuSettings;
const settingsBefore = JSON.stringify(menuSettings);
const first = chooseConvertStatus("UlyssesID").ui.menus.at(-1);
const second = chooseConvertStatus("UlyssesID").ui.menus.at(-1);
test.assertEqual(first?.menuMessage, `${menuSettings.menuMessage}Essay is 'Drafting.'`, "names the document and its status");
test.assertEqual(second?.menuMessage, first?.menuMessage, "and says it once when the menu is shown again in the same run");
test.assertEqual(JSON.stringify(menuSettings), settingsBefore, "leaving the run's settings as they were");

test.summary();
