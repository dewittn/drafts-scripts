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

  shownTitle(key: string, title: string): string {
    if (this.#info(key)?.keepPrefixInTitle == true) return title;

    return this.#titleWithoutPrefix(key, title);
  }

  slugFor(key: string, title: string): string {
    return this.#text.convertTitleToSlug(this.#titleWithoutPrefix(key, title));
  }

  #titleWithoutPrefix(key: string, title: string): string {
    return this.#text.scrubTitle(title, this.#info(key)?.scrubText);
  }

  #info(key: string): DestinationInfo | undefined {
    return this.data[key.toLowerCase()];
  }

  getCurrentDestination(testFunction: (destination: string) => boolean): string {
    return this.keys
      .filter((destination) => testFunction(destination))
      .toString();
  }

  select(title: string = ""): string | undefined {
    const { menuSettings, menuPicker, errorMessage2 } =
      this.#settings;

    menuSettings.menuMessage = title == ""
      ? `${menuSettings.menuMessage} this post.`
      : `${menuSettings.menuMessage}: ${title}`;
    menuPicker["columns"] = [this.keys];
    menuSettings.menuItems.push({ type: "picker", data: menuPicker });

    const choseDestination = this.#ui.buildMenu(menuSettings);

    if (choseDestination.show() == false) return undefined;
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

  lookupTemplate(destination: string): string | undefined {
    return this.data[destination]?.template;
  }

  lookupGroupID(destination: string): string | undefined {
    return this.data[destination]?.groupID;
  }

  lookupDestinationName(destination: string): string | undefined {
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
