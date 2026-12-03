export type ScriptAction = { file: string };
export type CallbackAction = { callbackApp: string };
export type RegisteredAction = ScriptAction | CallbackAction;
export type ActionRegistry = Record<string, RegisteredAction>;

export const actionRegistry: ActionRegistry = {
  "Record Attendance": { file: "bvr/record-attendance.js" },
  "Create Practice Plan": { file: "bvr/practice-plan-create.js" },
  "Load Practice Plan": { file: "bvr/practice-plan-load.js" },
  "Email Team": { file: "bvr/email-team.js" },
  "Create Weekly Schedule": { file: "bvr/create-weekly-schedule.js" },
  "Add Draft to Pipeline": { file: "cp/add-draft-to-pipeline.js" },
  "Shortcut: Attendance Taken": { callbackApp: "Shortcuts" },
};

export const isCallbackAction = (action: RegisteredAction): action is CallbackAction => "callbackApp" in action;
