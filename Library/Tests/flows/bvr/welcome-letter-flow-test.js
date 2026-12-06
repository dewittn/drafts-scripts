require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Welcome Letter in the simulator");

const staff = JSON.parse(bvrSimFixture("staff.json"));
Object.assign(staff.people.HC, { coachingSince: "2019-08-15", headCoachSince: { ultimate: "2022-08-15" } });
Object.assign(staff.people, {
  AC1: { name: "Sim Assistant One", email: "one@example.com" },
  AC2: { name: "Sim Assistant Two", email: "two@example.com" },
});
const coachedSeason = {
  "/Library/Data/bvr/staff.json": staff,
  ...bvrSimTeamFileWith({ coaches: { head: "HC", assistants: ["AC1", "AC2"] } }),
};

const sim = bvrSimulation({}, { files: coachedSeason });
sim.run("Welcome Letter", "SIM-PLAN-FU-W6");

assertRecordedFlow(test, "bvr/welcome-letter", sim);
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.section("the letter");

const letter = sim.findDraft(sim.editor.uuid ?? "");
test.assertDeepEqual(
  { tags: letter?.tags, isArchived: letter?.isArchived },
  { tags: ["bvr/fixture/us"], isArchived: true },
  "the letter is tagged for the team and archived",
);
const text = letter?.content ?? "";
for (const [value, label] of [
  ["5th", "the head coach's year as head coach of this sport"],
  ["8th", "the head coach's year coaching"],
  ["Sim Assistant One and Sim Assistant Two", "the assistant coaches by name"],
  ["coach@example.com", "the head coach's email"],
  ["attendance@example.com", "the attendance office's email"],
]) {
  test.assert(text.includes(value), `the letter gives ${label}`);
}
test.assert(!/\{\{|\[\[/.test(text), "every tag is filled in");
const year = 2026;
test.assertDeepEqual(
  text.split("\n").slice(0, 5),
  [
    `# Welcome to the ${year} Fixture US Season!`,
    "",
    "To: player.one@example.com, player.two@example.com, parent.one@example.com",
    "CC: Fixture Coach <coach@example.com>",
    `Subject: Welcome to the ${year} Fixture US Season!`,
  ],
  "it goes to the team email list, with the season's staff on CC, under the title as its subject",
);

test.section("a level with no welcome letter");

const level = loadRepoYAML("bvr/levels/us.yaml");
delete level.templates;
const noLetterSim = bvrSimulation({}, { files: { ...coachedSeason, "/Library/Data/bvr/levels/us.json": level } });
noLetterSim.run("Welcome Letter", "SIM-PLAN-FU-W6");
test.assertLines(
  noLetterSim.events,
  ["run: Welcome Letter", "workspace: BVR", "message(info): Fixture US has no welcome letter.", "script end: Welcome Letter"],
  "says the team has no welcome letter, and makes and opens nothing",
);

test.summary();
