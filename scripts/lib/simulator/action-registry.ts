export type ScriptAction = { file: string };
export type CallbackAction = { callbackApp: string };
export type RegisteredAction = ScriptAction | CallbackAction;
export type ActionRegistry = Record<string, RegisteredAction>;

export const actionRegistry: ActionRegistry = {
  "Record Attendance": { file: "bvr/record-attendance.js" },
  "Load Practice Plan": { file: "bvr/practice-plan-load.js" },
  "Shortcut: Attendance Taken": { callbackApp: "Shortcuts" },
};

export const isCallbackAction = (action: RegisteredAction): action is CallbackAction => "callbackApp" in action;
