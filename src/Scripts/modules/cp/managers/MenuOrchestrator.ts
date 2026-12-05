if (typeof BaseManager == "undefined") {
  require("modules/cp/managers/BaseManager.js");
}

class MenuOrchestrator extends BaseManager {
  constructor(context: ManagerContext) {
    super(context);
  }

  showWelcome(): string {
    const { menuPicker, menuSettings, errorMessage } = this.settings.welcome;

    this.ui.utilities.addRecordColomsToMenuPicker(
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
    const record = this.recent.selectByIndex(index);

    this.activeDoc = record == undefined ? undefined : this.documentFactory.load(record);

    return nextFunction;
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
    this.activeDoc = this.documentFactory.load(records[index]);

    return menu.buttonPressed;
  }

  showAddContentMenu(): string {
    const { menuSettings } = this.settings.addContent;

    const menu = this.ui.buildMenu(menuSettings);
    if (menu.show() == false) return "canceled";

    return menu.buttonPressed;
  }
}
