require("modules/bvr/messages/text_message.js");
require("modules/bvr/messages/email_message.js");

function messageFactory(msgConfig: MessageConfig, origin: string): BuiltMessage {
  const type = `${msgConfig.type}`.toLowerCase();
  if (type == "text") return { message: new TextMessage(msgConfig) };
  if (type != "email") return { problem: messageSetupError(origin, `has the unknown type "${msgConfig.type}"`) };

  const subjectLine = msgConfig.subjectLine;
  if (!subjectLine) return { problem: messageSetupError(origin, "is an email with no subjectLine") };
  return { message: new EmailMessage({ ...msgConfig, type: "email", subjectLine }) };
}

function messageSetupError(origin: string, problem: string): string {
  return `${origin} ${problem}. Fix it in teams.yaml or the team's level file.`;
}
