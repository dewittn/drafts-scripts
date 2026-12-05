if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");

class PushoverAlert {
  static apiURL = "https://api.pushover.net/1/messages.json";
  declare ["constructor"]: typeof PushoverAlert;
  #params: Record<string, string> = {};

  constructor() {
    this.#authorize();
  }

  get apiURL(): string {
    return this.constructor.apiURL;
  }

  set message(text: string) {
    this.#params["message"] = text;
  }

  set title(text: string) {
    this.#params["title"] = text;
  }

  set url(text: string) {
    this.#params["url"] = text;
  }

  set urlTitle(text: string) {
    this.#params["url_title"] = text;
  }

  set priority(value: string) {
    this.#params["priority"] = value;
  }

  send(): boolean {
    if (this.#params?.message == undefined) return false;

    const http = HTTP.create();
    const response = http.request({
      url: this.apiURL,
      parameters: this.#params,
      method: "POST",
    });

    if (response.success) return true;

    DraftsUI.displayError("Sending Pushover message failed!", { statusCode: response.statusCode });
    console.log(JSON.stringify(response));
    return false;
  }

  #authorize(): void {
    const credential = Credential.create("Pushover", "Pushover API token and user key.");
    credential.addPasswordField("apiKey", "API Key");
    credential.addPasswordField("userKey", "User Key");
    credential.authorize();

    this.#params["token"] = credential.getValue("apiKey");
    this.#params["user"] = credential.getValue("userKey");
  }
}
