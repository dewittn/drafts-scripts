require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");
require("modules/cp/filesystems/CloudFS.js");
require("shared/libraries/nocodb.js");

const test = new TestAssertions("NocoDB");

/** @type {any} */ (globalThis).FileManager = {
  createCloud: () => ({
    readJSON: (path) => (path == "/Library/Data/cp/tables.json" ? { BASE: { Content: "TABLE" } } : undefined),
  }),
};
const http = new FakeHTTP([
  { body: { records: [{ id: 101, fields: { Title: "Essay", Status: "Drafting" } }] } },
  { body: { records: [{ id: 101, fields: { Title: "Essay", Status: "Editing" } }] } },
]);
setDraftsGlobals({
  Credential: new FakeCredentials({ api_token: "TOKEN", baseID: "BASE", endpoint_domain: "nocodb.example.com" }),
  HTTP: http,
});

test.section("update");

const table = new NocoDB().base().table("Content");
table.findFirstByField("docID", "ESSAY");

const saved = table.saveRecords(NocoRecord.create({ id: 101, fields: { Title: "Essay", Status: "Editing" } }));

test.assertEqual(saved, true, "a saved update succeeds");
test.assertEqual(http.requests[1].method, "PATCH", "with PATCH");
test.assertDeepEqual(
  table.records.map((record) => [record.id, record.fields.Title, record.fields.Status]),
  [
    [101, "Essay", "Drafting"],
    [101, "Essay", "Editing"],
  ],
  "adds each record in NocoDB's reply, as a create does",
);
test.assertEqual(table.firstRecord?.fields.Status, "Drafting", "and the first record is still the one fetched before the save");

test.section("query parameters after a failed request");

const failing = new FakeHTTP([{ status: 500 }, { body: { records: [] } }]);
const shown = new RecordingApp();
setDraftsGlobals({ HTTP: failing, app: shown });

const failedTable = new NocoDB().base().table("Content");
failedTable.fields(["Title", "Status"]).limit(5).sort({ field: "Title", direction: "asc" });
failedTable.findFirstByField("docID", "ESSAY");
test.assertEqual(failedTable.error, true, "the failed request is reported");
test.assertDeepEqual(failedTable.params, {}, "and its parameters are cleared");

failedTable.findAllRecords();
test.assertDeepEqual(failing.requests[1].parameters, {}, "so the next query sends none of them");

test.summary();
