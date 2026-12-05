require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/drafts-globals.js");
require("shared/libraries/DraftsRuntime.js");
require("modules/cp/core/DependencyProvider.js");
require("modules/cp/templates/Template.js");
require("modules/cp/core/ContentPipeline.js");
require("modules/cp/documents/DraftsDocument.js");

const test = new TestAssertions("Workspace guard");

const savedWorkspaces = ["BVR", "Content", "Writing"];
const showing = (name) => useWorkspaces(savedWorkspaces, name);

useEditor("");
setDraftsGlobals({ Draft: { create: () => ({ uuid: "NEW-DRAFT" }), find: (uuid) => ({ uuid }) } });

test.section("DraftsRuntime.loadWorkspace");

let shown = showing("Writing");
test.assertEqual(DraftsRuntime.loadWorkspace("Writing"), false, "reports false when the workspace is already showing");
test.assertDeepEqual(shown.applied, [], "and applies nothing");
shown = showing("Default");
test.assertEqual(DraftsRuntime.loadWorkspace("Writing"), true, "reports true when another workspace is showing");
test.assertDeepEqual(shown.applied, ["Writing"], "and applies the saved workspace");
shown = showing("Default");
DraftsRuntime.loadWorkspace("default", "Default");
test.assertDeepEqual(shown.applied, [], "compares the shown name when it differs from the saved one");
shown = showing("Default");
DraftsRuntime.loadWorkspace("default");
test.assertDeepEqual(shown.applied, [undefined], "an unsaved name applies undefined, which resets to Default");

test.section("ContentPipeline");

const container = ServiceContainer.getInstance();

function startPipeline(defaultWorkspace) {
  container.register("cpSettings", () => ({ defaultTag: "cp", defaultWorkspace }));
  container.register("cpUI", () => createMockUI());
  return new ContentPipeline();
}

function workspacesAppliedStarting(showingName, defaultWorkspace) {
  const shownWindow = showing(showingName);
  startPipeline(defaultWorkspace);
  return shownWindow.applied;
}

test.assertDeepEqual(workspacesAppliedStarting("Content", "Content"), [], "skipped when its workspace is showing");
test.assertDeepEqual(workspacesAppliedStarting("Default", "Content"), ["Content"], "applied when another workspace is showing");
test.assertDeepEqual(workspacesAppliedStarting("Default", undefined), [undefined], "with no defaultWorkspace setting, applied with undefined (resets to Default)");
test.assertDeepEqual(workspacesAppliedStarting(undefined, undefined), [], "and skipped when the current workspace has no name either");

test.section("DraftsDocument");

const documentDependencies = new DependencyProvider(startPipeline("Content"), "Content", "Pipeline");
const draftsDocSettings = { createNewDraft: { menuSettings: { menuTitle: "Working title?", menuMessage: "", menuItems: [] } } };

function openDocument(showingName) {
  const shownWindow = showing(showingName);
  new DraftsDoc(documentDependencies, draftsDocSettings, { docID: "DOC-1" }).open();
  return shownWindow.applied;
}

test.assertDeepEqual(openDocument("Default"), [], "open() skips it when Default is showing");
test.assertDeepEqual(openDocument("Writing"), [undefined], "otherwise applies Workspace.find(\"default\"), which is undefined (resets to Default)");

test.section("Template");

function activateTemplate(showingName, workspaceName) {
  const shownWindow = showing(showingName);
  new Template({ workspaceName }).activate();
  return shownWindow.applied;
}

test.assertDeepEqual(activateTemplate("Writing", "Writing"), [], "activate() skips it when its workspace is showing");
test.assertDeepEqual(activateTemplate("Default", "Writing"), ["Writing"], "applied when another workspace is showing");
test.assertDeepEqual(activateTemplate("Default", undefined), [], "never applied when the template names no workspace");
test.assertDeepEqual(activateTemplate("Default", ""), [], "or an empty one");

test.summary();
