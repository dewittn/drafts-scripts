require("../Tests/fixtures/assertions.js");
require("shared/libraries/DraftsRuntime.js");

const test = new TestAssertions("DraftsRuntime");

const queued = [];
const errors = [];
const clipboard = [];
/** @type {any} */ (globalThis).Action = { find: (name) => (name == "DayOne" ? { name } : undefined) };
/** @type {any} */ (globalThis).app = {
  queueAction: (action, target) => queued.push({ action: action.name, target }) > 0,
  displayErrorMessage: (message) => errors.push(message),
  setClipboard: (text) => clipboard.push(text),
};

test.section("queueAction");
const target = /** @type {any} */ ({ uuid: "D1" });
test.assertEqual(DraftsRuntime.queueAction("DayOne", target), true, "queues an action that exists");
test.assertDeepEqual(queued, [{ action: "DayOne", target }], "on the given draft");
test.assertEqual(DraftsRuntime.queueAction("Missing", target), false, "a missing action returns false");
test.assertEqual(queued.length, 1, "and queues nothing");
test.assertDeepEqual(errors, ['No Drafts action named "Missing".'], "and names the missing action");
test.assertEqual(clipboard[0]?.split("\n")[0], 'No Drafts action named "Missing".', "and copies the error");

test.summary();
