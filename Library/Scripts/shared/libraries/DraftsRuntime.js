if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");

class DraftsRuntime {
  static findDraft(uuid) {
    if (typeof draft != "undefined" && draft.uuid == uuid) return draft;
    return Draft.find(uuid);
  }

  static loadWorkspace(name, shownAs = name) {
    if (app.currentWindow.currentWorkspace.name == shownAs) return false;
    app.currentWindow.applyWorkspace(Workspace.find(name));
    return true;
  }

  /**
   * @param {string} actionName
   * @param {Draft} target
   * @returns {boolean}
   */
  static queueAction(actionName, target) {
    const action = Action.find(actionName);
    if (action == undefined) {
      DraftsUI.displayError(`No Drafts action named "${actionName}".`, { function: "DraftsRuntime.queueAction()" });
      return false;
    }
    return app.queueAction(action, target);
  }
}
