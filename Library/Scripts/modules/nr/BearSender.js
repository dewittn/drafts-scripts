if (typeof Bear == "undefined") require("shared/libraries/bear.js");
if (typeof fetchTemplate == "undefined") require("vendor/nr.js");

class BearSender {
  #bear;

  constructor(bear = Bear.create()) {
    this.#bear = bear;
  }

  sendAndStay(templateName, d = draft) {
    return this.#send(templateName, d, { returnToDrafts: false });
  }

  sendAndReturn(templateName, d = draft) {
    return this.#send(templateName, d, { openNote: "no", showWindow: "no" });
  }

  #send(templateName, d, options) {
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
