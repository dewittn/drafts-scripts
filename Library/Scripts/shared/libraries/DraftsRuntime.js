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
}
