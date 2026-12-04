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
   * @returns {void}
   */
  static cancel(message) {
    DraftsRuntime.#stop("was cancelled", message);
    return context.cancel(message);
  }

  /**
   * @param {string} [message]
   * @returns {void}
   */
  static fail(message) {
    DraftsRuntime.#stop("failed", message);
    return context.fail(message);
  }

  /**
   * @param {string} actionName
   * @param {Draft} target
   * @returns {boolean}
   */
  static queueAction(actionName, target) {
    const action = Action.find(actionName);
    if (action == undefined) return DraftsRuntime.#reportMissingAction(actionName);
    return DraftsRuntime.queueFoundAction(action, target);
  }

  /**
   * @param {Action} action
   * @param {Draft} target
   * @returns {boolean}
   */
  static queueFoundAction(action, target) {
    if (DraftsRuntime.#stoppedBy != undefined) return DraftsRuntime.#skipQueue(action.name);
    return app.queueAction(action, target);
  }

  static #stop(outcome, message) {
    DraftsRuntime.#stoppedBy = message ? `${outcome} (${message})` : outcome;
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
