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

  select(title: string = ""): string | undefined {
    const { menuSettings } = this.#settings.selectStatus;

    menuSettings.menuMessage = title == ""
      ? `${menuSettings.menuMessage} to work with.`
      : `${menuSettings.menuMessage} for: ${title}`;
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

    const chooseStatus = this.#ui.buildMenu(menuSettings);

    if (chooseStatus.show() == false) return undefined;

    return chooseStatus.buttonPressed;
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
    return str
      .toLowerCase()
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  }

}
