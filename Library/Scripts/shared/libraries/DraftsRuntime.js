class DraftsRuntime {
  static #stoppedBy;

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
   * @param {string} [message]
   * @returns {false}
   */
  static cancel(message) {
    DraftsRuntime.#stop("was cancelled", message);
    context.cancel(message);
    return false;
  }

  /**
   * @param {string} [message]
   * @returns {false}
   */
  static fail(message) {
    DraftsRuntime.#stop("failed", message);
    context.fail(message);
    return false;
  }

  /**
   * @param {string} actionName
   * @param {Draft} target
   * @returns {boolean}
   */
  static queueAction(actionName, target) {
    const action = Action.find(actionName);
    if (action == undefined) return DraftsRuntime.#reportMissingAction(actionName);
    return DraftsRuntime.#queue(action, target);
  }

  static #stop(outcome, message) {
    DraftsRuntime.#stoppedBy = message ? `${outcome} (${message})` : outcome;
  }

  static #queue(action, target) {
    if (DraftsRuntime.#stoppedBy != undefined) return DraftsRuntime.#skipQueue(action.name);
    return app.queueAction(action, target);
  }

  static #skipQueue(actionName) {
    console.log(`Skipped queueing "${actionName}": the run ${DraftsRuntime.#stoppedBy}.`);
    return false;
  }

  static #reportMissingAction(actionName) {
    if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
    DraftsUI.displayError(`No Drafts action named "${actionName}".`, { function: "DraftsRuntime.queueAction()" });
    return false;
  }
}
