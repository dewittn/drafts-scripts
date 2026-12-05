if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class ActionMenu {
  #ui: DraftsUI;
  declare groupActions: Action[];
  declare menuSettings: MenuPrompt;

  constructor(actionGroup: ActionGroup | DynamicActionGroup | undefined) {
    this.#ui = new DraftsUI();
    this.groupActions = actionGroup != undefined ? actionGroup.actions : [];
    this.menuSettings = {
      menuTitle: "Select Next Action",
      menuMessage: "Which action would you like to run next?",
      menuItems: this.groupActions.map((action, index) => {
        return {
          type: "button",
          data: { name: this.#cleanActionName(action.name), value: index },
        };
      }),
    };
  }

  static createFromGroup(actionGroupName: string): ActionMenu {
    const actionGroup = ActionGroup.find(actionGroupName);
    if (actionGroup == undefined) {
      const ui = new DraftsUI();
      ui.displayErrorMessage(
        `Action Group '${actionGroupName}' was not found!"`
      );
    }
    return new ActionMenu(actionGroup);
  }

  static createFromList(actionList: string[]): ActionMenu {
    const actionGroup = new DynamicActionGroup(actionList);
    if (actionGroup.missing.length > 0) {
      new DraftsUI().displayWarningMessage(`Actions not found: ${actionGroup.missing.join(", ")}`);
    }
    return new ActionMenu(actionGroup);
  }

  select(): void {
    if (this.groupActions.length == 0) return;

    const linkMenu = this.#ui.buildMenu(this.menuSettings);
    if (linkMenu.show() == false) return;

    this.#queueAction(Number(linkMenu.buttonPressed));
  }

  selectAction(actionName: string): void {
    const index = this.groupActions
      .map((action) => this.#cleanActionName(action.name))
      .indexOf(actionName);
    if (index >= 0) this.#queueAction(index);
  }

  #cleanActionName(name: string): string {
    return name.replace("~", "");
  }

  #queueAction(selectedAction: number): void {
    const action = this.groupActions[selectedAction];
    DraftsRuntime.queueFoundAction(action, draft);
  }
}

class DynamicActionGroup {
  #actions: Action[];
  #missing: string[];

  constructor(actionNames: string[]) {
    this.#missing = actionNames.filter((name) => Action.find(name) == undefined);
    this.#actions = actionNames.map((name) => Action.find(name)).filter((action) => action != undefined);
  }

  get actions(): Action[] {
    return this.#actions;
  }

  get missing(): string[] {
    return this.#missing;
  }
}
