require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/cp-sim.js");

const test = new TestAssertions("Content Pipeline documents made from a missing template file in the simulator");

const missingFile = "cp/no-such-template.md";
const templates = loadRepoYAML("cp/templates.yaml");
templates.beyondTheBook.templateSettings.templateFile = missingFile;
templates.authorUpdate.templateSettings.templateFile = missingFile;

const actions = { Welcome: { file: "cp/welcome.js" } };

function runWithoutTemplates(action, answers) {
  const sim = cpSimulation({ actions, answers, files: { "/Library/Data/cp/templates.json": templates } });
  sim.run(action);
  return sim;
}

const entriesOf = (sim, type, start = "") => sim.entries.filter((entry) => entry.type.startsWith(type) && entry.text.startsWith(start));
const missingMessage = (file) => `The template file "${file}" is missing. Nothing was made or changed.`;

function assertStoppedCleanly(sim, file, label) {
  const action = sim.events[0].replace("run: ", "");
  test.assertDeepEqual(entriesOf(sim, "message").map((entry) => entry.text), [missingMessage(file)], `${label}: shows one error naming the file`);
  test.assert(entriesOf(sim, "context", "cancel").length > 0, "and cancels the run");
  test.assertDeepEqual(
    [...entriesOf(sim, "draft", "create"), ...entriesOf(sim, "http", "POST"), ...entriesOf(sim, "file", "write")],
    [],
    "makes no draft and adds nothing to NocoDB or the recent records",
  );
  test.assertDeepEqual(entriesOf(sim, "queue").map((entry) => entry.text), ["Open Error Draft"], "and queues nothing but the error draft's opener");
  test.assertDeepEqual(
    entriesOf(sim, "editor").map((entry) => entry.text),
    [`load Error in ${action}`, "activate"],
    "and opens nothing but the error draft, after the run",
  );
}

const toCreateNewDraft = {
  "Welcome to the Content Pipeline": { button: "addContent" },
  "Add Document to Pipeline": "createNewDoc",
};

test.section("Create New Draft, with the default template");
const plain = runWithoutTemplates("Welcome", {
  ...toCreateNewDraft,
  "Choose destination:": { button: "ok", fields: { destination: [0] } },
  "Working title?": { button: "Drafting", fields: { workingTitle: "A New Essay" } },
});
assertRecordedFlow(test, "cp/create-from-missing-template", plain);
assertStoppedCleanly(plain, "cp/default.md", "Create New Draft");

test.section("Create New Draft, with a destination's own template");
const ownTemplate = runWithoutTemplates("Welcome", {
  ...toCreateNewDraft,
  "Choose destination:": { button: "ok", fields: { destination: [4] } },
  "Beyond The Book": { button: "go", fields: { workingTitle: "A Chapter" } },
});
assertStoppedCleanly(ownTemplate, missingFile, "Create New Draft for Beyond the Book");

test.section("the Beyond The Book action");
const beyondTheBook = runWithoutTemplates("Beyond The Book", { "Beyond The Book": { button: "go", fields: { workingTitle: "A Chapter" } } });
assertStoppedCleanly(beyondTheBook, missingFile, "Beyond The Book");

test.section("the Author Update action");
const authorUpdate = runWithoutTemplates("Author Update", { "Author Update": "October 2026" });
assertStoppedCleanly(authorUpdate, missingFile, "Author Update");

test.assertDeepEqual([plain, ownTemplate, beyondTheBook, authorUpdate].flatMap((sim) => sim.unverified), [], "the runs rely only on Drafts behavior verified in the app");

test.summary();
