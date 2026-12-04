class BaseManager {
  #context: ManagerContext;
  #dependencyProvider: DependencyProvider;

  constructor(context: ManagerContext) {
    this.#context = context;
    this.#dependencyProvider = context.dependencyProvider;
  }

  get ui(): UIService {
    return this.#dependencyProvider.ui;
  }

  get settings(): CPSettingsFile {
    return this.#dependencyProvider.settings;
  }

  get db(): PipelineDatabase {
    return this.#context.database;
  }

  get fs(): PipelineFileSystem {
    return this.#dependencyProvider.fileSystem;
  }

  get text(): TextService {
    return this.#dependencyProvider.textUtilities;
  }

  get statuses(): Statuses {
    return this.#context.statuses;
  }

  get destinations(): Destinations {
    return this.#context.destinations;
  }

  get recent(): RecentRecords {
    return this.#context.recentRecords;
  }

  get documentFactory(): DocumentFactory {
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

  throwDBError(parentFunction: string): void {
    this.db.stackTrace["parentFunction"] = parentFunction;
    this.ui.displayAppMessage("error", "Database Error!", this.db.stackTrace);
  }
}
