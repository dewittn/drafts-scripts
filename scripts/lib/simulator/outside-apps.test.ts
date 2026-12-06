import { afterAll, describe, expect, test } from "bun:test";
import { callbackSeconds, shortcutTimeoutSeconds } from "./clock";
import { notVerifiedMarker } from "./event-log";
import { scratchActions } from "./test-kit";

const { action, simulate, cleanUp } = scratchActions();
afterAll(cleanUp);

const sendMail = `
  const mail = Mail.create();
  mail.toRecipients = ["parent.one@example.com", "parent.two@example.com"];
  mail.ccRecipients = ["coach@example.com"];
  mail.subject = "Game report";
  mail.body = "We won.\\nSee you Monday.";
  const sent = mail.send();
  app.displayInfoMessage(sent + " " + mail.status + " " + mail.isSent);
`;

describe("Mail", () => {
  test("a send is recorded with its recipients, subject and body, and is sent unless a reply says otherwise", () => {
    const sim = simulate(action("Mail", sendMail));
    sim.run("Mail");
    expect(sim.transcript).toEqual([
      "run: Mail",
      "mail: to parent.one@example.com, parent.two@example.com (sent)",
      "    cc: coach@example.com",
      "    subject: Game report",
      "    body: We won.",
      "          See you Monday.",
      "message(info): true sent true",
      "script end: Mail",
    ]);
    expect(sim.unverified).toEqual([]);
  });

  test("a reply sets the outcome, so a cancelled mail window returns false", () => {
    const sim = simulate(action("Mail", sendMail), { replies: { mail: [{ to: "coach@example.com", status: "userCancelled" }] } });
    expect(sim.run("Mail")).toEqual([
      "run: Mail",
      "mail: to parent.one@example.com, parent.two@example.com (userCancelled)",
      "message(info): false userCancelled false",
      "script end: Mail",
    ]);
  });

  test("a reply answers once and only for its recipient", () => {
    const twice = `${sendMail}\n{ const other = Mail.create(); other.toRecipients = ["coach@example.com"]; app.displayInfoMessage(other.send()); }`;
    const sim = simulate(action("Twice", twice), { replies: { mail: [{ to: "nobody@example.com", status: "invalid" }, { status: "userCancelled" }] } });
    expect(sim.run("Twice").filter((event) => event.startsWith("mail:"))).toEqual([
      "mail: to parent.one@example.com, parent.two@example.com (userCancelled)",
      "mail: to coach@example.com (sent)",
    ]);
  });

  test("a status Drafts never gives fails before the run", () => {
    expect(() => simulate(action("Mail", sendMail), { replies: { mail: [{ status: "cancelled" }] } })).toThrow(
      'replies.mail has the status "cancelled", which Drafts never gives',
    );
  });
});

describe("Message", () => {
  const sendText = `
    const message = Message.create();
    message.toRecipients = ["555-0100", "555-0101"];
    message.body = "Fixture US won 15 - 11.";
    app.displayInfoMessage(message.send() + " " + message.status);
  `;

  test("a send is recorded with its recipients and body", () => {
    const sim = simulate(action("Text", sendText));
    sim.run("Text");
    expect(sim.transcript).toEqual([
      "run: Text",
      "text message: to 555-0100, 555-0101 (sent)",
      "    body: Fixture US won 15 - 11.",
      "message(info): true sent",
      "script end: Text",
    ]);
  });

  test("a reply can make it fail", () => {
    const sim = simulate(action("Text", sendText), { replies: { messages: [{ status: "messagesUnavailable" }] } });
    expect(sim.run("Text")).toContain("message(info): false messagesUnavailable");
  });

  test("an empty recipient list says so", () => {
    const sim = simulate(action("Text", `const message = Message.create(); message.body = "Hi"; message.send();`));
    expect(sim.run("Text")).toContain("text message: to nobody (sent)");
  });
});

describe("Shortcut", () => {
  const runShortcut = (input: string) => `
    const shortcut = Shortcut.create("Complete Game Day Tasks"${input});
    const ran = shortcut.run();
    app.displayInfoMessage(ran + " " + shortcut.status + " " + shortcut.result);
  `;
  const reply = { url: "shortcuts://x-callback-url/run-shortcut?name=Complete Game Day Tasks" };

  test("a run is recorded with its name and input, answered from callback replies, waited for, and verified", () => {
    const sim = simulate(action("Run", runShortcut(', "FU"')), { replies: { callbacks: [{ ...reply, response: { result: "done" } }] } });
    const start = sim.now.getTime();
    sim.run("Run");
    const shortcutEvent = "shortcut: Complete Game Day Tasks (success; the script waits for Shortcuts to return)";
    expect(sim.transcript).toEqual(["run: Run", shortcutEvent, "    input: FU", "message(info): true success done", "script end: Run"]);
    expect(sim.unverified).toEqual([]);
    expect(sim.now.getTime() - start).toBe(callbackSeconds * 1000);
  });

  test("with no text or an empty text the input is shown as missing and the reply matches on the name", () => {
    ["", ', ""'].forEach((input) => {
      const sim = simulate(action("Run", runShortcut(input)), { replies: { callbacks: [reply] } });
      sim.run("Run");
      expect(sim.transcript).toContain("    input: (no text)");
      expect(sim.transcript).toContain("message(info): true success undefined");
    });
  });

  test("a timeout reply holds the script for two minutes, then run() returns false with an empty response", () => {
    const sim = simulate(action("Run", runShortcut(', ""')), { replies: { callbacks: [{ ...reply, status: "timeout", response: { result: "late" } }] } });
    const start = sim.now.getTime();
    expect(sim.run("Run")).toEqual([
      "run: Run",
      "shortcut: Complete Game Day Tasks (timeout; the script waits for Shortcuts to return)",
      "message(info): false timeout undefined",
      "script end: Run",
    ]);
    expect(sim.unverified).toEqual([]);
    expect(sim.now.getTime() - start).toBe(shortcutTimeoutSeconds * 1000);
  });

  test("a cancel reply makes run() return false with the status Drafts gives, still unverified", () => {
    const sim = simulate(action("Run", runShortcut("")), { replies: { callbacks: [{ ...reply, status: "cancel" }] } });
    expect(sim.run("Run")).toContain("message(info): false cancelled undefined");
    expect(sim.unverified).toEqual([`shortcut: Complete Game Day Tasks (cancelled; the script waits for Shortcuts to return) ${notVerifiedMarker}`]);
  });

  test("without waiting the clock does not move", () => {
    const source = `const shortcut = Shortcut.create("Complete Game Day Tasks"); shortcut.waitForResponse = false; shortcut.run();`;
    const sim = simulate(action("Run", source), { replies: { callbacks: [reply] } });
    const start = sim.now.getTime();
    expect(sim.run("Run")).toContain(
      `shortcut: Complete Game Day Tasks (success; the script carries on at once) ${notVerifiedMarker}`,
    );
    expect(sim.now.getTime()).toBe(start);
  });

  test("a run with no reply fails and names the URL to answer", () => {
    const sim = simulate(action("Run", `try { ${runShortcut("")} } catch (error) {}`));
    expect(() => sim.run("Run")).toThrow(
      'No reply for the shortcut "Complete Game Day Tasks". Add one to the simulation\'s replies.callbacks matching shortcuts://x-callback-url/run-shortcut?name=Complete Game Day Tasks',
    );
  });
});
