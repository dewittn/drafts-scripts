class BaseManager {
  #context: ManagerContext;
  #dependencyProvider: ManagerDependencies;

  constructor(context: ManagerContext) {
    this.#context = context;
    this.#dependencyProvider = context.dependencyProvider;
  }

  get ui(): ManagerUI {
    return this.#dependencyProvider.ui;
  }

  get settings(): ManagerSettings {
    return this.#dependencyProvider.settings;
  }

  get db(): ManagerDatabase {
    return this.#context.database;
  }

  get fs(): PipelineFileSystem {
    return this.#dependencyProvider.fileSystem;
  }

  get text(): TextService {
    return this.#dependencyProvider.textUtilities;
  }

  get statuses(): ManagerStatuses {
    return this.#context.statuses;
  }

  get destinations(): ManagerDestinations {
    return this.#context.destinations;
  }

  get recent(): ManagerRecentRecords {
    return this.#context.recentRecords;
  }

  get documentFactory(): ManagerDocumentFactory {
    return this.#context.documentFactory;
  }

  get activeDoc(): ActiveDoc {
    return this.#context.activeDoc;
  }

  set activeDoc(doc: ActiveDoc) {
    this.#context.setActiveDoc(doc);
  }

  displayAppMessage(type: AppMessageType, message: string, data: ErrorDetails = {}): void {
    return this.ui.displayAppMessage(type, message, data);
  }

  restoreMissingDestination(doc: ManagedDoc, record: PipelineRecord, message: string): boolean {
    if (!doc.destinationIsNotSet) return true;

    const destination = this.destinations.select("", { message, selected: record.Destination });
    if (destination == undefined) return false;

    doc.destination = destination;
    return true;
  }

  throwDBError(parentFunction: string): void {
    if (this.db.errorShown) return;
    this.ui.displayAppMessage("error", "Database Error!", { ...this.db.stackTrace, parentFunction });
  }
}
