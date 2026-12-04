// ***************
// * Gmail Class
// ***************
class Gmail {
  #url;
  #secret;

  static formatRecipient({ name, email }) {
    if (!name) return email;
    const quoted = name.replace(/(["\\])/g, "\\$1");
    return `"${quoted}" <${email}>`;
  }

  constructor() {
    this.#authorize();
  }

  get isAuthorized() {
    return Boolean(this.#url && this.#secret);
  }

  #authorize() {
    const credential = Credential.create("Gmail Drafts", "The Apps Script web app that creates Gmail drafts");
    credential.addTextField("url", "Web app URL");
    credential.addPasswordField("secret", "Secret key");
    credential.authorize();
    this.#url = credential.getValue("url");
    this.#secret = credential.getValue("secret");
  }

  /**
   * @param {{ to?: { name: string | null, email: string }[], cc?: { name: string | null, email: string }[], subject?: string, text?: string, html?: string }} fields
   * @returns {any}
   */
  createDraft({ to = [], cc = [], subject = "", text = "", html }) {
    if (!this.isAuthorized) return this.#error("Missing Gmail credentials");

    const response = HTTP.create().request({
      url: this.#url,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      encoding: "json",
      data: {
        secret: this.#secret,
        to: Gmail.#formatList(to),
        cc: Gmail.#formatList(cc),
        subject,
        text,
        html,
      },
    });
    if (!response.success) return this.#requestError(response);

    const result = this.#parseResult(response);
    if (result == undefined) return this.#requestError(response);
    if (result.error) return this.#error(result.error);
    if (cc.length > 0 && result.cc == undefined) {
      return this.#error("The draft was made without CC. Redeploy Code.gs so the web app sets CC");
    }
    return { success: true, id: result.id };
  }

  static #formatList(recipients) {
    return recipients.map((recipient) => Gmail.formatRecipient(recipient)).join(", ");
  }

  #parseResult(response) {
    try {
      return JSON.parse(response.responseText);
    } catch {
      return undefined;
    }
  }

  #requestError(response) {
    console.log(`Gmail Request Failed\n${response.responseText}`);
    return this.#error(`${response.statusCode} - The web app did not create a draft`);
  }

  #error(message) {
    const errorMessage = `Gmail Error: ${message}`;
    console.log(errorMessage);
    return { success: false, error: errorMessage };
  }
}
