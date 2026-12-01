class EmailDraft {
  static fieldPattern = /^\s*(subject|email|to|cc)\s*:\s*(.*?)\s*$/i;
  static addressPattern = /^\s*(?:"?([^"<]*?)"?\s*<\s*)?([^\s<>@,;]+@[^\s<>,;]+?)\s*>?\s*$/;
  static validEmailPattern = /^[^\s@<>()\[\],;:"]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;
  static markdownLinkPattern = /\[[^\]]*\]\(\s*(?:mailto:)?([^)\s]*)\s*\)/gi;
  static addressSeparatorPattern = /[\s,;:<>()\[\]"]+/;

  #subject;
  #to;
  #recipients;
  #ccRecipients;
  #body;
  #invalidAddresses;

  constructor(content = "") {
    const lines = content.split("\n");
    let index = 0;

    while (index < lines.length && lines[index].trim() == "") index++;
    if (/^\s*#/.test(lines[index] ?? "")) index++;

    const fields = {};
    for (; index < lines.length; index++) {
      if (lines[index].trim() == "") continue;

      const match = EmailDraft.fieldPattern.exec(lines[index]);
      if (match == null) break;

      const key = match[1].toLowerCase();
      fields[key] ??= match[2];
    }

    this.#subject = fields.subject ?? "";
    this.#to = fields.to ?? "";
    this.#recipients = EmailDraft.parseRecipients(fields.to, fields.email);
    this.#ccRecipients = EmailDraft.parseRecipients(fields.cc);
    this.#invalidAddresses = EmailDraft.findInvalidAddresses(fields.to, fields.email, fields.cc);
    this.#body = lines.slice(index).join("\n").trim();
  }

  static parseAddress(text = "") {
    const cleaned = text.replace(this.markdownLinkPattern, "$1").replace(/mailto:/gi, "");
    const match = this.addressPattern.exec(cleaned);
    if (match == null || !this.validEmailPattern.test(match[2])) return undefined;
    return { name: match[1]?.trim() || null, email: match[2] };
  }

  static extractAddresses(text = "") {
    const cleaned = text.replace(this.markdownLinkPattern, " $1 ").replace(/mailto:/gi, " ");
    const candidates = cleaned
      .split(this.addressSeparatorPattern)
      .map((part) => part.replace(/^['`]+|['`.]+$/g, "").toLowerCase())
      .filter((part) => part.includes("@"));
    const unique = [...new Set(candidates)];
    return {
      addresses: unique.filter((part) => this.validEmailPattern.test(part)),
      invalid: unique.filter((part) => !this.validEmailPattern.test(part)),
    };
  }

  static findInvalidAddresses(to = "", email = "", cc = "") {
    return [to, email, cc]
      .flatMap((text) => text.split(/[,;]/))
      .map((part) => part.trim())
      .filter((part) => part.includes("@") && this.parseAddress(part) == undefined);
  }

  static parseRecipients(to = "", email = "") {
    const parseList = (text) =>
      text
        .split(/[,;]/)
        .map((part) => this.parseAddress(part))
        .filter(Boolean);

    const recipients = parseList(email);
    if (recipients.length == 0) return parseList(to);

    if (recipients.length == 1 && recipients[0].name == null && to != "" && !to.includes("@")) {
      recipients[0].name = to;
    }
    return recipients;
  }

  get subject() {
    return this.#subject;
  }

  set subject(subject) {
    this.#subject = subject;
  }

  get to() {
    return this.#to;
  }

  get ccRecipients() {
    return this.#ccRecipients;
  }

  get invalidAddresses() {
    return this.#invalidAddresses;
  }

  get recipients() {
    return this.#recipients;
  }

  set recipients(recipients) {
    this.#recipients = recipients;
  }

  addSignature(signature = "") {
    if (signature.trim() == "") return;
    this.#body = `${this.#body}\n\n${signature.trim()}`;
  }

  get body() {
    return this.#body;
  }

  get text() {
    return this.#body.replace(/\\([!-\/:-@\[-`{-~])/g, "$1");
  }

  get html() {
    const markdown = GitHubMarkdown.create();
    markdown.hardBreaks = true;
    return markdown.render(this.#body);
  }
}
