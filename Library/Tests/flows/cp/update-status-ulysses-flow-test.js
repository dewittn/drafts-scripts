require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/cp-sim.js");

const test = new TestAssertions("The Ulysses sheet actions of the Content Pipeline in the simulator");

const sheetID = "SIM-SHEET";
const nocodbRecords = (replies) => replies.http[0].body.records;
const nocodbRecord = (replies) => nocodbRecords(replies)[0].fields;
const readSheetReply = (replies) => replies.callbacks.find((reply) => reply.url.endsWith("/read-sheet"));

/**
 * @param {(replies: SimReplies) => void} [change]
 * @returns {SimReplies}
 */
function sheetReplies(change = () => {}) {
  const replies = JSON.parse(cpSimFixture("replies/update-status-ulysses.json"));
  change(replies);
  return replies;
}

/**
 * @param {string} action
 * @param {{ replies?: SimReplies, answers?: Record<string, any> }} [options]
 * @returns {DraftsSimulator}
 */
function runOnSheetID(action, { replies = sheetReplies(), answers = {} } = {}) {
  const sim = cpSimulation({ drafts: [{ uuid: "SIM-SHEET-LINK", content: sheetID }], replies, answers });
  sim.run(action, "SIM-SHEET-LINK");
  return sim;
}

const callbacks = (sim, action) =>
  sim.entries.filter((entry) => entry.type == "callback" && entry.text == `ulysses://x-callback-url/${action}`).map((entry) => entry.detail.parameters);
const keywordChanges = (sim) =>
  sim.entries
    .filter((entry) => ["callback", "sleep"].includes(entry.type))
    .filter((entry) => entry.type == "sleep" || /-keywords$/.test(entry.text))
    .map((entry) => (entry.type == "sleep" ? `sleep ${entry.text}` : `${entry.text.split("/").pop()} ${entry.detail.parameters.keywords}`));
const sentTo = (sim, method) => sim.entries.filter((entry) => entry.type == "http" && entry.text.startsWith(`${method} `));
const errors = (sim) => sim.entries.filter((entry) => entry.type == "message(error)").map((entry) => entry.text);
const recentRecords = (sim) => JSON.parse(sim.readFile("/Library/Data/cp/recentRecords.json")).Content;

test.section("Update Status with Ulysses ID, from a sheet's note link");

const updated = runOnSheetID("updateStatusWithUlyssesID", { answers: { "Choose New Status": "Polishing" } });
assertRecordedFlow(test, "cp/update-status-ulysses", updated);
test.assertDeepEqual(callbacks(updated, "read-sheet").map(({ id }) => id), [sheetID], "reads the sheet named by the draft's text");
test.assertDeepEqual(
  keywordChanges(updated),
  ["remove-keywords Editing", "sleep 1s", "attach-keywords Polishing"],
  "swaps the old status keyword for the new one, waiting a second between the two callbacks",
);
test.assertDeepEqual(
  sentTo(updated, "PATCH").map((entry) => [entry.detail.body.id, entry.detail.body.fields.docID, entry.detail.body.fields.Status]),
  [[102, sheetID, "Polishing"]],
  "NocoDB's record for the sheet gets the new status",
);
test.assertDeepEqual(
  recentRecords(updated).map((record) => [record.id, record.fields.docID, record.fields.docIDType, record.fields.Status]),
  [
    [102, sheetID, "UlyssesID", "Polishing"],
    [77, "SIM-OLDER", "DraftsID", "Editing"],
  ],
  "the sheet goes to the top of the recent records with its new status",
);
test.assertEqual(
  updated.now.getTime() - cpSimNow.getTime(),
  3 * 2000 + 1000,
  "the simulated clock moved on by its three callbacks, 2 seconds each, and the 1 second wait",
);

test.section("a sheet that lost its pipeline keyword");

const untagged = runOnSheetID("updateStatusWithUlyssesID", {
  replies: sheetReplies((replies) => {
    readSheetReply(replies).response.sheet = JSON.stringify({ ...JSON.parse(readSheetReply(replies).response.sheet), keywords: ["inbox", "Editing"] });
  }),
  answers: { "Choose New Status": "Polishing" },
});
assertRecordedFlow(test, "cp/update-status-ulysses-restore-tag", untagged);
test.assertDeepEqual(
  keywordChanges(untagged),
  ["attach-keywords Pipeline", "remove-keywords Editing", "sleep 1s", "attach-keywords Polishing"],
  "puts the pipeline keyword back from NocoDB's record, then changes the status",
);
test.assertEqual(sentTo(untagged, "PATCH").length, 1, "and saves the new status once");

test.section("a sheet Ulysses cannot find");

const missing = runOnSheetID("updateStatusWithUlyssesID", {
  replies: sheetReplies((replies) => {
    Object.assign(readSheetReply(replies), { status: "error", response: { errorCode: "31", errorMessage: "Sheet not found" } });
  }),
});
assertRecordedFlow(test, "cp/update-status-ulysses-not-found", missing);
test.assertDeepEqual(errors(missing), ["Ulysses Error 31 - Sheet not found"], "shows only Ulysses's error");
test.assertEqual(missing.entries.some((entry) => entry.type == "prompt"), false, "asks for no status");
test.assertDeepEqual(keywordChanges(missing), [], "changes no keywords");
test.assertEqual(sentTo(missing, "PATCH").length, 0, "and saves nothing to NocoDB");

test.section("cancelling the status picker");

const cancelled = runOnSheetID("updateStatusWithUlyssesID", { answers: { "Choose New Status": { cancel: true } } });
assertRecordedFlow(test, "cp/update-status-ulysses-cancelled", cancelled);
test.assert(cancelled.entries.some((entry) => entry.type == "context" && entry.text.startsWith("cancel")), "cancels the run");
test.assertDeepEqual(keywordChanges(cancelled), [], "changes no keywords");
test.assertEqual(sentTo(cancelled, "PATCH").length, 0, "saves nothing to NocoDB");
test.assertDeepEqual(recentRecords(cancelled).map((record) => record.id), [77], "and leaves the recent records alone");

test.section("a NocoDB record with no status");

const noStatus = runOnSheetID("updateStatusWithUlyssesID", {
  replies: sheetReplies((replies) => delete nocodbRecord(replies).Status),
  answers: { "Choose New Status": "Polishing" },
});
assertRecordedFlow(test, "cp/update-status-ulysses-no-status", noStatus);
test.assertDeepEqual(
  errors(noStatus),
  ['"Sample Sheet Title" has no status in NocoDB. Add it there, then try again.'],
  "shows one error naming the sheet and what is missing",
);
test.assertEqual(noStatus.entries.some((entry) => entry.type == "prompt"), false, "before asking for a new status");
test.assertDeepEqual(keywordChanges(noStatus), [], "changes no keywords");
test.assertEqual(sentTo(noStatus, "PATCH").length, 0, "and saves nothing");

test.section("Sync Status with Ulysses ID");

const synced = runOnSheetID("syncStatusWithUlyssesID", {
  replies: sheetReplies((replies) => (nocodbRecord(replies).Status = "Polishing")),
});
assertRecordedFlow(test, "cp/sync-status-ulysses", synced);
test.assertDeepEqual(
  keywordChanges(synced),
  ["remove-keywords Editing", "sleep 1s", "attach-keywords Polishing"],
  "the sheet's status keyword follows NocoDB's status",
);
test.assertEqual(sentTo(synced, "PATCH").length, 0, "NocoDB is only read");

const inStep = runOnSheetID("syncStatusWithUlyssesID");
test.assertDeepEqual(keywordChanges(inStep), [], "a sheet already in step with NocoDB keeps its keywords");

const unknown = runOnSheetID("syncStatusWithUlyssesID", {
  replies: sheetReplies((replies) => nocodbRecords(replies).pop()),
});
assertRecordedFlow(test, "cp/sync-status-ulysses-not-found", unknown);
test.assertDeepEqual(errors(unknown), ["No record found with that Target ID!"], "a sheet NocoDB does not know shows an error");
test.assertEqual(callbacks(unknown, "read-sheet").length, 0, "without asking Ulysses for the sheet");

test.section("Add Sheet to Pipeline");

const added = cpSimulation({
  replies: JSON.parse(cpSimFixture("replies/add-sheet.json")),
  answers: {
    "Enter UlyssesID": { button: "ok", fields: { docID: sheetID } },
    "Add to Pipeline": "yes",
    "Choose Status:": "Editing",
    "Choose destination:": { button: "ok", fields: { destination: [0] } },
  },
});
added.run("Add Sheet to Pipeline");
assertRecordedFlow(test, "cp/add-sheet-to-pipeline", added);
test.assertDeepEqual(
  callbacks(added, "attach-keywords").map(({ keywords }) => keywords),
  ["Editing", "inbox", "Pipeline"],
  "the sheet gets the picked status, the picked destination, then the pipeline keyword",
);
test.assertDeepEqual(
  keywordChanges(added),
  ["attach-keywords Editing", "attach-keywords inbox", "attach-keywords Pipeline"],
  "with no status or destination to replace, no keywords are removed and nothing waits",
);
test.assertDeepEqual(
  sentTo(added, "POST").map((entry) => [entry.detail.body.fields.docID, entry.detail.body.fields.docIDType, entry.detail.body.fields.Status]),
  [[sheetID, "UlyssesID", "Editing"]],
  "NocoDB gets a new record for the sheet",
);
test.assertDeepEqual(recentRecords(added).map((record) => record.id), [103, 77], "and it goes to the top of the recent records");

test.assertDeepEqual(
  [updated, untagged, missing, cancelled, noStatus, synced, unknown, added].flatMap((sim) => sim.unverified),
  [],
  "the runs rely only on Drafts behavior verified in the app",
);

test.summary();
