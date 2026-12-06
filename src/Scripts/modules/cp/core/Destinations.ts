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

  select(title: string = "", { message, selected }: DestinationChoice = {}): string | undefined {
    const { menuSettings, menuPicker, errorMessage2 } = JSON.parse(JSON.stringify(this.#settings)) as DestinationSettings;

    menuSettings.menuMessage = message ?? this.#promptMessage(menuSettings.menuMessage, title);
    menuSettings.menuItems.push({
      type: "picker",
      data: { ...menuPicker, columns: [this.keys], selectedRows: this.#selectedRows(selected) },
    });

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

  #promptMessage(message: string, title: string): string {
    return title == "" ? `${message} this post.` : `${message}: ${title}`;
  }

  #selectedRows(destination: string | undefined): number[] | undefined {
    const row = this.keys.indexOf(destination?.toLowerCase() ?? "");
    return row == -1 ? undefined : [row];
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
    const destData = this.#info(destination);
    return {
      covertDoc:
        destData?.statusWhenToConvert?.toLowerCase() == status.toLowerCase(),
      newDocType: destData?.convertTo,
    };
  }
}
