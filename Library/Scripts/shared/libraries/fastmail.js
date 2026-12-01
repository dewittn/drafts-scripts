// ***************
// * Fastmail Class
// ***************
class Fastmail {
  static hostname = "api.fastmail.com";
  static capabilities = ["urn:ietf:params:jmap:core", "urn:ietf:params:jmap:mail"];

  #username;
  #token;
  #session;

  constructor() {
    this.#authorize();
  }

  get isAuthorized() {
    return Boolean(this.#username && this.#token);
  }

  #authorize() {
    let credential = Credential.create("Fastmail", "Fastmail JMAP API token (Settings → Privacy & Security → API tokens)");
    credential.addTextField("username", "Fastmail email address");
    credential.addPasswordField("token", "API Token");
    credential.authorize();
    this.#username = credential.getValue("username");
    this.#token = credential.getValue("token");
  }

  /**
   * @param {{ to?: { name: string | null, email: string }[], cc?: { name: string | null, email: string }[], subject?: string, text?: string, html?: string }} fields
   * @returns {any}
   */
  createDraft({ to = [], cc = [], subject = "", text = "", html }) {
    if (!this.isAuthorized) return this.#error("Missing Fastmail credentials");

    const session = this.#getSession();
    if (session.error) return session;

    const mailbox = this.#draftsMailboxId(session);
    if (mailbox.error) return mailbox;

    const email = this.#buildEmail(mailbox.id, { to, cc, subject, text, html });
    const result = this.#call([["Email/set", { accountId: session.accountId, create: { draft: email } }, "email"]]);
    if (result.error) return result;

    const notCreated = result.email.notCreated?.draft;
    if (notCreated) return this.#error(`Draft not created: ${notCreated.description ?? notCreated.type}`);

    return { success: true, email: result.email.created.draft };
  }

  #draftsMailboxId(session) {
    const lookup = this.#call([
      ["Mailbox/query", { accountId: session.accountId, filter: { role: "drafts" } }, "mailbox"],
    ]);
    if (lookup.error) return lookup;

    const id = lookup.mailbox.ids?.[0];
    if (id == undefined) return this.#error("Drafts mailbox not found");
    return { id };
  }

  #buildEmail(mailboxId, { to, cc, subject, text, html }) {
    const from = [{ email: this.#username }];

    const bodyValues = { text: { value: text } };
    const email = {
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

  #getSession() {
    if (this.#session) return this.#session;

    const response = HTTP.create().request({
      url: `https://${this.constructor.hostname}/jmap/session`,
      method: "GET",
      headers: { Authorization: `Bearer ${this.#token}` },
    });
    if (!response.success) return this.#requestError(response, "Session Request Failed");

    const session = JSON.parse(response.responseText);
    this.#session = {
      apiUrl: session.apiUrl,
      accountId: session.primaryAccounts["urn:ietf:params:jmap:mail"],
    };
    return this.#session;
  }

  #call(methodCalls) {
    const response = HTTP.create().request({
      url: this.#session.apiUrl,
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.#token}`,
        "Content-Type": "application/json",
      },
      encoding: "json",
      data: { using: this.constructor.capabilities, methodCalls },
    });
    if (!response.success) return this.#requestError(response, "API Request Failed");

    const results = {};
    for (const [name, args, callId] of JSON.parse(response.responseText).methodResponses) {
      if (name == "error") return this.#error(`JMAP ${args.type}: ${args.description ?? callId}`);
      results[callId] = args;
    }
    return results;
  }

  #requestError(response, message) {
    console.log(`${message}\n${response.responseText}`);
    return this.#error(`${response.statusCode} - ${message}`);
  }

  #error(message) {
    const errorMessage = `Fastmail Error: ${message}`;
    console.log(errorMessage);
    return { success: false, error: errorMessage };
  }
}
