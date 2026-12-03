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
      app.displayErrorMessage(`No Drafts action named "${actionName}".`);
      return false;
    }
    return app.queueAction(action, target);
  }
}
