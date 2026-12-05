require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-stubs.js");
require("modules/bvr/utils/Staff.js");

const test = new TestAssertions("TeamEmail");

/** @type {any} */ (globalThis).Template = RecordingTemplate;

let drafts = {};
/** @type {any} */ (globalThis).Draft = { find: (uuid) => drafts[uuid] };

require("modules/bvr/core/TeamEmail.js");

const staff = new Staff({
  AC: { name: "Amy Coach", email: "amy@example.com" },
  AD: { name: "Athletic Director", email: "ad@example.com" },
});
const listContent = "# MSG Team Emails\n\n## Player Emails\nana@school.org\n\n## Parent Emails\nrosa@example.com, ana@school.org\n";

function setup({ season = {}, list = listContent, subject = "Practice moved", message = undefined } = {}) {
  RecordingTemplate.made = [];
  drafts = list == null ? {} : { LIST: fakeDraft("LIST", list) };
  const ui = mockBVRUI({ "Email Team": { button: "create", fieldValues: { subject } } });
  const file = teamFileWith("fixture-ms", { ccStaff: ["AC", "AD"], teamEmailsDraftID: list == null ? null : "LIST", ...season });
  const team = bvrTeam("fixture-ms", { ui, bvr: { staff }, file });
  new TeamEmail(team.dependencies).create(message);
  return { ui, file };
}

test.section("creating the email");

let run = setup({ season: { ccStaff: null } });
test.assertEqual(RecordingTemplate.made[0].settings.templateTags.cc, undefined, "no CC staff leaves out the CC line");

test.section("problems stop it");

run = setup({ season: { ccStaff: ["AC", "ZZ"] } });
test.assertEqual(RecordingTemplate.made.length, 0, "an unknown CC initial creates nothing");
test.assert(run.ui.messages("error")[0]?.includes("ZZ"), "and names the initial");

run = setup({ list: "# L\n\n## Parent Emails\nrosa@example.com\ntypo@gmail\n" });
test.assertEqual(RecordingTemplate.made.length, 0, "a malformed address creates nothing");
test.assert(run.ui.messages("error")[0]?.includes("typo@gmail"), "and names it");

run = setup({ list: "# L\n\n## Player Emails\n\n## Parent Emails\n" });
test.assertEqual(RecordingTemplate.made.length, 0, "an empty list creates nothing");
test.assertEqual(run.ui.messages("error").length, 1, "and says so");

run = setup({ subject: "  " });
test.assertEqual(RecordingTemplate.made.length, 0, "a blank subject creates nothing");

test.section("first run in a season");

run = setup({ list: null });
const listDraft = RecordingTemplate.made[0];
test.assertEqual(RecordingTemplate.made.length, 1, "with no list draft it makes one instead of the email");
test.assertEqual(listDraft.settings.templateFile, "bvr/team-emails.mustache", "from the list template");
test.assertEqual(listDraft.settings.templateTags.parent_heading, "## Parent Emails", "with the headings the list reads");
test.assertEqual(run.file.seasons["2026-fall"].teamEmailsDraftID, "NEW-1", "saves its ID on the season");
test.assertEqual(run.file.saves, 1, "in one save");
test.assertDeepEqual(listDraft.steps, ["archive", "save", "activate"], "archives it and opens it");
test.assert(run.ui.messages("info")[0]?.includes(listDraft.displayTitle), "telling the coach what to do next");

drafts = {};
run = setup({ season: { teamEmailsDraftID: "GONE" }, list: null });
test.assertEqual(RecordingTemplate.made[0]?.settings.templateFile, "bvr/team-emails.mustache", "a deleted list draft is made again");

test.section("cleaning");

const ui = mockBVRUI();
const target = fakeDraft("LIST", "# L\n\n## Parent Emails\nRosa <ROSA@example.com>;; lee@example.com\n");
TeamEmail.clean(target, ui);
test.assertEqual(target.content, "# L\n\n## Parent Emails\nrosa@example.com, lee@example.com\n", "rewrites the draft");
test.assertDeepEqual(ui.messages("success"), ["Cleaned 2 addresses."], "and counts the addresses");

const flagged = fakeDraft("LIST", "# L\n\n## Parent Emails\nrosa@example.com typo@gmail\n");
const flaggedUI = mockBVRUI();
TeamEmail.clean(flagged, flaggedUI);
test.assert(flaggedUI.messages("warning")[0]?.includes("typo@gmail"), "warns about malformed addresses");

const notList = fakeDraft("X", "# Notes\nrosa@example.com");
const notListUI = mockBVRUI();
TeamEmail.clean(notList, notListUI);
test.assertEqual(notList.content, "# Notes\nrosa@example.com", "leaves a draft without the sections alone");
test.assertEqual(notListUI.messages("error").length, 1, "and says why");

test.summary();
