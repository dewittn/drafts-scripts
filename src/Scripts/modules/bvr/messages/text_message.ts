class TextMessage {
  #msgConfig: MessageConfig;
  declare messageText: string | undefined;

  constructor(msgConfig: MessageConfig) {
    this.#msgConfig = msgConfig;
    this.messageText;
  }

  get successMsg(): string | undefined {
    return this.#msgConfig.successMsg;
  }

  get failureMsg(): string | undefined {
    return this.#msgConfig.failureMsg;
  }

  get bodyText(): string {
    return this.#msgConfig.bodyText;
  }

  get recipients(): string[] {
    return this.#msgConfig.recipients;
  }

  get templateTags(): [string, unknown][] {
    if (this.#msgConfig.templateTags == undefined) return [];
    return Object.entries(this.#msgConfig.templateTags);
  }

  compose(names?: string[]): void {
    this.messageText = `${this.#processBodyText()}${this.#processNames(names)}`;
  }

  send(): boolean {
    const message = Message.create();
    message.toRecipients = this.recipients;
    message.body = this.messageText;
    return message.send();
  }

  #processNames(names: string[] | undefined): string {
    if (names == undefined) return "";

    switch (names.length) {
      case 0:
        return "";
      case 1:
        return ` ${names[0]}`;
        break;
      case 2:
        return ` ${names.join(" and ")}`;
        break;
      default:
        const lastPerson = names.splice(-1);
        return ` ${names.join(", ")} and ${lastPerson}`;
    }
  }

  #processBodyText(): string {
    const tempDraft = Draft.create();
    this.templateTags
      .filter(([_key, value]) => typeof value == "string")
      .forEach(([key, value]) => tempDraft.setTemplateTag(key, value));
    return tempDraft.processTemplate(this.bodyText);
  }
}
