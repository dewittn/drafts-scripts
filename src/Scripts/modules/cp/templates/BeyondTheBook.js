if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
if (typeof Settings == "undefined") require("modules/cp/filesystems/CloudFS.js");
if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class BeyondTheBook {
  static settingsFile = "cp/templates.json";
  #settings;
  #ui;

  constructor() {
    this.#settings = /** @type {Settings & CPTemplateEntry} */ (new Settings(this.settingsFile, "beyondTheBook"));
    this.#ui = new DraftsUI(this.#settings.uiSettings);

    this.#createTemplate();
  }

  get draft() {
    return this.template?.draft;
  }

  get settingsFile() {
    return this.constructor.settingsFile;
  }

  get templateSettings() {
    return this.#settings.templateSettings;
  }

  get templateTag() {
    return this.#settings?.templateSettings?.templateTag;
  }

  save() {
    if (this.template != undefined) this.template.activate();
    return this;
  }

  activate() {
    if (this.template != undefined) this.template.activate();
    return this;
  }

  addToPipeline() {
    if (this.template != undefined) this.template.queueNextAction();
    return this;
  }

  #createTemplate() {
    /** @type {Record<string, string>} */
    const templateTags = {};
    const workingTitle = this.#getTitleFromPrompt();
    if (workingTitle == undefined) return DraftsRuntime.cancel();

    templateTags[this.templateTag] = workingTitle;
    const settings = {
      templateTags: templateTags,
      ...this.templateSettings,
    };

    this.template = new Template(settings);
  }

  #getTitleFromPrompt() {
    const { menuSettings } = this.#ui.settings("getTitleFromPrompt");
    const menu = this.#ui.buildMenu(menuSettings);
    if (menu.show() == false) return undefined;

    return this.#ui.utilities.getTextFieldValueFromMenu(menu);
  }
}
