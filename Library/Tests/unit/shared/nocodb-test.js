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

test.summary();
