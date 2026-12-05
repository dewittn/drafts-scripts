if (typeof EmailDraft == "undefined") require("modules/nr/EmailDraft.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class EmailSender<Settings extends EmailSenderSettings = EmailSenderSettings> {
  static promptFields: Record<string, string[]> = { subject: ["subject"], recipient: ["to", "email"] };

  #settings: Settings;
  #ui: UIService;

  constructor(settings: Settings, ui: UIService) {
    this.#settings = settings;
    this.#ui = ui;
  }

  get settings(): Settings {
    return this.#settings;
  }

  get ui(): UIService {
    return this.#ui;
  }

  get serviceName(): string {
    return "Email";
  }

  createClient(): EmailClient {
    throw new Error("EmailSender subclasses must supply createClient()");
  }

  send(content: string, title: string = ""): EmailDraftResult | false {
    const email = new EmailDraft(content);
    if (email.invalidAddresses.length > 0) {
      return this.#fail(`Invalid email address: ${email.invalidAddresses.join(", ")}`);
    }

    if (this.#wantsSignature()) email.addSignature(this.settings.signature);
    if (this.#promptForMissingFields(email, title) == false) return this.#cancel("Missing email fields");

    const result = this.createClient().createDraft({
      to: email.recipients,
      cc: email.ccRecipients,
      subject: email.subject,
      text: email.text,
      html: email.html,
    });
    if (!result.success) return this.#fail(result.error);

    this.#ui.displayAppMessage("success", this.#successMessage(email.recipients));
    return result;
  }

  #wantsSignature(): boolean {
    const { signature, signaturePrompt } = this.settings;
    if (!signature) return false;
    return this.#ui.yesNoPrompt({ ...signaturePrompt }) == "yes";
  }

  #promptForMissingFields(email: EmailDraft, title: string, error: string = ""): boolean {
    const missing: Record<string, boolean> = { subject: email.subject == "", recipient: email.recipients.length == 0 };
    if (!missing.subject && !missing.recipient) return true;

    const prompt = this.#ui.buildMenu(this.#missingFieldsMenu(email, missing, title, error));
    if (prompt.show() == false) return false;

    const { subject = "", to = "", email: address = "" } = prompt.fieldValues;
    if (missing.subject) email.subject = subject.trim();
    if (!missing.recipient) return true;

    email.recipients = EmailDraft.parseRecipients(to.trim(), address.trim());
    if (address.trim() == "" || email.recipients.length > 0) return true;
    return this.#promptForMissingFields(email, title, this.#invalidAddressMessage(address.trim()));
  }

  #missingFieldsMenu(email: EmailDraft, missing: Record<string, boolean>, title: string, error: string): MenuPrompt {
    const { menuSettings } = this.settings.missingFields;
    const shown = Object.keys(missing)
      .filter((part) => missing[part])
      .flatMap((part) => EmailSender.promptFields[part]);
    const initialText: Record<string, string> = { subject: this.#subjectFromTitle(title), to: email.to };

    const menuItems = menuSettings.menuItems
      .filter((item) => item.type == "button" || shown.includes(item.data.name))
      .map((item) =>
        item.data.name in initialText ? { ...item, data: { ...item.data, initialText: initialText[item.data.name] } } : item,
      );

    return { ...menuSettings, menuMessage: error || this.#missingMessage(missing), menuItems };
  }

  #subjectFromTitle(title: string): string {
    const trimmed = title.trim();
    return EmailDraft.fieldPattern.test(trimmed) ? "" : trimmed;
  }

  #missingMessage(missing: Record<string, boolean>): string {
    const { messages } = this.settings.missingFields;
    if (missing.subject && missing.recipient) return messages.both;
    return missing.subject ? messages.subject : messages.recipient;
  }

  #invalidAddressMessage(address: string): string {
    return this.settings.missingFields.invalidAddress.replace("[[address]]", () => address);
  }

  #successMessage(recipients: EmailRecipient[]): string {
    const names = recipients.map((item) => item.name ?? item.email).join(", ");
    return `${this.serviceName} draft created${names ? ` for ${names}` : ""}`;
  }

  #fail(message: string): false {
    DraftsRuntime.fail(message);
    return false;
  }

  #cancel(message: string): false {
    DraftsRuntime.cancel(message);
    return false;
  }
}
