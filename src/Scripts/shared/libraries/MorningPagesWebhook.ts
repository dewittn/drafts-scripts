if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");

// ***************
// * MorningPagesWebhook Class
// ***************
class MorningPagesWebhook {
  static credentialName = "Morning Pages Webhook";
  static timeoutSeconds = 10;
  static failureMessage = "Morning Pages webhook failed. See the action log.";

  #ui: Pick<UIService, "displayWarningMessage">;
  #address = "";
  #secret = "";

  constructor(ui: Pick<UIService, "displayWarningMessage"> = new DraftsUI()) {
    this.#ui = ui;
  }

  static signature(timestamp: string, secret: string): string {
    if (typeof CryptoJS == "undefined") require("vendor/crypto-js.js");
    return CryptoJS.HmacSHA256(`${timestamp}.`, secret).toString();
  }

  send(): boolean {
    try {
      this.#authorize();
      this.#post();
      return true;
    } catch (error) {
      this.#ui.displayWarningMessage(MorningPagesWebhook.failureMessage, { reason: this.#withoutPrivateText(error) });
      return false;
    }
  }

  #authorize(): void {
    const credential = Credential.create(MorningPagesWebhook.credentialName, "Tells your assistant that Morning Pages are saved");
    credential.addTextField("url", "Webhook address");
    credential.addPasswordField("secret", "Secret");
    credential.authorize();

    this.#address = MorningPagesWebhook.#trimmed(credential.getValue("url"));
    this.#secret = MorningPagesWebhook.#trimmed(credential.getValue("secret"));
    if (this.#address == "" || this.#secret == "") {
      throw new Error("The credential has no address or no secret. Reset it in Drafts settings.");
    }
    if (this.#host == undefined) throw new Error("The address in the credential is not a web link. Reset it in Drafts settings.");
  }

  #post(): void {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const headers = {
      "X-Webhook-Timestamp": timestamp,
      "X-Webhook-Signature-V2": MorningPagesWebhook.signature(timestamp, this.#secret),
    };

    const http = HTTP.create();
    http.timeout = MorningPagesWebhook.timeoutSeconds;
    http.followRedirects = false;
    const response = http.request({ url: this.#address, method: "POST", headers });
    if (!response.success) throw new Error(`Status ${response.statusCode}: ${response.error}`);
  }

  get #host(): string | undefined {
    return /^https?:\/\/(?:[^\s/?#@]*@)?([^\s/?#@:]+)\S*$/i.exec(this.#address)?.[1].toLowerCase();
  }

  #withoutPrivateText(error: unknown): string {
    const text = String(error);
    const privateTexts = [this.#host ?? "", this.#address, this.#secret].filter((privateText) => privateText != "");
    const namesPrivateText = privateTexts.some((privateText) => text.toLowerCase().includes(privateText.toLowerCase()));
    return namesPrivateText ? "Left out, because it names the address or the secret." : text;
  }

  static #trimmed(value: string | undefined): string {
    return String(value ?? "").trim();
  }
}
