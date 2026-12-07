require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/bvr-sim.js");

const test = new TestAssertions("Record Attendance in the simulator");

const answers = {
  "Unexcused Absences": { button: "fill", fields: { unexcused: ["Jordan Lee"] } },
  "Attendance Form Submitted?": "yes",
  "Outstanding Todos": "ok",
};
const sim = bvrSimulation(answers);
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
  "prompt: Submit Attendance?",
  "script end: Record Attendance",
];

for (const [label, answer] of [
  ["answering No", "no"],
  ["cancelling", { cancel: true }],
]) {
  const run = notReadyRun({ "Submit Attendance?": answer });
  test.assertLines(run.events, stoppedAtReadyPrompt, `${label}: the run asks, then stops with the roster open and pinned`);
  test.assertEqual(run.findDraft("SIM-ATTENDANCE-FU").content, notRecorded, `${label}: the roster is left as it was`);
}

const submitAnyway = notReadyRun({
  "Submit Attendance?": "yes",
  "Unexcused Absences": { button: "fill", fields: { unexcused: [] } },
  "Attendance Form Submitted?": "yes",
  "Outstanding Todos": "ok",
});
const promptsShown = submitAnyway.events.filter((event) => event.startsWith("prompt: "));
test.assertDeepEqual(
  promptsShown,
  ["prompt: Submit Attendance?", "prompt: Unexcused Absences", "prompt: Attendance Form Submitted?", "prompt: Outstanding Todos"],
  "answering Yes asks first, then goes on to the form",
);
test.assertIncludes(submitAnyway.events, "message(success): Attendance has been submitted!", "and submits the attendance");
test.assertDeepEqual(
  submitAnyway.findDraft("SIM-ATTENDANCE-FU").content.split("\n").slice(3, 5),
  ["- [x] Recorded", "- [x] Submitted"],
  "the roster is marked both recorded and submitted",
);

test.section("a roster draft in the trash");

const trashedRoster = [{ uuid: "SIM-ATTENDANCE-FU", content: bvrSimFixture("attendance.md"), tags: ["bvr/fixture/us"], isTrashed: true }];
const folderOf = (run) => {
  const roster = run.findDraft("SIM-ATTENDANCE-FU");
  return { isTrashed: roster.isTrashed, isArchived: roster.isArchived };
};

const fromTrashedRoster = bvrSimulation(answers, { drafts: trashedRoster });
fromTrashedRoster.run("Record Attendance", "SIM-ATTENDANCE-FU");
test.assertDeepEqual(folderOf(fromTrashedRoster), { isTrashed: false, isArchived: true }, "run from the roster: it is moved to the archive");
test.assertLines(
  fromTrashedRoster.events,
  [...sim.events.slice(0, 2), "draft: update Attendance: FU 2026 Fall", ...sim.events.slice(2)],
  "run from the roster: then attendance runs as in the main path, with no prompt or message",
);
test.assert(fromTrashedRoster.findDraft("SIM-ATTENDANCE-FU").content.includes("- [x] Submitted"), "run from the roster: and is submitted");

const fromPlanWithTrashedRoster = bvrSimulation(answers, { drafts: trashedRoster });
fromPlanWithTrashedRoster.run("Record Attendance", "SIM-PLAN-FU-W6");
test.assertDeepEqual(folderOf(fromPlanWithTrashedRoster), { isTrashed: false, isArchived: true }, "run from another draft: it is moved to the archive");
test.assertDeepEqual(
  fromPlanWithTrashedRoster.editor,
  { uuid: "SIM-ATTENDANCE-FU", title: "Attendance: FU 2026 Fall", pinningEnabled: true },
  "run from another draft: and opened and pinned, as in the main path",
);
fromPlanWithTrashedRoster.run("Record Attendance", "SIM-ATTENDANCE-FU");
test.assert(
  fromPlanWithTrashedRoster.findDraft("SIM-ATTENDANCE-FU").content.includes("- [x] Submitted"),
  "run from another draft: the next run from the roster submits attendance",
);
test.assertDeepEqual(folderOf(fromPlanWithTrashedRoster), { isTrashed: false, isArchived: true }, "run from another draft: and the roster stays in the archive");
test.assertDeepEqual(fromPlanWithTrashedRoster.unverified, [], "the run relies only on Drafts behavior verified in the app");

test.section("a missing roster draft");

for (const [label, rosterID, error] of [
  ["no roster draft", null, "message(error): Fixture US has no roster draft. Run Start New Season first."],
  ["a roster draft not on this device", "SIM-NO-SUCH-DRAFT", "message(error): Fixture US's roster draft is not on this device. Wait for Drafts to sync, or start a new roster draft in Edit Season."],
]) {
  const run = bvrSimulation({}, { files: bvrSimTeamFileWith({ attendanceDraftID: rosterID }) });
  run.run("Record Attendance", "SIM-ATTENDANCE-FU");
  test.assertIncludes(run.events, error, `${label}: stops with an error that says what to do`);
  test.assertDeepEqual(
    run.events.filter((event) => /^(editor|draft|queue|prompt):/.test(event)),
    ["draft: update Error in Record Attendance", "queue: Open Error Draft", "editor: load Error in Record Attendance", "editor: activate"],
    `${label}: before loading, pinning, asking or queueing anything, only the error draft is made, then opened after the run`,
  );
  test.assertEqual(run.findDraft("SIM-ATTENDANCE-FU").content, bvrSimFixture("attendance.md"), `${label}: and the old roster is left alone`);
  test.assertEqual(run.editor.title, "Error in Record Attendance", `${label}: the error draft is what is open`);
}

test.section("the error draft");

const errorWording = loadRepoYAML("error-draft.yaml");
const errorDraftsOf = (run) => run.drafts.filter((stored) => stored.tags.includes(errorWording.tag));
const noRosterRun = bvrSimulation({}, { files: bvrSimTeamFileWith({ attendanceDraftID: null }) });
noRosterRun.run("Record Attendance", "SIM-ATTENDANCE-FU");
test.assertLines(
  errorDraftsOf(noRosterRun).map((stored) => stored.content).join("\n").split("\n"),
  [
    `# ${errorWording.heading} Record Attendance`,
    "",
    "Fixture US has no roster draft. Run Start New Season first.",
    "",
    `- ${errorWording.labels.when}: 2026-10-14 15:00`,
    `- ${errorWording.labels.ranOn}: [Attendance: FU 2026 Fall](drafts://open?uuid=SIM-ATTENDANCE-FU)`,
    '- team: "fixture-us"',
    "- rosterDraftID: undefined",
  ],
  "it names the action and holds the error, the time, a link back to the roster and the details",
);
test.assertDeepEqual(
  noRosterRun.events.slice(noRosterRun.events.indexOf("script end: Record Attendance")),
  ["script end: Record Attendance", "run: Open Error Draft", "editor: load Error in Record Attendance", "editor: activate", "script end: Open Error Draft"],
  "it opens only after Record Attendance has ended, through Open Error Draft",
);
test.assertDeepEqual(noRosterRun.unverified, [], "making and opening it relies only on Drafts behavior verified in the app");

const noOpener = bvrSimulation({}, { files: bvrSimTeamFileWith({ attendanceDraftID: null }), actions: { "Open Error Draft": null } });
noOpener.run("Record Attendance", "SIM-ATTENDANCE-FU");
test.assertArrayLength(errorDraftsOf(noOpener), 1, "with no Open Error Draft action in Drafts, the error draft is still made");
test.assertDeepEqual(
  noOpener.events.filter((event) => /^(queue|message\(\w+\)|editor):/.test(event)),
  ["message(error): Fixture US has no roster draft. Run Start New Season first."],
  "and nothing is queued or opened, with no second error about the missing action",
);

test.section("Attendance Taken and Load Practice Plan missing from Drafts");

const noActions = bvrSimulation(answers, { actions: { "Shortcut: Attendance Taken": null, "Load Practice Plan": null } });
noActions.run("Record Attendance", "SIM-ATTENDANCE-FU");
test.assert(noActions.findDraft("SIM-ATTENDANCE-FU").content.includes("- [x] Submitted"), "the roster is still marked submitted");
test.assertEqual(noActions.findDraft("SIM-ATTENDANCE-FU").content.includes("# Error"), false, "and the roster's text is not written into the error draft, or the error into the roster");
const [bothErrors] = errorDraftsOf(noActions);
test.assertArrayLength(errorDraftsOf(noActions), 1, "both errors go into one error draft");
test.assert(
  bothErrors.content.includes('"Shortcut: Attendance Taken", so the Attendance Taken shortcut did not run.') &&
    bothErrors.content.includes('"Load Practice Plan", so the practice plan did not load.'),
  "which holds both errors",
);
test.assertDeepEqual(
  noActions.events.filter((event) => event.startsWith("queue:")),
  ["queue: Open Error Draft"],
  "whose opener is queued once",
);
test.assertEqual(noActions.editor.title, "Error in Record Attendance", "and is what is open when the run ends");
test.assertDeepEqual(noActions.unverified, [], "the run relies only on Drafts behavior verified in the app");

const noShortcut = bvrSimulation(answers, { actions: { "Shortcut: Attendance Taken": null } });
noShortcut.run("Record Attendance", "SIM-ATTENDANCE-FU");
test.assertDeepEqual(
  noShortcut.events.filter((event) => event.startsWith("run:")),
  ["run: Record Attendance", "run: Open Error Draft", "run: Load Practice Plan"],
  "with only the shortcut missing, Load Practice Plan, queued after the error, runs after the opener",
);
test.assertEqual(noShortcut.editor.title, "FU Practice Plan W6", "so the practice plan, not the error draft, is open at the end");

test.summary();
