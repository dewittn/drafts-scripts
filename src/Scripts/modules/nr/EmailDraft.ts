class EmailDraft {
  static fieldPattern = /^\s*(subject|email|to|cc)\s*:\s*(.*?)\s*$/i;
  static addressPattern = /^\s*(?:"?([^"<]*?)"?\s*<\s*)?([^\s<>@,;]+@[^\s<>,;]+?)\s*>?\s*$/;
  static validEmailPattern = /^[^\s@<>()\[\],;:"]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;
  static markdownLinkPattern = /\[[^\]]*\]\(\s*(?:mailto:)?([^)\s]*)\s*\)/gi;
  static addressSeparatorPattern = /[\s,;:<>()\[\]"]+/;

  #subject: string;
  #to: string;
  #recipients: EmailRecipient[];
  #ccRecipients: EmailRecipient[];
  #body: string;
  #invalidAddresses: string[];

  constructor(content: string = "") {
    const lines = content.split("\n");
    let index = 0;

    while (index < lines.length && lines[index].trim() == "") index++;
    if (/^\s*#/.test(lines[index] ?? "")) index++;

    const fields: Record<string, string> = {};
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

  static parseAddress(text: string = ""): EmailRecipient | undefined {
    const cleaned = text.replace(this.markdownLinkPattern, "$1").replace(/mailto:/gi, "");
    const match = this.addressPattern.exec(cleaned);
    if (match == null || !this.validEmailPattern.test(match[2])) return undefined;
    return { name: match[1]?.trim() || null, email: match[2] };
  }

  static extractAddresses(text: string = ""): { addresses: string[]; invalid: string[] } {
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

  static findInvalidAddresses(to: string = "", email: string = "", cc: string = ""): string[] {
    return [to, email, cc]
      .flatMap((text) => text.split(/[,;]/))
      .map((part) => part.trim())
      .filter((part) => part.includes("@") && this.parseAddress(part) == undefined);
  }

  static parseRecipients(to: string = "", email: string = ""): EmailRecipient[] {
    const parseList = (text: string): EmailRecipient[] =>
      text
        .split(/[,;]/)
        .map((part) => this.parseAddress(part))
        .filter((recipient): recipient is EmailRecipient => recipient != undefined);

    const recipients = parseList(email);
    if (recipients.length == 0) return parseList(to);

    if (recipients.length == 1 && recipients[0].name == null && to != "" && !to.includes("@")) {
      recipients[0].name = to;
    }
    return recipients;
  }

  get subject(): string {
    return this.#subject;
  }

  set subject(subject: string) {
    this.#subject = subject;
  }

  get to(): string {
    return this.#to;
  }

  get ccRecipients(): EmailRecipient[] {
    return this.#ccRecipients;
  }

  get invalidAddresses(): string[] {
    return this.#invalidAddresses;
  }

  get recipients(): EmailRecipient[] {
    return this.#recipients;
  }

  set recipients(recipients: EmailRecipient[]) {
    this.#recipients = recipients;
  }

  addSignature(signature: string = ""): void {
    if (signature.trim() == "") return;
    this.#body = `${this.#body}\n\n${signature.trim()}`;
  }

  get body(): string {
    return this.#body;
  }

  get text(): string {
    return this.#body.replace(/\\([!-\/:-@\[-`{-~])/g, "$1");
  }

  get html(): string {
    const markdown = GitHubMarkdown.create();
    markdown.hardBreaks = true;
    return markdown.render(this.#body);
  }
}
