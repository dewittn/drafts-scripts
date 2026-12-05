require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");
require("shared/libraries/gmail.js");

const test = new TestAssertions("Gmail");

const credentials = new FakeCredentials();
let http = new FakeHTTP();
setDraftsGlobals({ Credential: credentials });

const originalLog = console.log;
console.log = () => {};

/** @param {FakeHTTPReply} [reply] */
function reset(reply = { body: { success: true, id: "draft1" } }) {
  credentials.values = { url: "https://script.example.com/exec", secret: "key" };
  http = new FakeHTTP([reply]);
  setDraftsGlobals({ HTTP: http });
}

const fields = {
  to: [{ name: "Jane Smith", email: "jane@example.com" }],
  subject: "Lunch",
  text: "Hi Jane",
  html: "<p>Hi Jane</p>",
};

test.section("formatRecipient");

test.assertEqual(Gmail.formatRecipient({ name: null, email: "a@b.com" }), "a@b.com", "no name is the bare address");
test.assertEqual(
  Gmail.formatRecipient({ name: "Jane Smith", email: "a@b.com" }),
  '"Jane Smith" <a@b.com>',
  "quotes the name",
);
test.assertEqual(
  Gmail.formatRecipient({ name: "Smith, Jane", email: "a@b.com" }),
  '"Smith, Jane" <a@b.com>',
  "keeps a comma inside the quotes",
);
test.assertEqual(
  Gmail.formatRecipient({ name: 'Jane "JJ" Smith', email: "a@b.com" }),
  '"Jane \\"JJ\\" Smith" <a@b.com>',
  "escapes quotes in the name",
);

test.section("createDraft");

reset();
new Gmail().createDraft({
  ...fields,
  to: [
    { name: null, email: "a@b.com" },
    { name: "Jane", email: "jane@example.com" },
  ],
});
test.assertEqual(http.requests[0].data.to, 'a@b.com, "Jane" <jane@example.com>', "joins several recipients");

const ccFields = { ...fields, cc: [{ name: "Amy Coach", email: "amy@example.com" }, { name: null, email: "ad@example.com" }] };
reset({ body: { success: true, id: "draft1", cc: '"Amy Coach" <amy@example.com>, ad@example.com' } });
let result = new Gmail().createDraft(ccFields);
test.assertEqual(http.requests[0].data.cc, '"Amy Coach" <amy@example.com>, ad@example.com', "joins CC recipients the same way");
test.assertDeepEqual(result, { success: true, id: "draft1" }, "succeeds when the web app confirms the CC");

reset();
result = new Gmail().createDraft(ccFields);
test.assertFalsy(result.success, "fails when an old web app ignores the CC");
test.assert(result.error.includes("Redeploy Code.gs"), "and says to redeploy");

reset();
new Gmail().createDraft({ ...fields, to: [] });
test.assertEqual(http.requests[0].data.to, "", "no recipients sends an empty To");

test.section("errors");

reset();
credentials.values = {};
result = new Gmail().createDraft(fields);
test.assertEqual(result.success, false, "missing credentials fail");
test.assertEqual(http.requests.length, 0, "missing credentials make no request");

reset({ body: { error: "Not allowed" } });
result = new Gmail().createDraft(fields);
test.assertDeepEqual(result, { success: false, error: "Gmail Error: Not allowed" }, "reports the web app's error");

reset({ body: "<!DOCTYPE html><html><body>Sign in</body></html>" });
result = new Gmail().createDraft(fields);
test.assertEqual(result.success, false, "an HTML reply fails");
test.assert(result.error.includes("did not create a draft"), "explains an HTML reply");

reset({ status: 500, body: "Server error" });
result = new Gmail().createDraft(fields);
test.assertEqual(result.success, false, "a failed request fails");
test.assert(result.error.includes("500"), "reports the status code");

console.log = originalLog;
test.summary();
