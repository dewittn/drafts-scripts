require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/cp-sim.js");

const test = new TestAssertions("Content Pipeline welcome menu in the simulator");

const welcome = { Welcome: { file: "cp/welcome.js" } };
const olderEssay = { uuid: "SIM-OLDER", content: "# An Older Essay\n\nText.", tags: ["inbox", "Pipeline::Editing"] };
const toAddContent = { button: "addContent", fields: { recent: [0] } };

test.section("a menu step leads to the next menu");
const stepped = cpSimulation({
  drafts: [olderEssay],
  actions: welcome,
  answers: { "Welcome to the Content Pipeline": toAddContent, "Add Document to Pipeline": { cancel: true } },
});
stepped.run("Welcome");
assertRecordedFlow(test, "cp/welcome-add-content", stepped);
const prompts = stepped.entries.filter((entry) => entry.type == "prompt").map((entry) => entry.text);
test.assertDeepEqual(prompts, ["Welcome to the Content Pipeline", "Add Document to Pipeline"], "Create or Add Content opens the add-content menu");

test.section("no recent records");
const noRecent = cpSimulation({
  actions: welcome,
  files: { "/Library/Data/cp/recentRecords.json": { Content: [] } },
  answers: { "Welcome to the Content Pipeline": { button: "addContent" }, "Add Document to Pipeline": { cancel: true } },
});
test.assertDoesNotThrow(() => noRecent.run("Welcome"), "a step chosen with no recent record to pick does not throw");
const noRecentPrompts = noRecent.entries.filter((entry) => entry.type == "prompt").map((entry) => entry.text);
test.assertDeepEqual(noRecentPrompts, ["Welcome to the Content Pipeline", "Add Document to Pipeline"], "and the chosen step still opens its menu");

test.section("a settings file naming an unknown step");
const settings = JSON.parse(cpSimFixture("settings.json"));
const addContentButton = settings.welcome.menuSettings.menuItems.find((item) => item.data.value == "addContent");
addContentButton.data.value = "addContnet";
const misnamed = cpSimulation({
  drafts: [olderEssay],
  actions: welcome,
  files: { "/Library/Data/cp/settings.json": settings },
  answers: { "Welcome to the Content Pipeline": { button: "addContnet", fields: { recent: [0] } } },
});
misnamed.run("Welcome");
assertRecordedFlow(test, "cp/welcome-unknown-step", misnamed);
const errors = misnamed.entries.filter((entry) => entry.type == "message(error)").map((entry) => entry.text);
test.assertDeepEqual(errors, ['The menu settings name a step that does not exist: "addContnet".'], "shows one error naming the step");
test.assert(misnamed.entries.some((entry) => entry.type == "context" && entry.text.startsWith("cancel")), "and cancels the run");
test.assertDeepEqual([...stepped.unverified, ...misnamed.unverified], [], "the runs rely only on Drafts behavior verified in the app");

test.summary();
