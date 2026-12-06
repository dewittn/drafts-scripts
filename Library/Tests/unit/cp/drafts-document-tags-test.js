require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/drafts-globals.js");
require("modules/cp/core/Statuses.js");
require("modules/cp/core/Destinations.js");
require("modules/cp/utils/TextUtilities.js");
require("modules/cp/documents/DraftsDocument.js");

const test = new TestAssertions("DraftsDoc status and destination tags");

function taggedDraft(tags) {
  return {
    uuid: "DRAFT-1",
    tags: [...tags],
    updates: 0,
    hasTag(tag) {
      return this.tags.includes(tag);
    },
    addTag(tag) {
      if (!this.hasTag(tag)) this.tags.push(tag);
    },
    removeTag(tag) {
      this.tags = this.tags.filter((existing) => existing != tag);
    },
    update() {
      this.updates++;
    },
  };
}

function draftsDocWith(tags) {
  const working = taggedDraft(tags);
  setDraftsGlobals({ draft: { uuid: "OPEN-DRAFT" }, Draft: { find: () => working } });
  const ui = createMockUI();
  const settings = {
    statuses: { statusList: ["Drafting", "Writing", "Editing"], selectStatus: { menuSettings: { menuTitle: "", menuMessage: "", menuItems: [] } } },
    destinations: { destinationsFile: "destinations.json", errorMessage2: "", menuPicker: { name: "destination", label: "" }, menuSettings: { menuTitle: "", menuMessage: "", menuItems: [] } },
  };
  const destinationsFile = { Content: { inbox: {}, storytelling: {} } };
  const base = { ui, settings, tableName: "Content", textUtilities: new TextUtilities(), fileSystem: { read: () => destinationsFile } };
  const deps = /** @type {any} */ ({ ...base, defaultTag: "Pipeline", statuses: new Statuses(base), destinations: new Destinations(base) });
  return { doc: new DraftsDoc(deps, /** @type {any} */ ({}), { docID: "DRAFT-1" }), working };
}

test.section("status");

let { doc, working } = draftsDocWith(["inbox", "Pipeline::Drafting"]);
doc.status = "Editing";
test.assertDeepEqual(working.tags, ["inbox", "Pipeline::Editing"], "a new status replaces the old pipeline status tag");
test.assertEqual(doc.status, "Editing", "and is the draft's status");

({ doc, working } = draftsDocWith(["inbox", "Writing"]));
doc.status = "Editing";
test.assertDeepEqual(working.tags, ["inbox", "Editing"], "outside the pipeline, the plain status tag is replaced too");

({ doc, working } = draftsDocWith(["inbox", "Pipeline::Drafting", "Pipeline::Writing"]));
doc.status = "Editing";
test.assertDeepEqual(working.tags, ["inbox", "Pipeline::Editing"], "and any leftover status tags go with it");

test.section("destination");

({ doc, working } = draftsDocWith(["inbox", "Pipeline::Writing"]));
doc.destination = "storytelling";
test.assertDeepEqual(working.tags, ["Pipeline::Writing", "storytelling"], "a new destination replaces the old destination tag");
test.assertEqual(doc.destination, "storytelling", "and is the draft's destination");

({ doc, working } = draftsDocWith(["inbox", "Pipeline::Writing"]));
doc.destination = "substack";
test.assertDeepEqual(working.tags, ["inbox", "Pipeline::Writing"], "an unknown destination changes nothing");

test.summary();
