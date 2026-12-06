if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
if (typeof Settings == "undefined") require("modules/cp/filesystems/CloudFS.js");
if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class AuthorUpdate {
  static settingsFile = "cp/templates.json";
  declare ["constructor"]: typeof AuthorUpdate;
  #settings: Settings & CPTemplateEntry;
  #ui: DraftsUI<CPTemplateEntry["uiSettings"]>;
  declare template: Template | undefined;

  constructor() {
    this.#settings = new Settings(this.settingsFile, "authorUpdate") as Settings & CPTemplateEntry;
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

  get dateFormat(): string | undefined {
    return this.#settings.dateFormat;
  }

  get templateTag(): string {
    return this.#settings?.templateSettings?.templateTag;
  }

  save(): this {
    if (this.template != undefined) this.template.save();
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
    const updateMonth = this.#getMonthFromPrompt();
    if (updateMonth == undefined) return DraftsRuntime.cancel();

    templateTags[this.templateTag] = updateMonth;
    const settings = {
      templateTags: templateTags,
      ...this.templateSettings,
    };

    this.template = new Template(settings);
  }

  #getMonthFromPrompt(): string | undefined {
    const { menuSettings } = this.#ui.settingsCopy("getMonthFromPrompt");
    const months = this.#getMonths();
    months.forEach((month) =>
      menuSettings.menuItems.push({ type: "button", data: { name: month } })
    );

    const monthPrompt = this.#ui.buildMenu(menuSettings);
    if (monthPrompt.show() == false) return undefined;

    return monthPrompt.buttonPressed;
  }

  #getMonths(): string[] {
    const date = new Date();
    const currentMonth = date.format(this.dateFormat);

    date.setDate(32);
    const nextMonth = date.format(this.dateFormat);

    return [currentMonth, nextMonth];
  }
}
