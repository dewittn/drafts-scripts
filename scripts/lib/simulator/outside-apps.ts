import { callbackSeconds, type Clock, shortcutTimeoutSeconds } from "./clock";
import { type EventLog, type Failures, strict } from "./event-log";
import type { CallbackReply, ReplyBook } from "./services";

export const mailStatuses = ["sent", "savedAsDraft", "mailUnavailable", "userCancelled", "invalid", "serviceError", "unknownError"];
export const messageStatuses = ["sent", "messagesUnavailable", "userCancelled", "unknownError"];

export type SendReply = { to?: string; status: string; repeat?: boolean };

export class SendBook {
  #replies: SendReply[];
  #used = new Set<SendReply>();

  constructor(kind: string, statuses: string[], replies: SendReply[] = []) {
    const unknown = replies.find((reply) => !statuses.includes(reply.status));
    if (unknown != undefined) {
      throw new Error(`replies.${kind} has the status "${unknown.status}", which Drafts never gives. Use one of: ${statuses.join(", ")}.`);
    }
    this.#replies = replies;
  }

  statusFor(recipients: string[]): string {
    const reply = this.#replies.find((candidate) => !this.#used.has(candidate) && (candidate.to == undefined || recipients.includes(candidate.to)));
    if (reply == undefined) return "sent";
    if (!reply.repeat) this.#used.add(reply);
    return reply.status;
  }
}

export type OutsideAppState = {
  log: EventLog;
  failures: Failures;
  clock: Clock;
  callbacks: ReplyBook<CallbackReply>;
  mail: SendBook;
  messages: SendBook;
};

const recipientList = (recipients: string[]) => (recipients.length == 0 ? "nobody" : recipients.join(", "));

function makeMail({ log, failures, mail }: OutsideAppState) {
  const create = () => {
    const message = {
      toRecipients: [] as string[],
      ccRecipients: [] as string[],
      bccRecipients: [] as string[],
      replyToRecipients: [] as string[],
      subject: "",
      body: "",
      isBodyHTML: false,
      sendInBackground: false,
      isSent: false,
      status: "created",
      send() {
        const { toRecipients, ccRecipients, bccRecipients, subject, body, sendInBackground } = message;
        message.status = mail.statusFor([...toRecipients, ...ccRecipients, ...bccRecipients]);
        message.isSent = message.status == "sent";
        const how = sendInBackground ? ", in the background" : "";
        log.add("mail", `to ${recipientList(toRecipients)} (${message.status}${how})`, { cc: ccRecipients, bcc: bccRecipients, subject, body });
        return message.isSent;
      },
    };
    return strict("mail", message, failures);
  };
  return strict("Mail", { create }, failures);
}

function makeMessage({ log, failures, messages }: OutsideAppState) {
  const create = () => {
    const message = {
      toRecipients: [] as string[],
      subject: "",
      body: "",
      isSent: false,
      status: "created",
      send() {
        const { toRecipients, subject, body } = message;
        message.status = messages.statusFor(toRecipients);
        message.isSent = message.status == "sent";
        log.add("text message", `to ${recipientList(toRecipients)} (${message.status})`, { subject, body });
        return message.isSent;
      },
    };
    return strict("message", message, failures);
  };
  return strict("Message", { create }, failures);
}

export const shortcutURL = "shortcuts://x-callback-url/run-shortcut";

const shortcutStatuses: Record<string, string> = { success: "success", cancel: "cancelled", error: "error", timeout: "timeout" };
const verifiedShortcutStatuses = ["success", "timeout"];

const shortcutWaitSeconds = (status: string) => (status == "timeout" ? shortcutTimeoutSeconds : callbackSeconds);

function makeShortcut({ log, failures, clock, callbacks }: OutsideAppState) {
  const create = (name: string, text?: string) => {
    const shortcut = {
      name,
      text,
      waitForResponse: true,
      status: "created",
      response: {} as Record<string, unknown>,
      get result() {
        return shortcut.response.result;
      },
      run() {
        const input = shortcut.text ? `&input=text&text=${shortcut.text}` : "";
        const target = `${shortcutURL}?name=${shortcut.name}${input}`;
        const reply = callbacks.take(target);
        const outcome = reply == undefined ? "no reply" : shortcutStatuses[reply.status ?? "success"];
        const waits = shortcut.waitForResponse ? "the script waits for Shortcuts to return" : "the script carries on at once";
        const isVerified = shortcut.waitForResponse && verifiedShortcutStatuses.includes(outcome);
        const record = isVerified ? log.add.bind(log) : log.addUnverified.bind(log);
        record("shortcut", `${shortcut.name} (${outcome}; ${waits})`, { input: shortcut.text || "(no text)" });
        if (reply == undefined) {
          throw failures.record(`No reply for the shortcut "${shortcut.name}". Add one to the simulation's replies.callbacks matching ${target}: the replies option in a flow test, or the --replies file of bun run drafts.`);
        }
        if (shortcut.waitForResponse) clock.advance(shortcutWaitSeconds(outcome));
        shortcut.status = outcome;
        shortcut.response = outcome == "timeout" ? {} : (reply.response ?? {});
        return shortcut.status == "success";
      },
    };
    return strict("shortcut", shortcut, failures);
  };
  return strict("Shortcut", { create }, failures);
}

export function outsideAppGlobals(state: OutsideAppState) {
  return { Mail: makeMail(state), Message: makeMessage(state), Shortcut: makeShortcut(state) };
}
