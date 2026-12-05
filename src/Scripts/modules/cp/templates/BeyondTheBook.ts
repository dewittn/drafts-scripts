if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
if (typeof Settings == "undefined") require("modules/cp/filesystems/CloudFS.js");
if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class BeyondTheBook {
  static settingsFile = "cp/templates.json";
  declare ["constructor"]: typeof BeyondTheBook;
  #settings: Settings & CPTemplateEntry;
  #ui: DraftsUI<CPTemplateEntry["uiSettings"]>;
  declare template: Template | undefined;

  constructor() {
    this.#settings = new Settings(this.settingsFile, "beyondTheBook") as Settings & CPTemplateEntry;
    this.#ui = new DraftsUI(this.#settings.uiSettings);

    this.#createTemplate();
  }

  get draft(): Draft | undefined {
    return this.template?.draft;
  }

  get settingsFile(): string {
    return this.constructor.settingsFile;
  }

  get templateSettings(): CPTemplateEntry["templateSettings"] {
    return this.#settings.templateSettings;
  }

  get templateTag(): string {
    return this.#settings?.templateSettings?.templateTag;
  }

  save(): this {
    if (this.template != undefined) this.template.activate();
    return this;
  }

  activate(): this {
    if (this.template != undefined) this.template.activate();
    return this;
  }

  addToPipeline(): this {
    if (this.template != undefined) this.template.queueNextAction();
    return this;
  }

  #createTemplate(): void {
    const templateTags: Record<string, string> = {};
    const workingTitle = this.#getTitleFromPrompt();
    if (workingTitle == undefined) return DraftsRuntime.cancel();

    templateTags[this.templateTag] = workingTitle;
    const settings = {
      templateTags: templateTags,
      ...this.templateSettings,
    };

    this.template = new Template(settings);
  }

  #getTitleFromPrompt(): string | undefined {
    const { menuSettings } = this.#ui.settings("getTitleFromPrompt");
    const menu = this.#ui.buildMenu(menuSettings);
    if (menu.show() == false) return undefined;

    return this.#ui.utilities.getTextFieldValueFromMenu(menu);
  }
}
