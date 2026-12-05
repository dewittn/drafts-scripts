if (typeof EmailSender == "undefined") require("modules/nr/EmailSender.js");
if (typeof Fastmail == "undefined") require("shared/libraries/fastmail.js");

class FastmailSender extends EmailSender {
  get serviceName(): string {
    return "Fastmail";
  }

  createClient(): Fastmail {
    return new Fastmail();
  }
}
