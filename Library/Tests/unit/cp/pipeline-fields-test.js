require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/drafts-globals.js");
require("modules/cp/documents/DocumentFactory.js");
require("modules/cp/managers/DocumentManager.js");

const test = new TestAssertions("Pipeline status, destination and title");

setDraftsGlobals({
  context: new RecordingContext(),
  app: new RecordingApp(),
  draft: { uuid: "OPEN-DRAFT", content: "Some text" },
  Draft: { find: () => undefined },
});

const settings = loadRepoYAML("cp/ui.yaml");

function dependencies(ui) {
  return /** @type {any} */ ({
    ui,
    defaultTag: "pipeline",
    textUtilities: { convertMarkdown: (text) => text },
    statuses: { statusList: ["writing"], getCurrentStatus: () => "writing" },
    destinations: { isValidKey: () => true, getCurrentDestination: () => "blog", shownTitle: (key, title) => `${title}`, slugFor: (key, title) => title, lookupDestinationName: () => "Blog" },
    ulysses: { error: false, readSheet: () => undefined },
    settings: {
      documentFactory: {
        promptForDocID: { menuSettings: { menuTitle: "Enter", menuMessage: "", menuItems: [] } },
        draftsDoc: { createNewDraft: { menuSettings: { menuTitle: "Working title?", menuMessage: "", menuItems: [] } } },
        ulyssesDoc: { darftsCallbackData: { baseURL: "", runActionParams: "", uuidParams: "" } },
      },
    },
  });
}

test.section("a draft that cannot be found");

let ui = createMockUI();
let loaded = new DocumentFactory(dependencies(ui)).load({ docID: "GONE", docIDType: "DraftsID" });
test.assertEqual(loaded, undefined, "does not load, so its status and destination are never read as missing");
test.assertDeepEqual(ui.allMessages, [["error", "Document could not be loaded!"]], "and says the document could not be loaded");

test.section("a missing title");

ui = createMockUI();
const untitledSheet = new UlyssesDoc(dependencies(ui), { darftsCallbackData: { baseURL: "", runActionParams: "", uuidParams: "" } }, { docID: "SHEET-1" });
test.assertEqual(untitledSheet.scrubedTitle, "", "becomes empty text in the record's title, never \"undefined\"");

test.section("a slug already in NocoDB");

function documentsFor(record) {
  const deps = dependencies(createMockUI());
  const { draftsDoc, ulyssesDoc } = deps.settings.documentFactory;
  return {
    sheet: new UlyssesDoc(deps, ulyssesDoc, { docID: "SHEET-1", ...record }),
    draft: new DraftsDoc(deps, draftsDoc, { docID: "DRAFT-1", ...record }),
  };
}
for (const [kind, doc] of Object.entries(documentsFor({ Title: "What’s Next", Slug: "what’s-next" }))) {
  test.assertEqual(doc.slug, "what’s-next", `${kind}: is kept, so a published URL never changes`);
}
test.assertEqual(documentsFor({ Title: "What’s Next" }).sheet.slug, "What’s Next", "is made from the title when the record has none");

function managerContext(doc) {
  const managerUI = createMockUI();
  return {
    ui: managerUI,
    context: /** @type {any} */ ({
      dependencyProvider: { ui: managerUI, settings },
      get activeDoc() {
        return doc;
      },
      setActiveDoc() {},
    }),
  };
}

const untitledDoc = { title: undefined, docIDType: "UlyssesID" };
let run = managerContext(untitledDoc);
new DocumentManager(run.context).delete();
let shown = run.ui.menus[0]?.menuMessage;
test.assertEqual(shown.includes("undefined"), false, "Delete Content leaves it out of its message");

run = managerContext(untitledDoc);
new DocumentManager(run.context).modify("UlyssesID", "SHEET-1");
shown = run.ui.menus[0]?.menuMessage;
test.assertEqual(shown.includes("undefined"), false, "and so does Modify Content");

test.summary();
