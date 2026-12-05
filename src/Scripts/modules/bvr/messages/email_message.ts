class EmailMessage {
  #bodyText: unknown;
  declare msgConfig: MessageConfig;
  declare messageText: string | undefined;
  declare subjectLine: string | undefined;

  constructor(msgConfig: MessageConfig) {
    this.msgConfig = msgConfig;
    this.messageText;
    this.subjectLine;
  }

  get attendanceDraft(): Draft | undefined {
    return this.msgConfig.attendanceDraft;
  }

  get subjectLineTemplate(): string | undefined {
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

  get successMsg(): string | undefined {
    return this.msgConfig.successMsg;
  }

  get failureMsg(): string | undefined {
    return this.msgConfig.failureMsg;
  }

  get templateTags(): [string, unknown][] {
    if (this.msgConfig.templateTags == undefined) return [];
    return Object.entries(this.msgConfig.templateTags);
  }

  get templateTag(): string | undefined {
    return this.msgConfig.msgTemplateTag;
  }

  get teamName(): string | undefined {
    return this.msgConfig.teamName;
  }

  compose(names?: string[]): void {
    if (names == undefined || names.length == 0) return;

    const { bodyText, subjectLine } = this.#processTemplateText();
    this.messageText = `${bodyText}${this.#flattenNames(names)}`;
    this.subjectLine = subjectLine;
  }

  send(): boolean {
    const mail = Mail.create();
    mail.toRecipients = this.toRecipients;
    if (this.ccRecipients != undefined) mail.ccRecipients = this.ccRecipients;
    mail.subject = this.subjectLine;
    mail.body = this.messageText;

    return mail.send();
  }

  #flattenNames(names: string[] | undefined): string {
    if (names == undefined) return "";
    return names.map((name) => `- ${name}\n`).join("");
  }

  #processTemplateText(): { bodyText: string; subjectLine: string } {
    const tempDraft = Draft.create();
    this.templateTags
      .filter(([_key, value]) => typeof value == "string")
      .forEach(([key, value]) => tempDraft.setTemplateTag(key, value));
    return {
      bodyText: tempDraft.processTemplate(this.bodyText),
      subjectLine: tempDraft.processTemplate(this.subjectLineTemplate),
    };
  }
}
