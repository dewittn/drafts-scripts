// ***************
// * Fastmail Class
// ***************
class Fastmail {
  static hostname = "api.fastmail.com";
  static capabilities = ["urn:ietf:params:jmap:core", "urn:ietf:params:jmap:mail"];
  declare ["constructor"]: typeof Fastmail;

  #username: string;
  #token: string;
  #session: FastmailSession | undefined;

  constructor() {
    const credential = this.#authorize();
    this.#username = credential.getValue("username");
    this.#token = credential.getValue("token");
  }

  get isAuthorized(): boolean {
    return Boolean(this.#username && this.#token);
  }

  #authorize(): Credential {
    let credential = Credential.create("Fastmail", "Fastmail JMAP API token (Settings → Privacy & Security → API tokens)");
    credential.addTextField("username", "Fastmail email address");
    credential.addPasswordField("token", "API Token");
    credential.authorize();
    return credential;
  }

  createDraft({ to = [], cc = [], subject = "", text = "", html }: EmailFields): EmailDraftResult {
    if (!this.isAuthorized) return this.#error("Missing Fastmail credentials");

    const session = this.#getSession();
    if (session.success === false) return session;

    const mailbox = this.#draftsMailboxId(session);
    if (mailbox.success === false) return mailbox;

    const email = this.#buildEmail(mailbox.id, { to, cc, subject, text, html });
    const result = this.#call(session, [["Email/set", { accountId: session.accountId, create: { draft: email } }, "email"]]);
    if (result.success === false) return result;
    if (result.email == undefined) return this.#error("No reply to Email/set");

    const notCreated = result.email.notCreated?.draft;
    if (notCreated) return this.#error(`Draft not created: ${notCreated.description ?? notCreated.type}`);

    const created = result.email.created?.draft;
    if (created == undefined) return this.#error("Email/set did not return the draft");
    return { success: true, email: created };
  }

  #draftsMailboxId(session: FastmailSession): { id: string; success?: undefined } | EmailFailure {
    const lookup = this.#call(session, [
      ["Mailbox/query", { accountId: session.accountId, filter: { role: "drafts" } }, "mailbox"],
    ]);
    if (lookup.success === false) return lookup;

    const id = lookup.mailbox?.ids?.[0];
    if (id == undefined) return this.#error("Drafts mailbox not found");
    return { id };
  }

  #buildEmail(mailboxId: string, { to, cc, subject, text, html }: Required<Omit<EmailFields, "html">> & Pick<EmailFields, "html">): JmapEmail {
    const from = [{ email: this.#username }];

    const bodyValues: Record<string, { value: string }> = { text: { value: text } };
    const email: JmapEmail = {
      mailboxIds: { [mailboxId]: true },
      keywords: { $draft: true, $seen: true },
      from,
      to,
      subject,
      bodyValues,
      textBody: [{ partId: "text", type: "text/plain" }],
    };
    if (cc.length > 0) email.cc = cc;
    if (html != undefined) {
      bodyValues.html = { value: html };
      email.htmlBody = [{ partId: "html", type: "text/html" }];
    }
    return email;
  }

  #getSession(): FastmailSession | EmailFailure {
    if (this.#session) return this.#session;

    const response = HTTP.create().request({
      url: `https://${this.constructor.hostname}/jmap/session`,
      method: "GET",
      headers: { Authorization: `Bearer ${this.#token}` },
    });
    if (!response.success) return this.#requestError(response, "Session Request Failed");

    const session: JmapSessionReply = JSON.parse(response.responseText);
    this.#session = {
      apiUrl: session.apiUrl,
      accountId: session.primaryAccounts["urn:ietf:params:jmap:mail"],
    };
    return this.#session;
  }

  #call(session: FastmailSession, methodCalls: JmapCall[]): JmapResults | EmailFailure {
    const response = HTTP.create().request({
      url: session.apiUrl,
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.#token}`,
        "Content-Type": "application/json",
      },
      encoding: "json",
      data: { using: this.constructor.capabilities, methodCalls },
    });
    if (!response.success) return this.#requestError(response, "API Request Failed");

    const results: JmapResults = {};
    for (const [name, args, callId] of (JSON.parse(response.responseText) as JmapReply).methodResponses) {
      if (name == "error") return this.#error(`JMAP ${args.type}: ${args.description ?? callId}`);
      results[callId] = args;
    }
    return results;
  }

  #requestError(response: HTTPResponse, message: string): EmailFailure {
    console.log(`${message}\n${response.responseText}`);
    return this.#error(`${response.statusCode} - ${message}`);
  }

  #error(message: string): EmailFailure {
    const errorMessage = `Fastmail Error: ${message}`;
    console.log(errorMessage);
    return { success: false, error: errorMessage };
  }
}
