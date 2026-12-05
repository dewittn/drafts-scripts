class SystemMessage {
  declare messageDetails: MessageConfig;
  declare messageText: string | undefined;

  constructor(messageDetails: MessageConfig) {
    this.messageDetails = messageDetails;
    this.messageText;
  }

  get successMsg(): string | undefined {
    return this.messageDetails.successMsg;
  }

  get failureMsg(): string | undefined {
    return this.messageDetails.failureMsg;
  }

  compose(names: string[]): void {
    switch (names.length) {
      case 1:
        this.messageText = `${this.messageDetails.bodyText} ${names[0]}`;
        break;
      case 2:
        this.messageText = `${this.messageDetails.bodyText} ${names.join(" and ")}`;
        break;
      default:
        const lastPerson = names.splice(-1);
        this.messageText = `${this.messageDetails.bodyText} ${names.join(", ")} and ${lastPerson}`;
    }
  }

  send(): boolean {
    const prompt = Prompt.create();
    prompt.title = "Message Preview";
    prompt.message = this.messageText;
    prompt.addButton("OK");
    prompt.isCancellable = false;
    return prompt.show();
  }
}
