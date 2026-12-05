require("../Tests/fixtures/assertions.js");
require("modules/cp/filesystems/CloudFS.js");
require("shared/libraries/nocodb.js");

const test = new TestAssertions("NocoDB");

/** @type {any} */ (globalThis).FileManager = {
  createCloud: () => ({
    readJSON: (path) => (path == "/Library/Data/cp/tables.json" ? { BASE: { Content: "TABLE" } } : undefined),
  }),
};
const credentialValues = { api_token: "TOKEN", baseID: "BASE", endpoint_domain: "nocodb.example.com" };
/** @type {any} */ (globalThis).Credential = {
  create: () => ({
    addPasswordField: () => {},
    addTextField: () => {},
    authorize: () => true,
    getValue: (key) => credentialValues[key],
  }),
};

const replies = [];
const requests = [];
/** @type {any} */ (globalThis).HTTP = {
  create: () => ({
    request: (request) => {
      requests.push(request);
      const body = replies.shift();
      return { success: true, statusCode: 200, responseData: body, responseText: JSON.stringify(body), headers: {} };
    },
  }),
};

test.section("update");

const table = new NocoDB().base().table("Content");
replies.push({ records: [{ id: 101, fields: { Title: "Essay", Status: "Drafting" } }] });
table.findFirstByField("docID", "ESSAY");

replies.push({ records: [{ id: 101, fields: { Title: "Essay", Status: "Editing" } }] });
const saved = table.saveRecords(NocoRecord.create({ id: 101, fields: { Title: "Essay", Status: "Editing" } }));

test.assertEqual(saved, true, "a saved update succeeds");
test.assertEqual(requests[1].method, "PATCH", "with PATCH");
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
