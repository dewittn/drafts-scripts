require("shared/libraries/UIUtilities.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");
if (typeof ErrorDraft == "undefined") require("shared/libraries/ErrorDraft.js");

class DraftsUI<Sections = Record<string, unknown>> implements UIService<Sections> {
  #settings: DraftsUISettings<Sections> | undefined;
  #debug = false;
  declare utilities: UIUtilities;

  static debugDialog: MenuPrompt = {
    menuTitle: "Debug",
    isCancellable: false,
    menuItems: [{ type: "button", data: { name: "OK", value: "ok", isDefault: true } }],
  };

  constructor(settings?: DraftsUISettings<Sections>) {
    this.utilities = new UIUtilities();
    this.#settings = settings;
  }

  get debug(): boolean {
    return this.#debug;
  }

  set debug(value: boolean) {
    this.#debug = value;
  }
  get draftLogUUID(): string | undefined {
    return this.#settings?.draftLogUUID;
  }

  settings<K extends keyof Sections & string>(fnName: K): Sections[K] {
    if (this.#settings == undefined) return {};
    return this.#settings[fnName];
  }

  settingsCopy<K extends keyof Sections & string>(fnName: K): Sections[K] {
    return JSON.parse(JSON.stringify(this.settings(fnName)));
  }

  buildMenu(menuSettings: MenuPrompt): Prompt {
    const prompt = Prompt.create();
    prompt.title = menuSettings.menuTitle;
    prompt.message = menuSettings.menuMessage;
    if (menuSettings.isCancellable != undefined)
      prompt.isCancellable = menuSettings.isCancellable;

    for (const menuItem of menuSettings.menuItems) {
      const {
        name,
        value,
        label,
        isDefault = false,
        allowMultiple = false,
        options = {},
        values = [],
        selectedValues = [],
        selectedRows,
        columns = [[]],
        initialText = "",
        initialDate = new Date(),
        initialValue = "",
      } = menuItem.data;
      switch (menuItem.type) {
        case "button":
          prompt.addButton(name, value, isDefault);
          break;
        case "datePicker":
          prompt.addDatePicker(name, label, initialDate, options);
          break;
        case "label":
          prompt.addLabel(name, label, options);
          break;
        case "password":
          prompt.addPasswordField(name, label, initialValue);
          break;
        case "picker":
          prompt.addPicker(name, label, columns, selectedRows);
          break;
        case "select":
          prompt.addSelect(name, label, values, selectedValues, allowMultiple);
          break;
        case "switch":
          prompt.addSwitch(name, label, initialValue);
          break;
        case "textField":
          prompt.addTextField(name, label, initialText, options);
          break;
        case "textView":
          prompt.addTextView(name, label, initialText, options);
          break;
      }
    }
    return prompt;
  }

  yesNoPrompt(menuSettings: YesNoSettings | undefined): YesNoAnswer {
    if (menuSettings == undefined)
      return this.displayErrorMessage("Menu settings passed to yesNoPrompt() are undefined!", {
        class: "DraftsUI",
        function: "yesNoPrompt()",
      });

    const menuItems: MenuItem[] = [
      {
        type: "button",
        data: {
          name: "Yes",
          value: "yes",
        },
      },
      {
        type: "button",
        data: {
          name: "No",
          value: "no",
        },
      },
    ];

    const yesNo = this.buildMenu({ ...menuSettings, menuItems });
    yesNo.isCancellable = false;
    yesNo.show();
    return yesNo.buttonPressed;
  }

  showPages(pages: PromptText[]): void {
    for (const [index, page] of pages.entries()) {
      const isLast = index == pages.length - 1;
      const menuItems: MenuItem[] = [{ type: "button", data: { name: "Done", value: "done", isDefault: isLast } }];
      if (!isLast) menuItems.unshift({ type: "button", data: { name: "Next", value: "next", isDefault: true } });

      const prompt = this.buildMenu({ ...page, menuItems, isCancellable: false });
      prompt.show();
      if (prompt.buttonPressed == "done") return;
    }
  }

  insertAtCursor(text: string): void {
    const [start] = editor.getSelectedRange();
    const before = start > 0 ? editor.getTextInRange(start - 1, 1) : "";
    const insert = before && !/\s/.test(before) ? ` ${text}` : text;

    editor.setSelectedText(insert);
    editor.setSelectedRange(start + insert.length, 0);
    editor.activate();
  }

  currentLine(): string {
    const [start, length] = editor.getSelectedLineRange();
    return editor.getTextInRange(start, length).split(/\r?\n/)[0];
  }

  insertAtLineEnd(text: string): void {
    const [start] = editor.getSelectedLineRange();
    const end = start + this.currentLine().length;

    editor.setSelectedRange(end, 0);
    editor.setSelectedText(text);
    editor.setSelectedRange(end + text.length, 0);
    editor.activate();
  }

  displayErrorMessage(errorMessage: string, stackTrace?: ErrorDetails): false {
    this.#updateDraftLog(errorMessage, stackTrace);

    DraftsUI.displayError(errorMessage, stackTrace);
    DraftsRuntime.cancel(errorMessage);
    return false;
  }

  static displayError(message: string, details?: ErrorDetails): void {
    app.setClipboard(DraftsUI.errorReport(message, details));
    app.displayErrorMessage(message);
    ErrorDraft.record(message, DraftsUI.detailLines(details));
  }

  static errorReport(message: string, details?: ErrorDetails): string {
    return [message, ...DraftsUI.detailLines(details)].join("\n");
  }

  static detailLines(details: ErrorDetails = {}): string[] {
    return Object.entries(details).map(([key, value]) => `- ${key}: ${JSON.stringify(value)}`);
  }

  displayWarningMessage(warningMessage: string, stackTrace?: ErrorDetails): void {
    this.#updateDraftLog(warningMessage, stackTrace);

    app.displayWarningMessage(warningMessage);
  }

  displayInfoMessage(infoMessage: string, stackTrace?: ErrorDetails): void {
    if (stackTrace != undefined) this.#updateDraftLog(infoMessage, stackTrace);

    app.displayInfoMessage(infoMessage);
  }

  displaySuccessMessage(successMessage: string, stackTrace?: ErrorDetails): void {
    if (stackTrace != undefined)
      this.#updateDraftLog(successMessage, stackTrace);

    app.displaySuccessMessage(successMessage);
  }

  debugLog(message: string): void {
    if (this.#debug) console.log(message);
  }

  logError(message: string, details?: ErrorDetails): void {
    this.#updateDraftLog(message, details);
  }

  displayDebugMessage(value: unknown, label: string = ""): void {
    if (!this.#debug) return;

    const message = `${label}${typeof value == "string" ? value : JSON.stringify(value, null, 2)}`;
    console.log(message);
    app.setClipboard(message);
    this.buildMenu({ ...DraftsUI.debugDialog, menuMessage: message }).show();
  }

  displayAppMessage(type: AppMessageType, message: string, stackTrace?: ErrorDetails): undefined {
    const alwaysLogged = type == "warning" || type == "error";
    if (alwaysLogged || stackTrace != undefined) this.#updateDraftLog(message, stackTrace);

    switch (type) {
      case "info":
        app.displayInfoMessage(message);
        break;
      case "warning":
        app.displayWarningMessage(message);
        break;
      case "error":
        DraftsUI.displayError(message, stackTrace);
        break;
      default:
        app.displaySuccessMessage(message);
    }
  }

  #updateDraftLog(message: string, details: ErrorDetails = {}): void {
    if (this.draftLogUUID == undefined) {
      console.log(message, JSON.stringify(details));
      return;
    }

    const draftLog = Draft.find(this.draftLogUUID);
    const timeCode = new Date().toString();

    draftLog.append(`**${message}**`, `\n\n--------- ${timeCode}\n`);
    for (const [key, value] of Object.entries(details)) {
      draftLog.append(`- ${key}: ${JSON.stringify(value)}`, "\n");
    }
    draftLog.update();
  }
}
