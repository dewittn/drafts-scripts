require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/cp-sim.js");

const test = new TestAssertions("Get URL in the simulator");

const getURL = { "Get URL": { file: "cp/get-url.js" } };
const startingClipboard = "what was on the clipboard";

/**
 * @param {string} replies
 * @param {Record<string, any>} answers
 * @returns {DraftsSimulator}
 */
function runGetURL(replies, answers) {
  const sim = cpSimulation({ replies: JSON.parse(cpSimFixture(replies)), answers, actions: getURL, clipboard: startingClipboard });
  sim.run("Get URL");
  return sim;
}

test.section("picking a published post");
const picked = runGetURL("replies/get-url.json", { "Select Content": { button: "select", fields: { recordIndex: [0] } } });
assertRecordedFlow(test, "cp/get-url", picked);
test.assertEqual(picked.clipboard, "https://example.com/a-published-essay", "copies the post's link");

test.section("cancelling the menu");
const cancelled = runGetURL("replies/get-url.json", { "Select Content": { cancel: true } });
assertRecordedFlow(test, "cp/get-url-cancelled", cancelled);
test.assertEqual(cancelled.clipboard, startingClipboard, "leaves the clipboard alone");

test.section("NocoDB fails");
const failed = runGetURL("replies/get-url-database-error.json", {});
assertRecordedFlow(test, "cp/get-url-database-error", failed);
const errors = failed.entries.filter((entry) => entry.type == "message(error)");
test.assertDeepEqual(errors.map((entry) => entry.text), ["NocoDB Error: 500 - Internal Server Error"], "shows the database error once");
test.assertEqual(failed.clipboard.split("\n")[0], errors[0]?.text, "the clipboard holds that error's report, as for every DraftsUI error");
test.assertDeepEqual(failed.unverified, [], "the runs rely only on Drafts behavior verified in the app");

test.summary();
