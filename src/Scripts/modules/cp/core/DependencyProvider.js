class DependencyProvider {
  #context;
  #tableName;
  #defaultTag;

  constructor(context, tableName, defaultTag) {
    this.#context = context;
    this.#tableName = tableName;
    this.#defaultTag = defaultTag;
  }

  get ui() {
    return this.#context.ui;
  }

  get fileSystem() {
    return this.#context.fs;
  }

  get settings() {
    return this.#context.settings;
  }

  get textUtilities() {
    return this.#context.text;
  }

  get tableName() {
    return this.#tableName;
  }

  get defaultTag() {
    return this.#defaultTag;
  }

  get statuses() {
    return this.#context.statuses;
  }

  get destinations() {
    return this.#context.destinations;
  }

  get recentRecords() {
    return this.#context.recent;
  }

  get database() {
    return this.#context.db;
  }

  get ulysses() {
    return this.#context.ulysses;
  }
}
