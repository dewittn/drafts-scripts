require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("modules/cp/managers/DocumentManager.js");

const test = new TestAssertions("DocumentManager.delete()");
const settings = { delContent: loadRepoYAML("cp/ui.yaml").delContent };

function runDelete(level, { confirm = "yes", dbFails = false } = {}) {
  const steps = [];
  const doc = {
    docID: "doc-1",
    title: "My Post",
    set inPipeline(value) {
      steps.push(`inPipeline=${value}`);
    },
    delete() {
      steps.push("trash");
    },
  };

  const db = createMockDatabase([{ docID: "doc-1" }]);
  db.setShouldFail(dbFails);
  const deleteRecord = db.deleteUsingDoc.bind(db);
  db.deleteUsingDoc = (target) => {
    steps.push("database");
    return deleteRecord(target);
  };

  const ui = createMockUI({
    answersByTitle: { Delete: { button: level }, "Are you sure?": { button: confirm } },
  });
  const managerContext = {
    dependencyProvider: { ui, settings },
    database: db,
    recentRecords: { delete: () => steps.push("recent") },
    get activeDoc() {
      return doc;
    },
    setActiveDoc() {},
  };

  const result = new DocumentManager(managerContext).delete();
  return { result, steps, ui };
}

const promptsShown = (ui) => [...ui.menus, ...ui.yesNos].map((menu) => menu.menuTitle);

test.section("Remove from Recent");
let run = runDelete("recent");
test.assertEqual(run.result, true, "succeeds");
test.assertDeepEqual(run.steps, ["recent"], "only removes it from Recent");
test.assertDeepEqual(promptsShown(run.ui), ["Delete"], "does not ask for confirmation");
test.assertDeepEqual(run.ui.allMessages, [["success", "Removed from Recent."]], "shows one success message");
test.assert(
  run.ui.menus[0].menuMessage.endsWith("My Post"),
  "names the document in the menu"
);

test.section("Remove from Pipeline");
run = runDelete("pipeline");
test.assertDeepEqual(run.steps, ["database", "inPipeline=false", "recent"], "deletes the record, clears the tags, then Recent");
test.assertDeepEqual(promptsShown(run.ui), ["Delete", "Are you sure?"], "asks for confirmation");
test.assertDeepEqual(run.ui.allMessages, [["success", "Removed from the Pipeline and Recent."]], "shows one success message");

test.section("Delete Document");
run = runDelete("document");
test.assertDeepEqual(
  run.steps,
  ["database", "inPipeline=false", "trash", "recent"],
  "deletes the record first, then the tags, the document, and Recent"
);

test.section("Answering No");
run = runDelete("document", { confirm: "no" });
test.assertEqual(run.result, false, "returns false");
test.assertDeepEqual(run.steps, [], "changes nothing");

test.section("Database failure");
run = runDelete("document", { dbFails: true });
test.assertEqual(run.result, false, "returns false");
test.assertDeepEqual(run.steps, ["database"], "stops before the tags, the document, and Recent");
test.assertDeepEqual(run.ui.allMessages, [["error", "Database Error!"]], "reports the database error");

test.summary();
