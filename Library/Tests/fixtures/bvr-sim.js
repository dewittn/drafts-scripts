const bvrSimFixtureDir = "Library/Tests/fixtures/bvr/sim";
const bvrSimNow = new Date(2026, 9, 14, 15, 0);

function bvrSimFixture(name) {
  return FileManager.createCloud().readString(`${bvrSimFixtureDir}/${name}`);
}

function bvrSimFiles() {
  const json = (name) => JSON.parse(bvrSimFixture(name));
  return {
    "/Library/Data/bvr/settings.json": json("settings.json"),
    "/Library/Data/bvr/teams.json": json("teams.json"),
    "/Library/Data/bvr/staff.json": json("staff.json"),
    "/Library/Data/bvr/teams/fixture-us.json": json("fixture-us.json"),
    "/Library/Data/bvr/formLinks.json": json("form-links.json"),
    "/Library/Data/bvr/ui.json": loadRepoYAML("bvr/ui.yaml"),
    "/Library/Data/bvr/forms.json": loadRepoYAML("bvr/forms.yaml"),
    "/Library/Data/bvr/levels/us.json": loadRepoYAML("bvr/levels/us.yaml"),
  };
}

function bvrSimDrafts() {
  return [
    { uuid: "SIM-ATTENDANCE-FU", content: bvrSimFixture("attendance.md"), tags: ["bvr/fixture/us"] },
    { uuid: "SIM-PLAN-FU-W6", content: bvrSimFixture("practice-plan.md"), tags: ["bvr/fixture/us"] },
  ];
}

/**
 * @param {Record<string, any>} [answers]
 * @returns {DraftsSimulator}
 */
function bvrSimulation(answers = {}) {
  return new DraftsSimulator({ now: bvrSimNow, files: bvrSimFiles(), drafts: bvrSimDrafts(), workspaces: ["BVR"], answers });
}
