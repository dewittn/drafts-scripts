class TextMessage {
  #msgConfig: MessageConfig;
  declare messageText: string | undefined;

  constructor(msgConfig: MessageConfig) {
    this.#msgConfig = msgConfig;
    this.messageText;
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

  get contactField(): MessageContactField {
    return "cell";
  }

  addressedTo(recipient: string): TextMessage {
    return new TextMessage({ ...this.#msgConfig, recipients: [recipient] });
  }

  compose(names?: string[]): void {
    this.messageText = `${this.#processBodyText()}${this.#processNames(names)}`;
  }

  send(): boolean {
    const message = Message.create();
    message.toRecipients = this.recipients;
    message.body = this.messageText ?? "";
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
      .filter((entry): entry is [string, string] => typeof entry[1] == "string")
      .forEach(([key, value]) => tempDraft.setTemplateTag(key, value));
    return tempDraft.processTemplate(this.bodyText);
  }
}
