if (typeof Bear == "undefined") require("shared/libraries/bear.js");
if (typeof fetchTemplate == "undefined") require("vendor/nr.js");
if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class BearSender {
  #bear: Bear;

  constructor(bear: Bear = Bear.create()) {
    this.#bear = bear;
  }

  sendAndStay(templateName: string, d: Draft = draft): boolean {
    return this.#send(templateName, d, { returnToDrafts: false });
  }

  sendAndReturn(templateName: string, d: Draft = draft): boolean {
    return this.#send(templateName, d, { openNote: "no", showWindow: "no" });
  }

  #send(templateName: string, d: Draft, options: BearCreateOptions): boolean {
    const template = fetchTemplate(templateName);
    if (template == undefined) return BearSender.#missingTemplate(templateName);

    bearTags(d);
    updateWikiLinks(d);
    const text = d.processTemplate(template);

    const created = this.#bear.create(null, text, "", options);
    if (created === false || this.#bear.error) return false;

    d.isTrashed = true;
    d.update();
    return true;
  }

  static #missingTemplate(templateName: string): false {
    DraftsUI.displayError(`Bear template "${templateName}" could not be read!`, {
      class: "BearSender",
      function: "#send()",
      templateName,
    });
    DraftsRuntime.cancel();
    return false;
  }
}
