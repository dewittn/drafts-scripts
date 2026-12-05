require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");
require("shared/libraries/ulysses-v2.js");

const test = new TestAssertions("Ulysses");

let callbacks = new FakeCallbacks({ responses: [{ errorCode: "31", errorMessage: "Sheet not found" }] });
let fakeApp = new RecordingApp();
let stops = new RecordingContext();
setDraftsGlobals({
  CallbackURL: callbacks,
  app: fakeApp,
  context: stops,
  device: { model: "Mac" },
  Credential: new FakeCredentials({ "access-token": "" }),
});

test.section("error state");
const ulysses = Ulysses.create();
test.assertEqual(ulysses.getVersion(), undefined, "a failed call returns undefined");
test.assert(ulysses.error, "and sets the error");
test.assertEqual(ulysses.errorCode, "31", "with its code");
test.assertEqual(fakeApp.messages("error")[0], "Ulysses Error 31 - Sheet not found", "and shows the error");
test.assertDeepEqual(fakeApp.copied, ["Ulysses Error 31 - Sheet not found"], "and copies it");

callbacks.responses.push({ apiVersion: "2" });
test.assertDeepEqual(ulysses.getVersion(), { apiVersion: "2" }, "the next call returns its reply");
test.assertEqual(ulysses.error, false, "and clears the earlier error");
test.assertEqual(ulysses.errorMessage, undefined, "and its message");

test.section("authorize with no reply");

const unauthorized = Ulysses.create();
callbacks = new FakeCallbacks({ responses: [undefined] });
fakeApp = new RecordingApp();
stops = new RecordingContext();
setDraftsGlobals({ CallbackURL: callbacks, app: fakeApp, context: stops });
const opened = () => callbacks.opened.map((callback) => callback.baseURL);
let sheet;
test.assertDoesNotThrow(() => {
  sheet = unauthorized.readSheet("SHEET-1");
}, "an authorize callback with no reply does not throw");
test.assertEqual(sheet, undefined, "returns no sheet");
test.assertDeepEqual(opened(), ["ulysses://x-callback-url/authorize"], "and makes no read-sheet call without a token");
test.assertDeepEqual(fakeApp.messages("error"), ["Ulysses sent no access token for this device (Mac)."], "shows one error");
test.assertEqual(stops.cancels.length, 1, "and cancels the run");
test.assert(unauthorized.error, "so callers see the error and add none of their own");

unauthorized.removeNote("SHEET-1", 0);
test.assertEqual(opened().length, 1, "a later call in the same run does not ask Ulysses again");
test.assertEqual(fakeApp.messages("error").length, 1, "or show a second error");

test.summary();
