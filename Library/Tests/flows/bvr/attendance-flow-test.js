require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Record Attendance in the simulator");

const sim = bvrSimulation({
  "Unexcused Absences": { button: "fill", fields: { unexcused: ["Jordan Lee"] } },
  "Attendance Form Submitted?": "yes",
  "Outstanding Todos": "ok",
});
sim.run("Record Attendance", "SIM-ATTENDANCE-FU");

const formURL = [
  "https://docs.google.com/forms/d/e/SIM-ATTENDANCE-FORM/viewform?usp=pp_url",
  "entry.59639440=Fixture%20Coach",
  "entry.151743401=Fixture%20Varsity",
  "",
  "entry.1275473467=Alex%20Smith",
  "entry.1652526151=Jordan%20Lee",
].join("&");

test.section("event order");

assertRecordedFlow(test, "bvr/attendance", sim);

test.assertLines(
  sim.events,
  [
    "run: Record Attendance",
    "workspace: BVR",
    "editor: load Attendance: FU 2026 Fall",
    "editor: pinning on",
    "message(info): Attendance draft loaded.",
    "prompt: Unexcused Absences",
    `url: ${formURL}`,
    "prompt: Attendance Form Submitted?",
    "queue: Shortcut: Attendance Taken",
    "editor: set text of Attendance: FU 2026 Fall",
    "draft: update Attendance: FU 2026 Fall",
    "editor: load Attendance: FU 2026 Fall",
    "live activity: stop Attendance: FU 2026 Fall",
    "editor: pinning off",
    "message(success): Attendance has been submitted!",
    "queue: Load Practice Plan",
    "script end: Record Attendance",
    "run: Shortcut: Attendance Taken",
    "leave Drafts: Shortcuts (Shortcut: Attendance Taken)",
    "return to Drafts",
    "run: Load Practice Plan",
    "message(info): Workspace is already loaded.",
    "editor: load FU Practice Plan W6",
    "editor: pinning on",
    "message(info): Attendance draft loaded.",
    "prompt: Outstanding Todos",
    "script end: Load Practice Plan",
  ],
  "the form is submitted, the script ends, the shortcut runs, then the practice plan loads with its todos",
);

const position = (event) => sim.events.indexOf(event);
const milestones = [
  "message(success): Attendance has been submitted!",
  "script end: Record Attendance",
  "return to Drafts",
  "run: Load Practice Plan",
  "prompt: Outstanding Todos",
];
test.assert(
  milestones.every((event, index) => position(event) > (index == 0 ? -1 : position(milestones[index - 1]))),
  "the todos pop-up comes after the shortcut has returned to Drafts",
);
const prompts = sim.events.filter((event) => event.startsWith("prompt: "));
test.assertEqual(prompts[prompts.length - 1], "prompt: Outstanding Todos", "and it is the last prompt");

test.section("what each step was given");

const detailOf = (type, text) => sim.entries.find((entry) => entry.type == type && entry.text == text)?.detail;

test.assertEqual(
  detailOf("prompt", "Outstanding Todos")?.message,
  "- Order pinnies\n\nEquipment\n- Pump the discs",
  "the pop-up lists the plan's open todos",
);
test.assertDeepEqual(
  detailOf("prompt", "Unexcused Absences")?.fields.map((field) => field.options),
  [["Alex Smith", "Jordan Lee"]],
  "the unexcused prompt offers only the absent players",
);
test.assertEqual(detailOf("queue", "Shortcut: Attendance Taken")?.target.content, "FU", "the shortcut gets the team abbreviation");
test.assertDeepEqual(
  detailOf("queue", "Load Practice Plan")?.target.tags,
  ["bvr/fixture/us"],
  "Load Practice Plan runs on a scratch draft tagged with the team's tag",
);

test.section("state after the run");

test.assert(sim.findDraft("SIM-ATTENDANCE-FU").content.includes("- [x] Submitted"), "the attendance draft is marked submitted");
test.assertDeepEqual(
  sim.editor,
  { uuid: "SIM-PLAN-FU-W6", title: "FU Practice Plan W6", pinningEnabled: true },
  "the practice plan is open and pinned",
);
test.assertEqual(sim.now.getTime() - bvrSimNow.getTime(), 2000, "the shortcut's trip out of Drafts moved the clock on");
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.section("a draft from the shortcut names the team");

const runOnTeamIDDraft = (ageSeconds) => {
  const shortcutRun = bvrSimulation();
  const uuid = shortcutRun.addDraft({ content: "fixture-us", createdAt: shortcutRun.now.getTime() - ageSeconds * 1000 });
  shortcutRun.run("Record Attendance", uuid);
  return shortcutRun.events;
};
const choseActiveTeam = "message(info): Using Fixture US.";

test.assert(!runOnTeamIDDraft(5).includes(choseActiveTeam), "a draft made 5 seconds ago is read as the team ID");
test.assertIncludes(runOnTeamIDDraft(11), choseActiveTeam, "an older one is not, so the team comes from the active teams");

test.section("attendance not marked as taken");

const notRecorded = bvrSimFixture("attendance.md").replace("- [x] Recorded", "- [ ] Recorded");
const notReadyRun = (answers) => {
  const run = bvrSimulation(answers, { drafts: [{ uuid: "SIM-ATTENDANCE-FU", content: notRecorded, tags: ["bvr/fixture/us"] }] });
  run.run("Record Attendance", "SIM-ATTENDANCE-FU");
  return run;
};
const stoppedAtReadyPrompt = [
  "run: Record Attendance",
  "workspace: BVR",
  "editor: load Attendance: FU 2026 Fall",
  "editor: pinning on",
  "message(info): Attendance draft loaded.",
  "prompt: Submit Attendenace?",
  "script end: Record Attendance",
];

for (const [label, answer] of [
  ["answering No", "no"],
  ["cancelling", { cancel: true }],
]) {
  const run = notReadyRun({ "Submit Attendenace?": answer });
  test.assertLines(run.events, stoppedAtReadyPrompt, `${label}: the run asks, then stops with the roster open and pinned`);
  test.assertEqual(run.findDraft("SIM-ATTENDANCE-FU").content, notRecorded, `${label}: the roster is left as it was`);
}

const submitAnyway = notReadyRun({
  "Submit Attendenace?": "yes",
  "Unexcused Absences": { button: "fill", fields: { unexcused: [] } },
  "Attendance Form Submitted?": "yes",
  "Outstanding Todos": "ok",
});
const promptsShown = submitAnyway.events.filter((event) => event.startsWith("prompt: "));
test.assertDeepEqual(
  promptsShown,
  ["prompt: Submit Attendenace?", "prompt: Unexcused Absences", "prompt: Attendance Form Submitted?", "prompt: Outstanding Todos"],
  "answering Yes asks first, then goes on to the form",
);
test.assertIncludes(submitAnyway.events, "message(success): Attendance has been submitted!", "and submits the attendance");
test.assertDeepEqual(
  submitAnyway.findDraft("SIM-ATTENDANCE-FU").content.split("\n").slice(3, 5),
  ["- [x] Recorded", "- [x] Submitted"],
  "the roster is marked both recorded and submitted",
);

test.summary();
