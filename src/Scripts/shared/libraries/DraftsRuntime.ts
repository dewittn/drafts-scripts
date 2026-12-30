class DraftsRuntime {
  static #stoppedBy: string | undefined;

  static findDraft(uuid: string): Draft {
    if (DraftsRuntime.isOpenDraft(uuid)) return draft;
    return Draft.find(uuid);
  }

  static wikiLink(title: string): string {
    return `[[${title.replaceAll("/", "\\/")}]]`;
  }

  static isOpenDraft(uuid: string | undefined): boolean {
    return typeof draft != "undefined" && uuid != undefined && draft.uuid == uuid;
  }

  static loadWorkspace(name: string, shownAs: string = name): boolean {
    if (app.currentWindow.currentWorkspace.name == shownAs) return false;
    app.currentWindow.applyWorkspace(Workspace.find(name));
    return true;
  }

  static cancel(message?: string): void {
    DraftsRuntime.#stop("was cancelled", message);
    return context.cancel(message);
  }

  static fail(message?: string): void {
    DraftsRuntime.#stop("failed", message);
    return context.fail(message);
  }

  static queueAction(actionName: string, target: Draft): boolean {
    const action = Action.find(actionName);
    if (action == undefined) return DraftsRuntime.#reportMissingAction(actionName);
    return DraftsRuntime.queueFoundAction(action, target);
  }

  static queueOptionalAction(actionName: string, target: Draft): boolean {
    const action = Action.find(actionName);
    if (action == undefined) return DraftsRuntime.#warnMissingAction(actionName);
    return DraftsRuntime.queueFoundAction(action, target);
  }

  static queueFoundAction(action: Action, target: Draft): boolean {
    if (DraftsRuntime.#stoppedBy != undefined) return DraftsRuntime.#skipQueue(action.name);
    return app.queueAction(action, target);
  }

  static queueEvenIfStopped(actionName: string, target: Draft): boolean {
    const action = Action.find(actionName);
    if (action == undefined) return false;
    return app.queueAction(action, target);
  }

  static sleep(seconds: number): void {
    const delay = seconds * 1000;
    let dtCurrent = new Date().getTime();
    const dtEnd = dtCurrent + delay;
    while (dtCurrent < dtEnd) {
      dtCurrent = new Date().getTime();
    }
  }

  static #stop(outcome: string, message: string | undefined): void {
    DraftsRuntime.#stoppedBy = message ? `${outcome} (${message})` : outcome;
  }

  static #skipQueue(actionName: string): false {
    console.log(`Skipped queueing "${actionName}": the run ${DraftsRuntime.#stoppedBy}.`);
    return false;
  }

  static #warnMissingAction(actionName: string): false {
    if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
    new DraftsUI().displayWarningMessage(`Skipped "${actionName}": no Drafts action has that name.`);
    return false;
  }

  static #reportMissingAction(actionName: string): false {
    if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
    DraftsUI.displayError(`No Drafts action named "${actionName}".`, { function: "DraftsRuntime.queueAction()" });
    return false;
  }
}
