require("../Tests/fixtures/assertions.js");
require("modules/nr/QueryLetter.js");

const test = new TestAssertions("QueryLetter");

test.section("parseAgentLabel");

test.assertDeepEqual(
  QueryLetter.parseAgentLabel("Jane Doe"),
  { name: "Jane Doe", note: "" },
  "plain name",
);
test.assertDeepEqual(
  QueryLetter.parseAgentLabel("**Jane Doe** (Big Agency)"),
  { name: "Jane Doe", note: "Big Agency" },
  "strips emphasis and extracts parenthetical",
);
test.assertDeepEqual(
  QueryLetter.parseAgentLabel("Jane Doe - queried via referral"),
  { name: "Jane Doe", note: "queried via referral" },
  "dash separated note",
);
test.assertDeepEqual(
  QueryLetter.parseAgentLabel("[Jane Doe](https://example.com) (Agency) – fall 2026"),
  { name: "Jane Doe", note: "Agency – fall 2026" },
  "markdown link, parenthetical, and dash note",
);

test.section("create()");

const originalTemplate = Template;
let createdTemplates = [];
let templateText = "Dear [[agent]],";
Template = class {
  static load() {
    return templateText;
  }
  constructor(settings) {
    this.settings = settings;
    this.archived = false;
    this.flaggedWith = undefined;
    this.saved = false;
    this.activated = false;
    createdTemplates.push(this);
  }
  archive() {
    this.archived = true;
    return this;
  }
  flag(color) {
    this.flaggedWith = color;
    return this;
  }
  save() {
    this.saved = true;
    return this;
  }
  activate() {
    this.activated = true;
    return this;
  }
};

function makeTask(label, isCompleted) {
  return { label, line: `- [${isCompleted ? "x" : " "}] ${label}`, isCompleted };
}

function makeSourceDraft(tasks) {
  return {
    tasks,
    completed: [],
    updated: 0,
    get incompleteTasks() {
      return this.tasks.filter((task) => !task.isCompleted);
    },
    completeTask(task) {
      this.completed.push(task.label);
      task.isCompleted = true;
      return true;
    },
    update() {
      this.updated++;
    },
  };
}

function makeUI(pickerIndex, extraFields = {}, shown = true) {
  const ui = { messages: [], menus: [] };
  ui.buildMenu = (menu) => {
    ui.menus.push(menu);
    const pickerName = menu.menuItems[0].data.name;
    return {
      show: () => shown,
      fieldValues: { [pickerName]: [pickerIndex], ...extraFields },
    };
  };
  ui.displayAppMessage = (type, message) => ui.messages.push({ type, message });
  ui.displayErrorMessage = (message) => {
    ui.messages.push({ type: "error", message });
    return false;
  };
  return ui;
}

const settings = {
  templateFile: "nr/query-letter.mustache",
  draftTags: ["authoring/wfid/query"],
  flag: "red",
  tagFields: ["queryType"],
  pickerData: { name: "agent", label: "Agent" },
  menuSettings: {
    menuTitle: "New Query Letter",
    menuItems: [{ type: "button", data: { name: "Create", value: "create" } }],
  },
};

createdTemplates = [];
let source = makeSourceDraft([
  makeTask("Alice Agent", true),
  makeTask("Bob Books (Bookish Lit)", false),
  makeTask("Carol Cover", false),
]);
let ui = makeUI(1, {
  represented: "SOME TITLE",
  queryType: ["Email"],
  genre: ["Upmarket literary fiction"],
  email: "carol@example.com",
});
let result = new QueryLetter(settings, ui, source).create();

test.assertDeepEqual(
  ui.menus[0].menuItems[0].data.columns,
  [["Bob Books (Bookish Lit)", "Carol Cover"]],
  "picker lists only unqueried agents",
);
test.assertEqual(ui.menus[0].menuItems.length, 2, "picker is prepended to configured menu items");
test.assertEqual(settings.menuSettings.menuItems.length, 1, "shared menu settings are not mutated");
test.assertEqual(createdTemplates.length, 1, "one template draft created");
test.assertEqual(createdTemplates[0].settings.templateTags.agent, "Carol Cover", "agent tag set from picker");
test.assertEqual(createdTemplates[0].settings.templateTags.represented, "SOME TITLE", "extra field becomes template tag");
test.assertEqual(createdTemplates[0].settings.templateTags.genre, "upmarket literary fiction", "select field becomes lowercase template tag");
test.assertEqual(createdTemplates[0].settings.templateTags.email, "carol@example.com", "email field becomes template tag");
test.assertEqual(createdTemplates[0].settings.templateTags.queryType_email, "email", "chosen select value sets a lowercase section tag");
test.assertEqual(createdTemplates[0].settings.templateTags.queryType_query_manager, undefined, "unchosen select value sets no section tag");
test.assertDeepEqual(createdTemplates[0].settings.draftTags, ["authoring/wfid/query", "email"], "draft tagged with query type");
test.assert(createdTemplates[0].archived, "new draft is archived");
test.assertEqual(createdTemplates[0].flaggedWith, "red", "new draft is flagged with the settings' color");
test.assert(createdTemplates[0].saved, "new draft is saved");
test.assert(createdTemplates[0].activated, "new draft is loaded in editor");
test.assertDeepEqual(source.completed, ["Carol Cover"], "selected agent checked off in source");
test.assertEqual(source.updated, 1, "source draft updated once");
test.assertEqual(ui.messages[0]?.type, "success", "success message shown");
test.assertEqual(result, createdTemplates[0], "create() returns the template");

createdTemplates = [];
ui = makeUI(0, { genre: ["literary fiction", "magical realism"] });
new QueryLetter(settings, ui, source).create();
test.assertEqual(createdTemplates[0].settings.templateTags.genre, "literary fiction, magical realism", "multi-select values are joined");
test.assertDeepEqual(
  ui.menus[0].menuItems[0].data.columns,
  [["Bob Books (Bookish Lit)"]],
  "completed agent excluded on next run",
);
test.assertEqual(createdTemplates[0].settings.templateTags.agentNote, "Bookish Lit", "agentNote tag carries parenthetical");
test.assertDeepEqual(createdTemplates[0].settings.draftTags, ["authoring/wfid/query"], "no query type chosen adds no extra tag");

createdTemplates = [];
source = makeSourceDraft([makeTask("Hal Hyphen", false)]);
ui = makeUI(0, { queryType: ["Query Manager"] });
new QueryLetter(settings, ui, source).create();
test.assertDeepEqual(createdTemplates[0].settings.draftTags, ["authoring/wfid/query", "query-manager"], "multi-word choice tags with hyphens");
test.assertEqual(createdTemplates[0].settings.templateTags.queryType, "query manager", "multi-word choice fills its tag lowercased");
test.assertEqual(createdTemplates[0].settings.templateTags.queryType_query_manager, "query manager", "and sets a section tag with underscores");
test.assertDeepEqual(settings.draftTags, ["authoring/wfid/query"], "shared draftTags setting is not mutated");

createdTemplates = [];
source = makeSourceDraft([makeTask("Sam Switch", false), makeTask("Ola Off", false)]);
ui = makeUI(0, { offerSample: true });
new QueryLetter(settings, ui, source).create();
test.assertEqual(createdTemplates[0].settings.templateTags.offerSample, true, "switch on sets a true tag");
ui = makeUI(0, { offerSample: false });
new QueryLetter(settings, ui, source).create();
test.assertEqual(createdTemplates[1].settings.templateTags.offerSample, false, "switch off sets a false tag");

createdTemplates = [];
source = makeSourceDraft([makeTask("Dan Deal", false)]);
ui = makeUI(0, {}, false);
result = new QueryLetter(settings, ui, source).create();
test.assertEqual(result, false, "cancelled prompt returns false");
test.assertEqual(createdTemplates.length, 0, "no draft created when cancelled");
test.assertDeepEqual(source.completed, [], "no task completed when cancelled");

createdTemplates = [];
source = makeSourceDraft([makeTask("Tia Template", false)]);
ui = makeUI(0, { queryType: ["Email"] });
templateText = undefined;
test.assertDoesNotThrow(() => {
  result = new QueryLetter(/** @type {any} */ (settings), /** @type {any} */ (ui), /** @type {any} */ (source)).create();
}, "a template that cannot be read does not throw");
templateText = "Dear [[agent]],";
test.assertEqual(result, false, "returns false when the template cannot be read");
test.assertDeepEqual(ui.messages, [{ type: "error", message: 'Query letter template "nr/query-letter.mustache" could not be read!' }], "shows one error naming the template");
test.assertEqual(createdTemplates.length, 0, "no draft created without a template");
test.assertDeepEqual(source.completed, [], "the agent is not marked queried");
test.assertEqual(source.updated, 0, "the agent list is left unchanged");

createdTemplates = [];
source = makeSourceDraft([makeTask("Lou List", false)]);
ui = makeUI(0, { queryType: "Email" });
new QueryLetter(/** @type {any} */ (settings), /** @type {any} */ (ui), /** @type {any} */ (source)).create();
test.assertDeepEqual(createdTemplates[0].settings.draftTags, ["authoring/wfid/query"], "a tag field value that is not a list adds no tag");

source = makeSourceDraft([makeTask("Eve Everyone", true)]);
ui = makeUI(0);
new QueryLetter(settings, ui, source).create();
test.assertEqual(ui.messages[0]?.type, "info", "info message when every agent queried");
test.assertEqual(ui.menus.length, 0, "no prompt when every agent queried");

ui = makeUI(0);
const missing = new QueryLetter({ ...settings, sourceDraftUUID: "nope", sourceTag: "none" }, ui, null);
Draft = { find: () => undefined, query: () => [] };
missing.create();
test.assertEqual(ui.messages[0]?.type, "error", "error when source draft missing");

test.section("sourceDraft lookup");

const storedCopy = { uuid: "LIST-1", ...makeSourceDraft([makeTask("Fay Find", false)]) };
const taggedCopy = { uuid: "LIST-2", ...makeSourceDraft([makeTask("Gus Gone", false)]) };
Draft = {
  find: (uuid) => (uuid == "LIST-1" ? storedCopy : undefined),
  query: () => [taggedCopy],
};

draft = undefined;
let lookup = new QueryLetter({ ...settings, sourceDraftUUID: "LIST-1", sourceTag: "t" }, makeUI(0), null);
test.assertEqual(lookup.sourceDraft, storedCopy, "finds source draft by UUID when nothing is open");

lookup = new QueryLetter({ ...settings, sourceDraftUUID: "missing", sourceTag: "t" }, makeUI(0), null);
test.assertEqual(lookup.sourceDraft, taggedCopy, "falls back to tag query when UUID is missing");

draft = { uuid: "LIST-1", ...makeSourceDraft([makeTask("Fay Find", false)]) };
lookup = new QueryLetter({ ...settings, sourceDraftUUID: "LIST-1", sourceTag: "t" }, makeUI(0), null);
test.assertEqual(lookup.sourceDraft, draft, "uses the global draft when the agent list is the open draft");

draft = { uuid: "OTHER", ...makeSourceDraft([]) };
lookup = new QueryLetter({ ...settings, sourceDraftUUID: "LIST-1", sourceTag: "t" }, makeUI(0), null);
test.assertEqual(lookup.sourceDraft, storedCopy, "ignores the global draft when a different draft is open");

test.section("choice tags from nr-settings.yaml");

const realSettings = (typeof loadRepoYAML != "undefined"
  ? loadRepoYAML("nr-settings.yaml")
  : FileManager.createCloud().readJSON("/Library/Data/nr-settings.json")).queryLetter;
const realChoices = Object.fromEntries(
  realSettings.menuSettings.menuItems.filter((item) => item.type == "select").map((item) => [item.data.name, item.data.values]),
);
test.assertDeepEqual(realSettings.tagFields, ["queryType"], "only queryType tags the draft");

const choiceCases = [
  { field: "queryType", choice: "Email", draftTags: ["authoring/wfid/query", "email"], sectionTag: "queryType_email" },
  { field: "queryType", choice: "Query Manager", draftTags: ["authoring/wfid/query", "query-manager"], sectionTag: "queryType_query_manager" },
  { field: "genre", choice: "Upmarket literary fiction", draftTags: ["authoring/wfid/query"], sectionTag: "genre_upmarket_literary_fiction" },
  { field: "genre", choice: "Literary fiction", draftTags: ["authoring/wfid/query"], sectionTag: "genre_literary_fiction" },
];
for (const { field, choice, draftTags, sectionTag } of choiceCases) {
  test.assertIncludes(realChoices[field], choice, `${field} offers "${choice}"`);
  createdTemplates = [];
  source = makeSourceDraft([makeTask("Ivy Index", false)]);
  new QueryLetter(realSettings, makeUI(0, { [field]: [choice] }), source).create();
  const made = createdTemplates[0]?.settings;
  test.assertDeepEqual(made?.draftTags, draftTags, `"${choice}": draft tags`);
  test.assertEqual(made?.templateTags[field], choice.toLowerCase(), `"${choice}": ${field} tag`);
  test.assertEqual(made?.templateTags[sectionTag], choice.toLowerCase(), `"${choice}": ${sectionTag} tag`);
}
test.assertEqual(createdTemplates[0]?.settings.workspaceName, "Query Letters", "the letter opens in the Query Letters workspace");
test.assertDeepEqual(realSettings.draftTags, ["authoring/wfid/query"], "the settings' draftTags are not mutated");

Template = originalTemplate;

test.section("Template.flag");

const flagTarget = (color) => {
  const template = Object.create(Template.prototype);
  template.draft = {};
  template.flag(color);
  return template.draft.flagType;
};
test.assertEqual(flagTarget("red"), 1, "red is Drafts flagType 1");
test.assertEqual(flagTarget("Orange"), 0, "names are case-insensitive, orange is 0");
test.assertEqual(flagTarget("gray"), 6, "gray is 6");
test.assertEqual(flagTarget("crimson"), undefined, "an unknown color leaves the draft unflagged");
test.summary();
