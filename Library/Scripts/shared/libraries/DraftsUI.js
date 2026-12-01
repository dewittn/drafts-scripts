require("shared/libraries/UIUtilities.js");

class DraftsUI {
  #settings;
  #debug = false;

  constructor(settings) {
    this.utilities = new UIUtilities();
    this.#settings = settings;
  }

  get debug() {
    return this.#debug;
  }

  set debug(value) {
    this.#debug = value;
  }
  get draftLogUUID() {
    return this.#settings?.draftLogUUID;
  }

  settings(fnName) {
    if (this.#settings == undefined) return {};
    return this.#settings[fnName];
  }

  settingsCopy(fnName) {
    return JSON.parse(JSON.stringify(this.settings(fnName)));
  }

  buildMenu(menuSettings) {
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

  yesNoPrompt(menuSettings) {
    if (menuSettings == undefined)
      return this.displayErrorMessage({
        errorMessage: "Menu settings passed to yesNoPrompt() are undefined!",
        class: "DraftsUI",
        function: "yesNoPrompt()",
        menuSettings: menuSettings,
      });

    menuSettings["menuItems"] = [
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

    const yesNo = this.buildMenu(menuSettings);
    yesNo.isCancellable = false;
    yesNo.show();
    return yesNo.buttonPressed;
  }

  showPages(pages) {
    for (const [index, page] of pages.entries()) {
      const isLast = index == pages.length - 1;
      const menuItems = [{ type: "button", data: { name: "Done", value: "done", isDefault: isLast } }];
      if (!isLast) menuItems.unshift({ type: "button", data: { name: "Next", value: "next", isDefault: true } });

      const prompt = this.buildMenu({ ...page, menuItems, isCancellable: false });
      prompt.show();
      if (prompt.buttonPressed == "done") return;
    }
  }

  insertAtCursor(text) {
    const [start] = editor.getSelectedRange();
    const before = start > 0 ? editor.getTextInRange(start - 1, 1) : "";
    const insert = before && !/\s/.test(before) ? ` ${text}` : text;

    editor.setSelectedText(insert);
    editor.setSelectedRange(start + insert.length, 0);
    editor.activate();
  }

  currentLine() {
    const [start, length] = editor.getSelectedLineRange();
    return editor.getTextInRange(start, length).split(/\r?\n/)[0];
  }

  insertAtLineEnd(text) {
    const [start] = editor.getSelectedLineRange();
    const end = start + this.currentLine().length;

    editor.setSelectedRange(end, 0);
    editor.setSelectedText(text);
    editor.setSelectedRange(end + text.length, 0);
    editor.activate();
  }

  displayErrorMessage(errorMessage, stackTrace) {
    this.#updateDraftLog(errorMessage, stackTrace);

    app.displayErrorMessage(errorMessage);
    context.cancel(errorMessage);
    return false;
  }

  displayWarningMessage(warningMessage, stackTrace) {
    this.#updateDraftLog(warningMessage, stackTrace);

    app.displayWarningMessage(warningMessage);
  }

  displayInfoMessage(infoMessage, stackTrace) {
    if (stackTrace != undefined) this.#updateDraftLog(infoMessage, stackTrace);

    app.displayInfoMessage(infoMessage);
  }

  displaySuccessMessage(successMessage, stackTrace) {
    if (stackTrace != undefined)
      this.#updateDraftLog(successMessage, stackTrace);

    app.displaySuccessMessage(successMessage);
  }

  debugLog(message) {
    if (this.#debug) console.log(message);
  }

  logError(message, details) {
    this.#updateDraftLog(message, details);
  }

  debugVariable(variable, text = "", debug = true) {
    this.debug = debug;
    const message = `${text}${JSON.stringify(variable)}`;
    console.log(message);
    if (this.#debug) alert(message);
  }

  displayAppMessage(type, message, stackTrace) {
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
        app.displayErrorMessage(message);
        break;
      default:
        app.displaySuccessMessage(message);
    }
  }

  #updateDraftLog(message, details = {}) {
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
