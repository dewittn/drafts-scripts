if (typeof Bear == "undefined") require("shared/libraries/bear.js");
if (typeof fetchTemplate == "undefined") require("vendor/nr.js");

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
    bearTags(d);
    updateWikiLinks(d);
    const text = d.processTemplate(fetchTemplate(templateName));

    const created = this.#bear.create(null, text, "", options);
    if (created === false || this.#bear.error) return false;

    d.isTrashed = true;
    d.update();
    return true;
  }
}
