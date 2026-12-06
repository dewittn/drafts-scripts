const tenSeconds = 10000;
const recentlyCreated = Date.now() - draft.createdAt.getTime() < tenSeconds;
const teamID = recentlyCreated ? draft.content : "";

require("modules/bvr/core/BVR.js");

const team = new Team(teamID);

const submitAttendance = team.takeAttendance();

const fmCloud = FileManager.createCloud();
const modified = fmCloud.getModificationDate("/Library/Scripts/modules/bvr/core/Attendance.js");
const hasEditorFix = Attendance.prototype.submitted.toString().includes("editor.setText");
const hasDryRun = Attendance.prototype.submit.toString().includes("dryRun");
const hasLoadDraftFix = Attendance.prototype.toString().includes("this.loadDraft()")
  || Object.getOwnPropertyNames(Attendance.prototype).includes("loadDraft");
const attendanceDraft = team.attendance.attendanceDraft;
team.bvr.ui.debug = true;
team.bvr.ui.displayDebugMessage(
  `Attendance.js modified: ${modified}\n` +
    `editor.setText fix present: ${hasEditorFix}\n` +
    `dryRun support present: ${hasDryRun}\n` +
    `loadDraft helper present: ${hasLoadDraftFix}\n` +
    `Open draft uuid: ${draft.uuid}\n` +
    `Attendance draft uuid: ${team.attendanceDraftID}\n` +
    `Open draft is attendance draft: ${draft.uuid == team.attendanceDraftID}\n` +
    `Attendance object holds global draft: ${attendanceDraft === draft}\n` +
    `Attendance form: ${team.attendance.formSettings?.name || "none (messages only)"}\n` +
    `Proceed to submit (dry run): ${submitAttendance}`,
);

if (submitAttendance) team.submitAttendance({ dryRun: true });
