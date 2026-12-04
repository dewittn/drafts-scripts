type StatusesDependencies = Pick<DependencyProvider, "ui" | "settings">;

class Statuses {
  #ui: UIService;
  #settings: StatusSettings;
  #statusList: string[];

  constructor(dependencyProvider: StatusesDependencies) {
    this.#ui = dependencyProvider.ui;
    this.#settings = dependencyProvider.settings.statuses;
    this.#statusList = this.#settings.statusList;
  }

  get statusList(): string[] {
    return this.#statusList;
  }

  getCurrentStatus(testFunction: (status: string) => boolean): string {
    return this.#statusList.filter((status) => testFunction(status)).toString();
  }

  select(title: string = ""): string | void {
    const { menuSettings, errorMessage } = this.#settings.selectStatus;

    menuSettings.menuMessage = title == ""
      ? `${menuSettings.menuMessage} to work with.`
      : `${menuSettings.menuMessage} for: ${title}`;
    menuSettings.isCancellable = false;
    menuSettings.menuItems = [];

    this.statusList.forEach((status) =>
      menuSettings.menuItems.push({
        type: "button",
        data: {
          name: this.#titleCase(status),
          value: status,
        },
      })
    );

    const choseStatus = this.#ui.buildMenu(menuSettings);

    if (choseStatus.show() == false) {
      return this.#ui.displayAppMessage("error", errorMessage, {
        errorMessage: errorMessage,
        class: "Statuses",
        function: "select",
      });
    }

    return choseStatus.buttonPressed;
  }

  generateStatusMenuItems(currentStatus: string): MenuItem[] {
    const index = this.statusList.findIndex(
      (status) => status == currentStatus,
    );
    return this.statusList
      .slice(index + 1, this.statusList.length)
      .reduce(
        (obj: MenuItem[], status) => [
          ...obj,
          { type: "button", data: { name: status, value: status } },
        ],
        [
          {
            type: "button",
            data: { name: "<< Back", value: "back", isDefault: true },
          },
        ],
      );
  }

  #titleCase(str: string): string {
    str = str.toLowerCase().split(" ");
    for (var i = 0; i < str.length; i++) {
      str[i] = str[i].charAt(0).toUpperCase() + str[i].slice(1);
    }
    return str.join(" ");
  }
}
