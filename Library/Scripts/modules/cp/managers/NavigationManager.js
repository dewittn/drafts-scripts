if (typeof BaseManager == "undefined") require("modules/cp/managers/BaseManager.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class NavigationManager extends BaseManager {
  constructor(context) {
    super(context);
  }

  /**
   * @param {number} year
   * @returns {string | {action: "changeYear", year: number} | void}
   */
  getPublishedPostURL(year = new Date().getFullYear()) {
    const { menuSettings, menuPicker } = this.settings.getPublishedPostURL;

    const records = this.db.retrieveRecordsByField(
      "Status",
      `Published ${year}✨`,
      {
        field: "Publish Date",
        direction: "desc",
      }
    );

    if (menuSettings.menuItems.length > 2) {
      menuSettings.menuItems.pop();
    }

    menuPicker["columns"] = this.ui.utilities.createPickerFromRecords(records);
    menuSettings.menuItems.push({ type: "picker", data: menuPicker });

    const menu = this.ui.buildMenu(menuSettings);
    if (menu.show() == false) return DraftsRuntime.cancel();

    const nextFunction = menu.buttonPressed;

    if (nextFunction == "getPublishedPostURL") {
      const newYear = this.#selectYear();
      if (newYear == undefined) return DraftsRuntime.cancel();
      return { action: "changeYear", year: newYear };
    }

    const index = menu.fieldValues[menuPicker.name];
    return records[index]?.Link;
  }

  /**
   * @param {string} name
   * @param {*} args
   * @returns {{action: string, args: Array} | void}
   */
  routeToFunction(name, args) {
    const errorMessage = "Function name missing!";

    if (name == undefined) {
      return this.displayAppMessage("error", errorMessage, {
        errorMessage: errorMessage,
        class: "NavigationManager",
        function: "routeToFunction()",
        name: name,
      });
    }

    if (Array.isArray(args) == false) {
      args = [args];
    }

    this.ui.debugLog(`\n\n#######\nRouting to function: ${name}`);
    return { action: name, args: args };
  }

  #selectYear() {
    const { infoMessage, menuSettings } = this.settings.selectYear;
    const chooseYear = this.ui.buildMenu(menuSettings);
    chooseYear.show();

    const index = chooseYear.fieldValues["year"][0];
    return menuSettings.menuItems[0].data.columns[0][index];
  }
}
