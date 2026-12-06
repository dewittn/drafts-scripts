require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("modules/cp/core/RecentRecords.js");

const test = new TestAssertions("RecentRecords document ID matching");

let written;

function recentWith(entries) {
  written = undefined;
  const fs = {
    read: () => ({ "Test Table": entries }),
    write: (name, data) => {
      written = data;
      return true;
    },
  };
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
  scrubbedTitle: "Saved again",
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
  scrubbedTitle: "New",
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

const doc = (number, changes = {}) => ({
  title: `Piece ${number}`,
  scrubbedTitle: `Piece ${number}`,
  recordID: number,
  docID: `doc-${number}`,
  docIDType: /** @type {DocIDType} */ ("DraftsID"),
  destination: "Coto.Studio",
  status: "Writing",
  ...changes,
});

function savedInOrder(...numbers) {
  const saved = recentWith([]);
  numbers.forEach((number) => saved.save(doc(number)));
  written = undefined;
  return saved;
}

test.section("save() on a new list");
recent = recentWith([]);
const savedNew = recent.save(doc(1, { scrubbedTitle: "Scrubbed Piece 1" }));
const { Updated, ...savedFields } = recent.records[0].fields;
test.assertEqual(savedNew, true, "save() reports the write");
test.assertDeepEqual(
  { id: recent.records[0].id, ...savedFields },
  { id: 1, Title: "Scrubbed Piece 1", docID: "doc-1", docIDType: "DraftsID", Destination: "coto.studio", Status: "Writing" },
  "saves the record ID, scrubbed title, document, lowercased destination and status"
);
test.assertEqual(new Date(Updated).toISOString(), Updated, "with the time it was saved");
test.assertDeepEqual(writtenTitles(), ["Scrubbed Piece 1"], "and writes the file");

test.section("save() order");
recent = savedInOrder(1, 2, 3);
test.assertDeepEqual(titlesOf(recent), ["Piece 3", "Piece 2", "Piece 1"], "the newest save comes first");

recent.save(doc(2, { status: "Editing" }));
test.assertDeepEqual(titlesOf(recent), ["Piece 2", "Piece 3", "Piece 1"], "saving a listed document moves it to the front without a second entry");
test.assertEqual(recent.records[0].fields.Status, "Editing", "with its new status");

recent = savedInOrder(1, 2, 3);
recent.save(doc(2, { docID: "sheet-2", docIDType: "UlyssesID" }));
test.assertDeepEqual(
  recent.records.map((record) => [record.id, record.fields.docID]),
  [[2, "sheet-2"], [3, "doc-3"], [1, "doc-1"]],
  "a record saved under a new document replaces its old entry, so one record never has two"
);

recent = recentWith(entries());
recent.save({ ...doc(5), docID: "draft-4" });
test.assertDeepEqual(
  titlesOf(recent),
  ["Piece 5", "Current format", "Older Drafts format", "Older Ulysses format"],
  "an entry with no record ID is still replaced by its document ID"
);

recent = savedInOrder(...Array.from({ length: 20 }, (_, index) => index + 1));
test.assertEqual(recent.records.length, 15, "keeps at most 15 entries");
test.assertEqual(recent.records[0].fields.Title, "Piece 20", "the newest first");
test.assertEqual(recent.records[14].fields.Title, "Piece 6", "dropping the oldest");

test.section("save() refusals");
recent = savedInOrder(1);
test.assertEqual(recent.save(doc(2, { title: undefined })), false, "a document with no title is not saved");
test.assertEqual(recent.stackTrace?.errorMessage, "activeDoc?.title == undefined", "and the reason is recorded");
test.assertEqual(written, undefined, "and the file is left as it was");

test.section("delete() by document ID");
recent = savedInOrder(1, 2, 3);
test.assertEqual(recent.delete({ docID: "doc-2" }), true, "delete() reports the write");
test.assertDeepEqual(titlesOf(recent), ["Piece 3", "Piece 1"], "removes the entry with that document ID");

recent = savedInOrder(1, 2, 3);
const sameRecordOtherDocument = { recordID: 3, docID: "doc-elsewhere" };
recent.delete(sameRecordOtherDocument);
test.assertDeepEqual(titlesOf(recent), ["Piece 3", "Piece 2", "Piece 1"], "and ignores the record ID");

recent = savedInOrder(1);
test.assertEqual(recent.delete(undefined), false, "delete() with no document removes nothing");
test.assertEqual(recent.stackTrace?.errorMessage, "activeDoc == undefined", "and records the reason");
test.assertEqual(written, undefined, "and leaves the file as it was");

test.section("selectByIndex() out of range");
recent = savedInOrder(1, 2);
test.assertEqual(recent.selectByIndex(0)?.docID, "doc-2", "index 0 is the newest entry");
test.assertEqual(recent.selectByIndex(99), undefined, "an index past the end returns nothing");
test.assertEqual(recent.selectByIndex(-1), undefined, "and so does a negative index");

test.summary();
