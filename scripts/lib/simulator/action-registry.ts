export type ScriptAction = { file: string };
export type CallbackAction = { callbackApp: string };
export type RegisteredAction = ScriptAction | CallbackAction;
export type ActionRegistry = Record<string, RegisteredAction>;

export const actionRegistry: ActionRegistry = {
  "Record Attendance": { file: "bvr/record-attendance.js" },
  "Bus Home": { file: "bvr/bus-ride-home.js" },
  "Clear Attendance": { file: "bvr/clear-attendance.js" },
  "Update Roster": { file: "bvr/update-roster.js" },
  "Game Day Tasks": { file: "bvr/create-game-day-tasks.js" },
  "Edit Game Score": { file: "bvr/edit-game.js" },
  "Create Practice Plan": { file: "bvr/practice-plan-create.js" },
  "Load Practice Plan": { file: "bvr/practice-plan-load.js" },
  "Delete Practice Plan": { file: "bvr/practice-plan-delete.js" },
  "Email Team": { file: "bvr/email-team.js" },
  "Game Canceled": { file: "bvr/cancel-game.js" },
  "Record Game Score": { file: "bvr/record-score.js" },
  "Submit Game Report": { file: "bvr/submit-game-report.js" },
  "Submit Game Report Test": { file: "bvr/submit-game-report-test.js" },
  "Weekly Email": { file: "bvr/create-weekly-schedule.js" },
  "Welcome Letter": { file: "bvr/create-welcome-letter.js" },
  "Clean Up Coaching Document": { file: "bvr/clean-up-coaching-document.js" },
  "Start New Season": { file: "bvr/start-new-season.js" },
  "Start New Season Dry Run": { file: "bvr/start-new-season-dry-run.js" },
  "Add Draft to Pipeline": { file: "cp/add-draft-to-pipeline.js" },
  "Update Status of Current Draft": { file: "cp/update-status-of-draft.js" },
  "Add Sheet to Pipeline": { file: "cp/add-sheet-to-pipeline.js" },
  updateStatusWithUlyssesID: { file: "cp/update-status-with-ulysses-id-v2.js" },
  syncStatusWithUlyssesID: { file: "cp/sync-status-with-ulysses-id.js" },
  "Author Update": { file: "nr/author-update.js" },
  "Beyond The Book": { file: "cp/beyond-the-book.js" },
  "Send to Fastmail": { file: "nr/send-to-fastmail.js" },
  "Send to Gmail": { file: "nr/send-to-gmail.js" },
  "Morning Pages": { file: "nr/morning-pages.js" },
  "Send To-do’s to things": { file: "nr/send-todos-to-things.js" },
  DayOne: { callbackApp: "Day One" },
  "Shortcut: Attendance Taken": { callbackApp: "Shortcuts" },
};

export const isCallbackAction = (action: RegisteredAction): action is CallbackAction => "callbackApp" in action;
