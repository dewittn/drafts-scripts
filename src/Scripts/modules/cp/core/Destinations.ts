type DestinationsDependencies = Pick<DependencyProvider, "ui" | "fileSystem" | "tableName" | "settings" | "textUtilities">;

class Destinations {
  #ui: UIService;
  #fs: PipelineFileSystem;
  #text: TextService;
  #table: string;
  #settings: DestinationSettings;
  #data: DestinationsFile;

  constructor(dependencyProvider: DestinationsDependencies) {
    this.#ui = dependencyProvider.ui;
    this.#fs = dependencyProvider.fileSystem;
    this.#table = dependencyProvider.tableName;
    this.#settings = dependencyProvider.settings.destinations;
    this.#text = dependencyProvider.textUtilities;
    this.#data = this.#fs.read(this.#settings.destinationsFile) as DestinationsFile;
  }

  get data(): Record<string, DestinationInfo> {
    return this.#data[this.#table];
  }

  get keys(): string[] {
    return Object.keys(this.data);
  }

  isValidKey(key: string): boolean {
    return this.data[key] != undefined;
  }

  getScrubText(key: string): string | undefined {
    if (this.isValidKey(key) == false) return undefined;
    const text = this.data[key]["scrubText"];
    return this.data[key]["scrubText"];
  }

  getInfoFromKey(key: string): DestinationInfo | { groupID: null } {
    const id = this.data[key];
    return id != undefined ? id : { groupID: null };
  }

  getCurrentDestination(testFunction: (destination: string) => boolean): string {
    return this.keys
      .filter((destination) => testFunction(destination))
      .toString();
  }

  select(title: string = ""): string | void {
    const { menuSettings, menuPicker, errorMessage, errorMessage2 } =
      this.#settings;

    menuSettings.menuMessage = title == ""
      ? `${menuSettings.menuMessage} this post.`
      : `${menuSettings.menuMessage}: ${title}`;
    menuPicker["columns"] = [this.keys];
    menuSettings.menuItems.push({ type: "picker", data: menuPicker });

    const choseDestination = this.#ui.buildMenu(menuSettings);

    if (choseDestination.show() == false) {
      return this.#ui.displayAppMessage("error", errorMessage);
    }
    const selectedDestination = choseDestination.fieldValues[menuPicker.name];

    if (selectedDestination == undefined) {
      return this.#ui.displayAppMessage("error", errorMessage2, {
        errorMessage: errorMessage2,
        class: "Destinations",
        function: "select()",
        menuSettings: menuSettings,
        fieldValues: choseDestination.fieldValues,
        selectedDestination: selectedDestination,
      });
    }

    return this.keys[selectedDestination];
  }

  lookupAction(destination: string): string | undefined {
    return this.data[destination]?.draftAction;
  }

  lookupTemplate(destination: string): string | undefined {
    return this.data[destination]?.template;
  }

  lookupGroupID(destination: string): string | undefined {
    return this.data[destination]?.groupID;
  }

  lookupDestinationName(destination: string): string | void {
    const errorMessage = "Destination not found!";
    const destData = this.data[destination.toLowerCase()];
    if (destData == undefined) {
      return this.#ui.displayAppMessage("error", errorMessage, {
        errorMessage: errorMessage,
        class: "Destinations",
        function: "lookupDestinationName",
        destination: destination,
        data: this.data,
        destData: destData,
      });
    }

    return destData?.destinationName != undefined
      ? destData.destinationName
      : this.#text.titleCase(destination);
  }

  lookupDocConvertionData(destination: string, status: string = ""): { covertDoc: boolean; newDocType: ConversionTarget | undefined } {
    const destData = this.data[destination];
    return {
      covertDoc:
        destData?.statusWhenToConvert?.toLowerCase() == status.toLowerCase(),
      newDocType: destData?.convertTo,
    };
  }
}
