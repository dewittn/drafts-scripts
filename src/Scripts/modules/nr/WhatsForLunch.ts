if (typeof LunchMenu == "undefined") require("modules/nr/LunchMenu.js");

class WhatsForLunch {
  #settings: WhatsForLunchSettings;
  #ui: UIService;
  #menuDraft: Draft | undefined;

  constructor(settings: WhatsForLunchSettings, ui: UIService, menuDraft?: Draft) {
    this.#settings = settings;
    this.#ui = ui;
    this.#menuDraft = menuDraft;
  }

  static isWeekend(date: Date): boolean {
    return [0, 6].includes(date.getDay());
  }

  static dialogText(day: LunchDay): string {
    return day.notes.replace(/\*\*/g, "");
  }

  get settings(): WhatsForLunchSettings {
    return this.#settings;
  }

  get menuDraft(): Draft | undefined {
    this.#menuDraft ??= LunchMenu.find(this.settings);
    return this.#menuDraft;
  }

  show(now: Date = new Date()): boolean | undefined {
    const { messages } = this.settings;
    const menuDraft = this.menuDraft;
    if (menuDraft == undefined) {
      return this.#ui.displayErrorMessage(messages.noMenu, {
        class: "WhatsForLunch",
        function: "show()",
        menuTag: this.settings.menuTag,
        menuDraftUUID: this.settings.menuDraftUUID,
      });
    }

    const today = WhatsForLunch.isWeekend(now) ? undefined : LunchMenu.dayOn(LunchMenu.parse(menuDraft.content), now);
    if (today == undefined) return this.openMenu(menuDraft);
    if (today.items.length == 0) return this.#ui.displayAppMessage("info", messages.noLunch);

    const dialog = this.#ui.buildMenu({
      ...this.settings.dialog,
      menuTitle: `${today.weekday}'s Lunch`,
      menuMessage: WhatsForLunch.dialogText(today),
    });
    if (dialog.show() && dialog.buttonPressed == "open") this.openMenu(menuDraft);
    return true;
  }

  openMenu(menuDraft: Draft): boolean {
    editor.load(menuDraft);
    return true;
  }
}
