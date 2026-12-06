if (typeof BaseManager == "undefined") {
  require("modules/cp/managers/BaseManager.js");
}

class MenuOrchestrator extends BaseManager {
  static #pickedRecordSteps = ["openDoc", "modifyActiveDoc", "deleteContent", "updateStatusOfDoc"];

  constructor(context: ManagerContext) {
    super(context);
  }

  showWelcome(): string {
    const { menuPicker, menuSettings, errorMessage } = this.settings.welcome;

    this.ui.utilities.addRecordColumnsToMenuPicker(
      menuPicker,
      menuSettings,
      this.recent.records,
    );

    const welcomeScreen = this.ui.buildMenu(menuSettings);
    if (welcomeScreen.show() == false) return "canceled";

    const nextFunction = welcomeScreen.buttonPressed;
    const index = this.ui.utilities.getIndexFromPromptPicker(
      welcomeScreen,
      menuPicker,
    );
    return this.#loadPickedRecord(nextFunction, this.recent.selectByIndex(index));
  }

  showCurrentDraftMenu(): string | void {
    const { menuSettings } = this.settings.useCurrentDraft;

    if (draft.content == "") {
      return this.displayAppMessage("info", "Cannot use a blank draft!");
    }

    this.activeDoc = this.documentFactory.load({
      docID: draft.uuid,
      docIDType: "DraftsID",
    });

    const menu = this.ui.buildMenu(menuSettings);
    if (menu.show() == false) return "canceled";

    return menu.buttonPressed;
  }

  showDocumentsByStatus(): string | void {
    const { menuSettings, menuPicker } = this.settings.selectDocByStatus;

    const status = this.statuses.select();
    if (status == undefined) return "canceled";

    menuSettings.menuItems = menuSettings.menuItems.filter((item) => item.type != "picker");

    const records = this.db.retrieveRecordsByField("Status", status);
    if (records == undefined || this.db.databaseError) {
      return this.throwDBError("MenuOrchestrator.showDocumentsByStatus()");
    }

    menuPicker["columns"] = this.ui.utilities.createPickerFromRecords(records);
    menuSettings.menuItems.push({ type: "picker", data: menuPicker });

    const menu = this.ui.buildMenu(menuSettings);
    if (menu.show() == false) return "canceled";

    const index = menu.fieldValues[menuPicker.name];
    return this.#loadPickedRecord(menu.buttonPressed, records[index]);
  }

  showAddContentMenu(): string {
    const { menuSettings } = this.settings.addContent;

    const menu = this.ui.buildMenu(menuSettings);
    if (menu.show() == false) return "canceled";

    return menu.buttonPressed;
  }

  #loadPickedRecord(step: string, record: DocRecord | undefined): string {
    if (record == undefined || !MenuOrchestrator.#pickedRecordSteps.includes(step)) return step;

    this.activeDoc = this.documentFactory.load(record);
    return this.activeDoc == undefined ? "canceled" : step;
  }
}
