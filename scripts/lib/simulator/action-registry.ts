export type LaterStep = "trash";
export type ScriptAction = { file: string; laterSteps?: LaterStep[] };
export type CallbackAction = { callbackApp: string };
export type RegisteredAction = ScriptAction | CallbackAction;
export type ActionRegistry = Record<string, RegisteredAction>;

export const actionRegistry: ActionRegistry = {
  "Record Attendance": { file: "bvr/record-attendance.js" },
  "Create Practice Plan": { file: "bvr/practice-plan-create.js" },
  "Load Practice Plan": { file: "bvr/practice-plan-load.js" },
  "Email Team": { file: "bvr/email-team.js" },
  "Game Canceled": { file: "bvr/cancel-game.js" },
  "Record Game Score": { file: "bvr/record-score.js" },
  "Weekly Email": { file: "bvr/create-weekly-schedule.js" },
  "Add Draft to Pipeline": { file: "cp/add-draft-to-pipeline.js" },
  "Update Status of Current Draft": { file: "cp/update-status-of-draft.js" },
  "Send to Fastmail": { file: "nr/send-to-fastmail.js", laterSteps: ["trash"] },
  "Send to Gmail": { file: "nr/send-to-gmail.js", laterSteps: ["trash"] },
  "Morning Pages": { file: "nr/morning-pages.js" },
  "Send To-do’s to things": { file: "nr/send-todos-to-things.js" },
  DayOne: { callbackApp: "Day One" },
  "Shortcut: Attendance Taken": { callbackApp: "Shortcuts" },
};

export const isCallbackAction = (action: RegisteredAction): action is CallbackAction => "callbackApp" in action;
