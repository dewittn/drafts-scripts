if (typeof EmailSender == "undefined") require("modules/nr/EmailSender.js");
if (typeof Gmail == "undefined") require("shared/libraries/gmail.js");

class GmailSender extends EmailSender<GmailSenderSettings> {
  get serviceName(): string {
    return "Gmail";
  }

  createClient(): Gmail {
    return new Gmail();
  }

  send(content: string, title: string = ""): EmailDraftResult | false {
    const result = super.send(content, title);
    if (result && this.ui.yesNoPrompt({ ...this.settings.openPrompt }) == "yes") app.openURL(this.#gmailURL);
    return result;
  }

  get #gmailURL(): string {
    const { draftsURL, draftsAppURL } = this.settings;
    return device.systemName == "iOS" ? draftsAppURL : draftsURL;
  }
}
