require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");
require("shared/libraries/bear.js");

const test = new TestAssertions("Bear");

let credentials = new FakeCredentials();
let fakeApp = new RecordingApp();

function reset(model = "iPhone", token = "secret") {
  credentials = new FakeCredentials({ token });
  fakeApp = new RecordingApp();
  setDraftsGlobals({ Credential: credentials, app: fakeApp, context: new RecordingContext(), device: { model } });
}

test.section("token");

reset();
test.assertEqual(Bear.create().token, "secret", "reads the stored token");
test.assertDeepEqual(credentials.created, ["Bear (iPhone)"], "names the credential after the device model");

reset("Mac");
Bear.create().token;
test.assertDeepEqual(credentials.created, ["Bear (Mac)"], "uses a separate credential on each device");

test.section("openTag");

reset("Mac");
Bear.create().openTag("Reference/Ideas/Spark Notes/2026");
test.assertDeepEqual(
  fakeApp.opened,
  ["bear://x-callback-url/open-tag?name=Reference%2FIdeas%2FSpark%20Notes%2F2026&token=secret"],
  "opens the tag with the device's token",
);

reset("Mac", "");
const result = Bear.create().openTag("Reference");
test.assertEqual(result, false, "returns false without a token");
test.assertDeepEqual(fakeApp.messages("error"), ["Bear API token is required!"], "says the token is missing");
test.assertEqual(fakeApp.opened.length, 0, "opens nothing");

test.section("callbacks Bear does not confirm");

reset();
setDraftsGlobals({ CallbackURL: new FakeCallbacks({ succeeds: false, failsWith: "cancelled" }) });
let bear = Bear.create();
test.assertEqual(bear.readNote("NOTE-1"), undefined, "a cancelled callback returns nothing");
test.assertEqual(bear.error, true, "and counts as an error");
test.assertEqual(bear.errorMessage, "open-note was not confirmed (cancelled)", "named by the call and how it ended");

reset();
setDraftsGlobals({ CallbackURL: new FakeCallbacks({ succeeds: false, responses: [{ error: "Note not found" }] }) });
bear = Bear.create();
bear.readNote("NOTE-1");
test.assertDeepEqual(fakeApp.messages("error"), ["Bear Error - Note not found"], "Bear's own error message wins when it sends one");

reset();
setDraftsGlobals({ CallbackURL: new FakeCallbacks({ succeeds: false }) });
bear = Bear.create();
bear.open("NOTE-1");
test.assertEqual(bear.error, false, "opening a note does not wait for Bear, so it is not judged by the reply");

test.summary();
