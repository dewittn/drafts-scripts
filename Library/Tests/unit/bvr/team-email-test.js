require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-stubs.js");
require("modules/bvr/utils/Staff.js");

const test = new TestAssertions("TeamEmail");

class StubTemplate {
  static created = [];

  constructor(settings) {
    this.settings = settings;
    this.draftID = `NEW-${StubTemplate.created.length + 1}`;
    this.displayTitle = "MSG Team Emails: 2026 Fall";
    this.steps = [];
    StubTemplate.created.push(this);
  }

  archive() {
    this.steps.push("archive");
    return this;
  }

  save() {
    this.steps.push("save");
    return this;
  }

  activate() {
    this.steps.push("activate");
    return this;
  }
}
/** @type {any} */ (globalThis).Template = StubTemplate;

let drafts = {};
/** @type {any} */ (globalThis).Draft = { find: (uuid) => drafts[uuid] };

require("modules/bvr/core/TeamEmail.js");

const staff = new Staff({
  AC: { name: "Amy Coach", email: "amy@example.com" },
  AD: { name: "Athletic Director", email: "ad@example.com" },
});
const listContent = "# MSG Team Emails\n\n## Player Emails\nana@school.org\n\n## Parent Emails\nrosa@example.com, ana@school.org\n";

function setup({ season = {}, list = listContent, subject = "Practice moved", usesTeamFile = true, message = undefined } = {}) {
  StubTemplate.created = [];
  drafts = list == null ? {} : { LIST: fakeDraft("LIST", list) };
  const ui = mockBVRUI({ "Email Team": { button: "create", fieldValues: { subject } } });
  const updates = [];
  const entry = { ccStaff: ["AC", "AD"], teamEmailsDraftID: list == null ? null : "LIST", ...season };
  const store = { updateSeason: (id, fields) => updates.push({ id, fields }), saves: 0, save() { this.saves++; } };
  const team = {
    season: {
      usesTeamFile,
      teamName: "MSG Soccer",
      currentSeasonID: "2026-fall",
      currentSeasonData: entry,
      store,
      ensureCurrentSeason: () => true,
    },
    gblTmplSettings: { teamAbbr: "MSG", teamName: "MSG Soccer", defaultDraftTags: ["bvr/msg"], currentSeasonLabel: "2026 Fall" },
  };
  const tmplSettings = {
    teamEmail: { templateFile: "bvr/team-email.mustache", draftTags: ["bvr/msg/team-email"] },
    teamEmailList: { templateFile: "bvr/team-emails.mustache" },
  };
  new TeamEmail({ bvr: { ui, staff }, team, tmplSettings }).create(message);
  return { ui, updates, store };
}
const messages = (ui, type) =>
  ui.getInteractionsByType("appMessage").filter((m) => m.messageType == type).map((m) => m.message);

test.section("creating the email");

let run = setup();
let email = StubTemplate.created[0];
test.assertEqual(StubTemplate.created.length, 1, "creates one draft");
test.assertEqual(email.settings.templateFile, "bvr/team-email.mustache", "from the team email template");
test.assertEqual(email.settings.templateTags.to, "ana@school.org, rosa@example.com", "To holds players and parents once each");
test.assertEqual(email.settings.templateTags.cc, "Amy Coach <amy@example.com>, Athletic Director <ad@example.com>", "CC holds the season's staff");
test.assertEqual(email.settings.templateTags.subject, "Practice moved", "with the typed subject");
test.assertEqual(email.settings.templateTags.team_abbr, "MSG", "and the team tags");
test.assertDeepEqual(email.settings.draftTags, ["bvr/msg", "bvr/msg/team-email"], "tagged for the team");
test.assertDeepEqual(email.steps, ["archive", "save", "activate"], "archived like the weekly email and opened");

run = setup({ season: { ccStaff: null } });
test.assertEqual(StubTemplate.created[0].settings.templateTags.cc, undefined, "no CC staff leaves out the CC line");

test.assertEqual(email.settings.templateTags.body, undefined, "with no body for the coach to write");

run = setup({ message: { subject: "Game Canceled (Wednesday 12/2)", body: "Hello,\n\nNo game." } });
email = StubTemplate.created[0];
test.assertEqual(run.ui.getInteractionsByType("buildMenu").length, 0, "a given subject skips the prompt");
test.assertEqual(email.settings.templateTags.subject, "Game Canceled (Wednesday 12/2)", "and is used");
test.assertEqual(email.settings.templateTags.body, "Hello,\n\nNo game.", "a given body fills the email");

test.section("problems stop it");

run = setup({ season: { ccStaff: ["AC", "ZZ"] } });
test.assertEqual(StubTemplate.created.length, 0, "an unknown CC initial creates nothing");
test.assert(messages(run.ui, "error")[0]?.includes("ZZ"), "and names the initial");

run = setup({ list: "# L\n\n## Parent Emails\nrosa@example.com\ntypo@gmail\n" });
test.assertEqual(StubTemplate.created.length, 0, "a malformed address creates nothing");
test.assert(messages(run.ui, "error")[0]?.includes("typo@gmail"), "and names it");

run = setup({ list: "# L\n\n## Player Emails\n\n## Parent Emails\n" });
test.assertEqual(StubTemplate.created.length, 0, "an empty list creates nothing");
test.assertEqual(messages(run.ui, "error").length, 1, "and says so");

run = setup({ subject: "  " });
test.assertEqual(StubTemplate.created.length, 0, "a blank subject creates nothing");

run = setup({ usesTeamFile: false });
test.assertEqual(StubTemplate.created.length, 0, "a team on records.json creates nothing");

test.section("first run in a season");

run = setup({ list: null });
const listDraft = StubTemplate.created[0];
test.assertEqual(StubTemplate.created.length, 1, "with no list draft it makes one instead of the email");
test.assertEqual(listDraft.settings.templateFile, "bvr/team-emails.mustache", "from the list template");
test.assertEqual(listDraft.settings.templateTags.parent_heading, "## Parent Emails", "with the headings the list reads");
test.assertDeepEqual(run.updates, [{ id: "2026-fall", fields: { teamEmailsDraftID: "NEW-1" } }], "saves its ID on the season");
test.assertEqual(run.store.saves, 1, "in one save");
test.assertDeepEqual(listDraft.steps, ["archive", "save", "activate"], "archives it and opens it");
test.assert(messages(run.ui, "info")[0]?.includes("MSG Team Emails: 2026 Fall"), "telling the coach what to do next");

drafts = {};
run = setup({ season: { teamEmailsDraftID: "GONE" }, list: null });
test.assertEqual(StubTemplate.created[0]?.settings.templateFile, "bvr/team-emails.mustache", "a deleted list draft is made again");

test.section("cleaning");

const ui = mockBVRUI();
const target = fakeDraft("LIST", "# L\n\n## Parent Emails\nRosa <ROSA@example.com>;; lee@example.com\n");
TeamEmail.clean(/** @type {any} */ (target), ui);
test.assertEqual(target.content, "# L\n\n## Parent Emails\nrosa@example.com, lee@example.com\n", "rewrites the draft");
test.assertDeepEqual(messages(ui, "success"), ["Cleaned 2 addresses."], "and counts the addresses");

const flagged = fakeDraft("LIST", "# L\n\n## Parent Emails\nrosa@example.com typo@gmail\n");
const flaggedUI = mockBVRUI();
TeamEmail.clean(/** @type {any} */ (flagged), flaggedUI);
test.assert(messages(flaggedUI, "warning")[0]?.includes("typo@gmail"), "warns about malformed addresses");

const notList = fakeDraft("X", "# Notes\nrosa@example.com");
const notListUI = mockBVRUI();
TeamEmail.clean(/** @type {any} */ (notList), notListUI);
test.assertEqual(notList.content, "# Notes\nrosa@example.com", "leaves a draft without the sections alone");
test.assertEqual(messages(notListUI, "error").length, 1, "and says why");

test.summary();
