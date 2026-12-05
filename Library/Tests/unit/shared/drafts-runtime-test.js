require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");
require("shared/libraries/DraftsRuntime.js");

const test = new TestAssertions("DraftsRuntime");

const actionLog = [];
const fakeApp = new RecordingApp();
const runContext = new RecordingContext();
setDraftsGlobals({ Action: { find: (name) => (name == "DayOne" ? { name } : undefined) }, app: fakeApp, context: runContext });
const queued = () => fakeApp.queued.map(({ action, draft }) => ({ action: action.name, target: draft }));
const { stops } = runContext;
const print = console.log;
console.log = (...parts) => {
  actionLog.push(parts.join(" "));
  print(...parts);
};
const skippedLines = () => actionLog.filter((line) => line.startsWith("Skipped queueing"));

test.section("queueAction");
const target = /** @type {any} */ ({ uuid: "D1" });
test.assertEqual(DraftsRuntime.queueAction("DayOne", target), true, "queues an action that exists");
test.assertDeepEqual(queued(), [{ action: "DayOne", target }], "on the given draft");
test.assertEqual(DraftsRuntime.queueAction("Missing", target), false, "a missing action returns false");
test.assertEqual(queued().length, 1, "and queues nothing");
test.assertDeepEqual(fakeApp.messages("error"), ['No Drafts action named "Missing".'], "and names the missing action");
test.assertEqual(fakeApp.copied[0]?.split("\n")[0], 'No Drafts action named "Missing".', "and copies the error");
test.assertDeepEqual(stops, [], "and does not stop the run");

test.section("queueFoundAction");
const grouped = /** @type {any} */ ({ name: "Grouped" });
test.assertEqual(DraftsRuntime.queueFoundAction(grouped, target), true, "queues an action already found");
test.assertDeepEqual(queued()[1], { action: "Grouped", target }, "as given, without looking it up by name");
fakeApp.queued.length = 1;

test.section("cancel");
test.assertEqual(DraftsRuntime.cancel("No days picked"), undefined, "returns what context.cancel returns");
test.assertDeepEqual(stops, [["cancel", "No days picked"]], "calls context.cancel with the message");
test.assertEqual(DraftsRuntime.queueAction("DayOne", target), false, "a later queueAction returns false");
test.assertEqual(queued().length, 1, "and queues nothing");
test.assertDeepEqual(
  skippedLines(),
  ['Skipped queueing "DayOne": the run was cancelled (No days picked).'],
  "and notes the skipped action in the action log",
);

test.section("fail");
test.assertEqual(DraftsRuntime.fail("Things did not add the to-dos"), undefined, "returns what context.fail returns");
test.assertDeepEqual(stops[1], ["fail", "Things did not add the to-dos"], "calls context.fail with the message");
test.assertEqual(DraftsRuntime.queueAction("DayOne", target), false, "a later queueAction returns false");
test.assertEqual(queued().length, 1, "and queues nothing");
test.assertEqual(
  skippedLines()[1],
  'Skipped queueing "DayOne": the run failed (Things did not add the to-dos).',
  "and the note names the failure",
);

test.section("no message");
DraftsRuntime.cancel();
test.assertDeepEqual(stops[2], ["cancel", undefined], "calls context.cancel with no message");
DraftsRuntime.queueAction("DayOne", target);
test.assertEqual(skippedLines()[2], 'Skipped queueing "DayOne": the run was cancelled.', "and the note has no message");

test.section("queueFoundAction after a stop");
test.assertEqual(DraftsRuntime.queueFoundAction(grouped, target), false, "returns false");
test.assertEqual(queued().length, 1, "and queues nothing");
test.assertEqual(skippedLines()[3], 'Skipped queueing "Grouped": the run was cancelled.', "and notes the skipped action");

console.log = print;
test.summary();
