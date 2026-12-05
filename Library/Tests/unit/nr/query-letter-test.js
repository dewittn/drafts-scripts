require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/drafts-globals.js");
setDraftsGlobals({ Template: RecordingTemplate });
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

function makeTask(label, isCompleted) {
  return { label, line: `- [${isCompleted ? "x" : " "}] ${label}`, isCompleted };
}

/** @returns {any} */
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

const pickAgent = (row, fields = {}) => ({ answers: [{ fieldValues: { agent: [row], ...fields } }] });

/** @type {QueryLetterSettings} */
const settings = {
  sourceDraftUUID: "AGENT-LIST",
  sourceTag: "query/agents",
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

RecordingTemplate.made = [];
let source = makeSourceDraft([
  makeTask("Alice Agent", true),
  makeTask("Bob Books (Bookish Lit)", false),
  makeTask("Carol Cover", false),
]);
let ui = createMockUI(pickAgent(1, {
  represented: "SOME TITLE",
  queryType: ["Email"],
  genre: ["Upmarket literary fiction"],
  email: "carol@example.com",
}));
let result = new QueryLetter(settings, ui, source).create();

test.assertDeepEqual(
  ui.menus[0].menuItems[0].data.columns,
  [["Bob Books (Bookish Lit)", "Carol Cover"]],
  "picker lists only unqueried agents",
);
test.assertEqual(ui.menus[0].menuItems.length, 2, "picker is prepended to configured menu items");
test.assertEqual(settings.menuSettings.menuItems.length, 1, "shared menu settings are not mutated");
test.assertEqual(RecordingTemplate.made.length, 1, "one template draft created");
test.assertEqual(RecordingTemplate.made[0].settings.templateTags.agent, "Carol Cover", "agent tag set from picker");
test.assertEqual(RecordingTemplate.made[0].settings.templateTags.represented, "SOME TITLE", "extra field becomes template tag");
test.assertEqual(RecordingTemplate.made[0].settings.templateTags.genre, "upmarket literary fiction", "select field becomes lowercase template tag");
test.assertEqual(RecordingTemplate.made[0].settings.templateTags.email, "carol@example.com", "email field becomes template tag");
test.assertEqual(RecordingTemplate.made[0].settings.templateTags.queryType_email, "email", "chosen select value sets a lowercase section tag");
test.assertEqual(RecordingTemplate.made[0].settings.templateTags.queryType_query_manager, undefined, "unchosen select value sets no section tag");
test.assertDeepEqual(RecordingTemplate.made[0].settings.draftTags, ["authoring/wfid/query", "email"], "draft tagged with query type");
test.assertIncludes(RecordingTemplate.made[0].steps, "archive", "new draft is archived");
test.assertEqual(RecordingTemplate.made[0].flaggedWith, "red", "new draft is flagged with the settings' color");
test.assertIncludes(RecordingTemplate.made[0].steps, "save", "new draft is saved");
test.assertIncludes(RecordingTemplate.made[0].steps, "activate", "new draft is loaded in editor");
test.assertDeepEqual(source.completed, ["Carol Cover"], "selected agent checked off in source");
test.assertEqual(source.updated, 1, "source draft updated once");
test.assertDeepEqual(ui.allMessages.map(([type]) => type), ["success"], "success message shown");
test.assertEqual(result, RecordingTemplate.made[0], "create() returns the template");

RecordingTemplate.made = [];
ui = createMockUI(pickAgent(0, { genre: ["literary fiction", "magical realism"] }));
new QueryLetter(settings, ui, source).create();
test.assertEqual(RecordingTemplate.made[0].settings.templateTags.genre, "literary fiction, magical realism", "multi-select values are joined");
test.assertDeepEqual(
  ui.menus[0].menuItems[0].data.columns,
  [["Bob Books (Bookish Lit)"]],
  "completed agent excluded on next run",
);
test.assertEqual(RecordingTemplate.made[0].settings.templateTags.agentNote, "Bookish Lit", "agentNote tag carries parenthetical");
test.assertDeepEqual(RecordingTemplate.made[0].settings.draftTags, ["authoring/wfid/query"], "no query type chosen adds no extra tag");

RecordingTemplate.made = [];
source = makeSourceDraft([makeTask("Hal Hyphen", false)]);
ui = createMockUI(pickAgent(0, { queryType: ["Query Manager"] }));
new QueryLetter(settings, ui, source).create();
test.assertDeepEqual(RecordingTemplate.made[0].settings.draftTags, ["authoring/wfid/query", "query-manager"], "multi-word choice tags with hyphens");
test.assertEqual(RecordingTemplate.made[0].settings.templateTags.queryType, "query manager", "multi-word choice fills its tag lowercased");
test.assertEqual(RecordingTemplate.made[0].settings.templateTags.queryType_query_manager, "query manager", "and sets a section tag with underscores");
test.assertDeepEqual(settings.draftTags, ["authoring/wfid/query"], "shared draftTags setting is not mutated");

RecordingTemplate.made = [];
source = makeSourceDraft([makeTask("Sam Switch", false), makeTask("Ola Off", false)]);
ui = createMockUI(pickAgent(0, { offerSample: true }));
new QueryLetter(settings, ui, source).create();
test.assertEqual(RecordingTemplate.made[0].settings.templateTags.offerSample, true, "switch on sets a true tag");
ui = createMockUI(pickAgent(0, { offerSample: false }));
new QueryLetter(settings, ui, source).create();
test.assertEqual(RecordingTemplate.made[1].settings.templateTags.offerSample, false, "switch off sets a false tag");

RecordingTemplate.made = [];
source = makeSourceDraft([makeTask("Dan Deal", false)]);
ui = createMockUI({ answers: [{ shown: false }] });
result = new QueryLetter(settings, ui, source).create();
test.assertEqual(result, false, "cancelled prompt returns false");
test.assertEqual(RecordingTemplate.made.length, 0, "no draft created when cancelled");
test.assertDeepEqual(source.completed, [], "no task completed when cancelled");

RecordingTemplate.made = [];
source = makeSourceDraft([makeTask("Tia Template", false)]);
ui = createMockUI(pickAgent(0, { queryType: ["Email"] }));
RecordingTemplate.text = undefined;
test.assertDoesNotThrow(() => {
  result = new QueryLetter(settings, ui, source).create();
}, "a template that cannot be read does not throw");
RecordingTemplate.text = "template text";
test.assertEqual(result, false, "returns false when the template cannot be read");
test.assertDeepEqual(ui.allMessages, [["error", 'Query letter template "nr/query-letter.mustache" could not be read!']], "shows one error naming the template");
test.assertEqual(RecordingTemplate.made.length, 0, "no draft created without a template");
test.assertDeepEqual(source.completed, [], "the agent is not marked queried");
test.assertEqual(source.updated, 0, "the agent list is left unchanged");

RecordingTemplate.made = [];
source = makeSourceDraft([makeTask("Lou List", false)]);
ui = createMockUI(pickAgent(0, { queryType: "Email" }));
new QueryLetter(settings, ui, source).create();
test.assertDeepEqual(RecordingTemplate.made[0].settings.draftTags, ["authoring/wfid/query"], "a tag field value that is not a list adds no tag");

source = makeSourceDraft([makeTask("Eve Everyone", true)]);
ui = createMockUI();
new QueryLetter(settings, ui, source).create();
test.assertDeepEqual(ui.allMessages.map(([type]) => type), ["info"], "info message when every agent queried");
test.assertEqual(ui.menus.length, 0, "no prompt when every agent queried");

ui = createMockUI();
const missing = new QueryLetter({ ...settings, sourceDraftUUID: "nope", sourceTag: "none" }, ui, null);
setDraftsGlobals({ Draft: { find: () => undefined, query: () => [] } });
missing.create();
test.assertDeepEqual(ui.allMessages.map(([type]) => type), ["error"], "error when source draft missing");

test.section("sourceDraft lookup");

const storedCopy = { uuid: "LIST-1", ...makeSourceDraft([makeTask("Fay Find", false)]) };
const taggedCopy = { uuid: "LIST-2", ...makeSourceDraft([makeTask("Gus Gone", false)]) };
setDraftsGlobals({
  Draft: {
    find: (uuid) => (uuid == "LIST-1" ? storedCopy : undefined),
    query: () => [taggedCopy],
  },
  draft: undefined,
});
let lookup = new QueryLetter({ ...settings, sourceDraftUUID: "LIST-1", sourceTag: "t" }, createMockUI(), null);
test.assertEqual(lookup.sourceDraft, storedCopy, "finds source draft by UUID when nothing is open");

lookup = new QueryLetter({ ...settings, sourceDraftUUID: "missing", sourceTag: "t" }, createMockUI(), null);
test.assertEqual(lookup.sourceDraft, taggedCopy, "falls back to tag query when UUID is missing");

const openList = { uuid: "LIST-1", ...makeSourceDraft([makeTask("Fay Find", false)]) };
setDraftsGlobals({ draft: openList });
lookup = new QueryLetter({ ...settings, sourceDraftUUID: "LIST-1", sourceTag: "t" }, createMockUI(), null);
test.assertEqual(lookup.sourceDraft, openList, "uses the global draft when the agent list is the open draft");

setDraftsGlobals({ draft: { uuid: "OTHER", ...makeSourceDraft([]) } });
lookup = new QueryLetter({ ...settings, sourceDraftUUID: "LIST-1", sourceTag: "t" }, createMockUI(), null);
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
  RecordingTemplate.made = [];
  source = makeSourceDraft([makeTask("Ivy Index", false)]);
  new QueryLetter(realSettings, createMockUI(pickAgent(0, { [field]: [choice] })), source).create();
  const made = RecordingTemplate.made[0]?.settings;
  test.assertDeepEqual(made?.draftTags, draftTags, `"${choice}": draft tags`);
  test.assertEqual(made?.templateTags[field], choice.toLowerCase(), `"${choice}": ${field} tag`);
  test.assertEqual(made?.templateTags[sectionTag], choice.toLowerCase(), `"${choice}": ${sectionTag} tag`);
}
test.assertEqual(RecordingTemplate.made[0]?.settings.workspaceName, "Query Letters", "the letter opens in the Query Letters workspace");
test.assertDeepEqual(realSettings.draftTags, ["authoring/wfid/query"], "the settings' draftTags are not mutated");

require("modules/cp/templates/Template.js");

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
