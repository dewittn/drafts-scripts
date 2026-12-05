if (typeof LunchMenu == "undefined") require("modules/nr/LunchMenu.js");
if (typeof ThingsParser == "undefined") require("modules/nr/ThingsParser.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class LunchReminders {
  #settings: LunchRemindersSettings;
  #ui: UIService;
  #menuDraft: Draft | undefined;

  constructor(settings: LunchRemindersSettings, ui: UIService, menuDraft?: Draft) {
    this.#settings = settings;
    this.#ui = ui;
    this.#menuDraft = menuDraft;
  }

  static upcomingDays(days: LunchDay[], now: Date, reminderTime: string): LunchDay[] {
    return days.filter((day) => day.items.length > 0 && LunchReminders.reminderAt(day.date, reminderTime) > now);
  }

  static reminderAt(date: Date, reminderTime: string): Date {
    const [hours, minutes] = reminderTime.split(":").map(Number);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes);
  }

  static thingsWhen(date: Date, reminderTime: string): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}@${reminderTime}`;
  }

  static dayLabel(day: LunchDay): string {
    return `${day.weekday}: ${day.items[0]}`;
  }

  get settings(): LunchRemindersSettings {
    return this.#settings;
  }

  get menuDraft(): Draft | undefined {
    this.#menuDraft ??= LunchMenu.find(this.settings);
    return this.#menuDraft;
  }

  create(now: Date = new Date()): boolean | void {
    const { messages, reminderTime } = this.settings;
    if (this.menuDraft == undefined) {
      return this.#ui.displayErrorMessage(messages.noMenu, {
        class: "LunchReminders",
        function: "create()",
        menuTag: this.settings.menuTag,
        menuDraftUUID: this.settings.menuDraftUUID,
      });
    }

    const days = LunchReminders.upcomingDays(LunchMenu.parse(this.menuDraft.content), now, reminderTime);
    if (days.length == 0) return this.#ui.displayAppMessage("info", messages.noDays);

    const picked = this.#promptForDays(days);
    if (picked.length == 0) return DraftsRuntime.cancel("No days picked");

    const todos = picked.map((day) => this.#todo(day));
    if (!new ThingsParser().send(todos)) return this.#ui.displayErrorMessage(messages.thingsFailed);

    this.#ui.displaySuccessMessage(messages.added.replace("[[count]]", String(todos.length)));
    return true;
  }

  #promptForDays(days: LunchDay[]): LunchDay[] {
    const labels = days.map(LunchReminders.dayLabel);
    const menuItems: MenuItem[] = [
      { type: "select", data: { name: "days", label: "", values: labels, allowMultiple: true } },
      { type: "button", data: { name: "Add Reminders", value: "add", isDefault: true } },
    ];

    const menu = this.#ui.buildMenu({ ...this.settings.dayMenu, menuItems });
    if (!menu.show()) return [];

    const chosen = menu.fieldValues.days ?? [];
    return days.filter((day) => chosen.includes(LunchReminders.dayLabel(day)));
  }

  #todo(day: LunchDay): TJSTodo {
    const todo = TJSTodo.create();
    todo.title = this.settings.taskTitle;
    todo.when = LunchReminders.thingsWhen(day.date, this.settings.reminderTime);
    todo.notes = day.notes;
    if (this.settings.area) todo.list = this.settings.area;
    return todo;
  }
}
