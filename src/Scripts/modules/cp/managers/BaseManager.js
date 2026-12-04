class BaseManager {
  #context;
  #dependencyProvider;

  constructor(context) {
    this.#context = context;
    this.#dependencyProvider = context.dependencyProvider;
  }

  get ui() {
    return this.#dependencyProvider.ui;
  }

  get settings() {
    return this.#dependencyProvider.settings;
  }

  get db() {
    return this.#context.database;
  }

  get fs() {
    return this.#dependencyProvider.fileSystem;
  }

  get text() {
    return this.#dependencyProvider.textUtilities;
  }

  get statuses() {
    return this.#context.statuses;
  }

  get destinations() {
    return this.#context.destinations;
  }

  get recent() {
    return this.#context.recentRecords;
  }

  get documentFactory() {
    return this.#context.documentFactory;
  }

  get activeDoc() {
    return this.#context.activeDoc;
  }

  set activeDoc(doc) {
    this.#context.setActiveDoc(doc);
  }

  displayAppMessage(type, message, data = {}) {
    return this.ui.displayAppMessage(type, message, data);
  }

  throwDBError(parentFunction) {
    this.db.stackTrace["parentFunction"] = parentFunction;
    this.ui.displayAppMessage("error", "Database Error!", this.db.stackTrace);
  }
}
