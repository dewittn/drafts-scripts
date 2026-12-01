// TEMPORARY test action: makes this week's practice plan draft from the
// team's template without saving it to the season record or linking it in
// the coaching draft, so template changes can be tried mid-week. Trash the
// draft when done.
require("modules/bvr/core/BVR.js");

const team = new Team();
team.createPracticePlan({ dryRun: true });
