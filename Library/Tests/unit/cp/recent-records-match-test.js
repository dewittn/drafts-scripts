require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("modules/cp/core/RecentRecords.js");

const test = new TestAssertions("RecentRecords document ID matching");

let written;

function recentWith(entries) {
  written = undefined;
  const fs = { read: () => ({ "Test Table": entries }), write: (name, data) => (written = data) };
  return new RecentRecords({
    ui: createMockUI(),
    fileSystem: fs,
    tableName: "Test Table",
    settings: { recentDocsFile: "recentRecords.json" },
  });
}

const titlesOf = (recent) => recent.records.map((record) => record.fields.Title);

const entries = () => [
  { id: 64, fields: { Title: "Current format", docID: "draft-1", docIDType: "DraftsID" } },
  { fields: { Title: "Older Drafts format", DraftsID: "draft-2" } },
  { fields: { Title: "Older Ulysses format", UlyssesID: "sheet-3" } },
  { fields: { Title: "No record ID", docID: "draft-4", docIDType: "DraftsID" } },
];

test.section("delete()");
let recent = recentWith(entries());
recent.delete({ docID: "draft-2" });
test.assertDeepEqual(titlesOf(recent), ["Current format", "Older Ulysses format", "No record ID"], "removes an entry stored as DraftsID");

recent = recentWith(entries());
recent.delete({ docID: "sheet-3" });
test.assertDeepEqual(titlesOf(recent), ["Current format", "Older Drafts format", "No record ID"], "removes an entry stored as UlyssesID");

recent = recentWith(entries());
recent.delete({ docID: "draft-1" });
test.assertDeepEqual(titlesOf(recent), ["Older Drafts format", "Older Ulysses format", "No record ID"], "removes a current entry with no record ID on the doc");

test.section("save()");
recent = recentWith(entries());
recent.save({
  title: "Older Drafts format",
  scrubedTitle: "Saved again",
  recordID: undefined,
  docID: "draft-2",
  docIDType: "DraftsID",
  destination: "Inbox",
  status: "Drafting",
});
test.assertDeepEqual(
  titlesOf(recent),
  ["Saved again", "Current format", "Older Ulysses format", "No record ID"],
  "replaces the earlier entry for the same document and keeps the others"
);

test.section("empty entries");
const withEmpty = () => [null, ...entries().slice(0, 2), null, entries()[2]];
const writtenTitles = () => written["Test Table"].map((record) => record.fields.Title);

recent = recentWith(withEmpty());
test.assertDeepEqual(titlesOf(recent), ["Current format", "Older Drafts format", "Older Ulysses format"], "records skips empty entries");
test.assertEqual(recent.selectByIndex(1)?.title, "Older Drafts format", "selectByIndex() counts as the picker does, without the empty entries");
test.assertEqual(recent.selectByIndex(3), undefined, "and returns nothing past the last real entry");

recent = recentWith(withEmpty());
recent.delete({ docID: "sheet-3" });
test.assertDeepEqual(writtenTitles(), ["Current format", "Older Drafts format"], "delete() writes the list without empty entries");

recent = recentWith(withEmpty());
recent.save({
  title: "New",
  scrubedTitle: "New",
  recordID: 9,
  docID: "draft-9",
  docIDType: "DraftsID",
  destination: "Inbox",
  status: "Drafting",
});
test.assertDeepEqual(
  writtenTitles(),
  ["New", "Current format", "Older Drafts format", "Older Ulysses format"],
  "save() writes the list without empty entries, newest first"
);

test.summary();
