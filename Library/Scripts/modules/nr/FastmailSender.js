if (typeof EmailSender == "undefined") require("modules/nr/EmailSender.js");
if (typeof Fastmail == "undefined") require("shared/libraries/fastmail.js");

class FastmailSender extends EmailSender {
  get serviceName() {
    return "Fastmail";
  }

  createClient() {
    return new Fastmail();
  }
}
