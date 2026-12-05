require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");
require("shared/libraries/ActionMenu.js");

const test = new TestAssertions("ActionMenu");

const installed = ["Record Attendance", "Bus Home"];
/** @type {any} */ (globalThis).Action = {
  find: (name) => (installed.includes(name) ? { name } : undefined),
};

let fakeApp = new RecordingApp();
setDraftsGlobals({ app: fakeApp });

test.section("missing actions");

const menu = ActionMenu.createFromList(["Record Attendance", "Bus Ride Home", "Bus Home", "Edit Game"]);
test.assertDeepEqual(
  menu.menuSettings.menuItems.map((item) => item.data.name),
  ["Record Attendance", "Bus Home"],
  "leaves actions Drafts does not have out of the menu"
);
test.assertDeepEqual(fakeApp.messages("warning"), ["Actions not found: Bus Ride Home, Edit Game"], "warns once, naming each missing action");

fakeApp = new RecordingApp();
setDraftsGlobals({ app: fakeApp });
ActionMenu.createFromList(installed);
test.assertDeepEqual(fakeApp.messages("warning"), [], "does not warn when every action is found");

test.summary();
