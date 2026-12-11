require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/nr-sim.js");

const test = new TestAssertions("Clean Up Query Tracker in the simulator");

const emailID = "SIM-QUERY-TRACKER";
const email = nrSimFixture("query-tracker/email.md") ?? "";
const queryTrackerSettings = loadRepoYAML("nr-settings.yaml").queryTracker;
const nrSettings = { ...JSON.parse(nrSimFixture("nr-settings.json") ?? "{}"), queryTracker: queryTrackerSettings };

const cleanUp = (content, replies) => {
  const sim = nrSimulation({
    drafts: [{ uuid: emailID, content }],
    replies: replies && JSON.parse(nrSimFixture(replies) ?? "{}"),
    files: { "/Library/Data/nr-settings.json": nrSettings },
  });
  sim.run("Clean Up Query Tracker", emailID);
  return sim;
};

const requests = (sim) => sim.entries.filter((entry) => entry.type == "http").map((entry) => entry.detail.body);
const cleanedText = JSON.parse(nrSimFixture("query-tracker/replies.json") ?? "{}").http[0].body.content[0].text;

test.section("an email is cleaned up");

const cleaned = cleanUp(email, "query-tracker/replies.json");
assertRecordedFlow(test, "nr/clean-up-query-tracker", cleaned);

const [request] = requests(cleaned);
test.assertEqual(request.model, "claude-sonnet-5-5", "asks Sonnet");
test.assertEqual(request.system, queryTrackerSettings.languageModel.instructions.join("\n"), "with the cleanup prompt from nr-settings.yaml as the system prompt");
test.assertDeepEqual(request.messages, [{ role: "user", content: email }], "and the whole email as the message");
test.assertEqual(cleaned.findDraft(emailID)?.content, cleanedText.trim(), "the draft's text is replaced with the cleaned listings");
test.assertIncludes(cleaned.events, "message(success): QueryTracker email cleaned up.", "and says so");

test.section("an empty draft");

const empty = cleanUp("  \n");
const emptyMessage = "This draft is empty. Paste a QueryTracker email into it, then run Clean Up Query Tracker again.";
test.assertIncludes(empty.events, `message(error): ${emptyMessage}`, "says to paste the email first");
test.assertDeepEqual(requests(empty), [], "and sends nothing to Anthropic");

test.section("Anthropic refuses the request");

const refused = cleanUp(email, "query-tracker/replies-unauthorized.json");
const refusedMessage = "The QueryTracker email was not cleaned up, and the draft is unchanged. Anthropic: invalid x-api-key";
test.assertIncludes(refused.events, `message(error): ${refusedMessage}`, "names Anthropic's reason");
test.assertEqual(refused.findDraft(emailID)?.content, email, "and leaves the email as it was");

test.assertDeepEqual([cleaned, empty, refused].flatMap((sim) => sim.unverified), [], "the runs rely only on Drafts behavior verified in the app");

test.summary();
