if (typeof EmailSender == "undefined") require("modules/nr/EmailSender.js");
if (typeof Gmail == "undefined") require("shared/libraries/gmail.js");

class GmailSender extends EmailSender {
  get serviceName() {
    return "Gmail";
  }

  createClient() {
    return new Gmail();
  }

  send(content, title = "") {
    const result = super.send(content, title);
    if (result && this.ui.yesNoPrompt({ ...this.settings.openPrompt }) == "yes") app.openURL(this.#gmailURL);
    return result;
  }

  get #gmailURL() {
    const { draftsURL, draftsAppURL } = this.settings;
    return device.systemName == "iOS" ? draftsAppURL : draftsURL;
  }
}
