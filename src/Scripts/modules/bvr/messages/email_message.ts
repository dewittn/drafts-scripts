class EmailMessage {
  declare msgConfig: EmailMessageConfig;
  declare messageText: string | undefined;
  declare subjectLine: string | undefined;

  constructor(msgConfig: EmailMessageConfig) {
    this.msgConfig = msgConfig;
    this.messageText;
    this.subjectLine;
  }

  get attendanceDraft(): Draft | undefined {
    return this.msgConfig.attendanceDraft;
  }

  get subjectLineTemplate(): string {
    return this.msgConfig.subjectLine;
  }

  get bodyText(): string {
    return this.msgConfig.bodyText;
  }

  get toRecipients(): string[] {
    return this.msgConfig.recipients;
  }

  get ccRecipients(): string[] | undefined {
    return this.msgConfig?.ccRecipients;
  }

  get templateTags(): [string, unknown][] {
    if (this.msgConfig.templateTags == undefined) return [];
    return Object.entries(this.msgConfig.templateTags);
  }

  get templateTag(): string | undefined {
    return this.msgConfig.msgTemplateTag;
  }

  get contactField(): MessageContactField {
    return "email";
  }

  addressedTo(recipient: string): EmailMessage {
    const { ccRecipients: _ccRecipients, ...config } = this.msgConfig;
    return new EmailMessage({ ...config, recipients: [recipient] });
  }

  compose(names: string[] = []): void {
    const { bodyText, subjectLine } = this.#processTemplateText();
    this.messageText = `${bodyText}${this.#flattenNames(names)}`;
    this.subjectLine = subjectLine;
  }

  send(): boolean {
    const mail = Mail.create();
    mail.toRecipients = this.toRecipients;
    if (this.ccRecipients != undefined) mail.ccRecipients = this.ccRecipients;
    mail.subject = this.subjectLine ?? "";
    mail.body = this.messageText ?? "";

    return mail.send();
  }

  #flattenNames(names: string[]): string {
    return names.map((name) => `- ${name}\n`).join("");
  }

  #processTemplateText(): { bodyText: string; subjectLine: string } {
    const tempDraft = Draft.create();
    this.templateTags
      .filter((entry): entry is [string, string] => typeof entry[1] == "string")
      .forEach(([key, value]) => tempDraft.setTemplateTag(key, value));
    return {
      bodyText: tempDraft.processTemplate(this.bodyText),
      subjectLine: tempDraft.processTemplate(this.subjectLineTemplate),
    };
  }
}
