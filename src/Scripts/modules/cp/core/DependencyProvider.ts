type DependencySource = Pick<
  ContentPipeline,
  "ui" | "fs" | "settings" | "text" | "statuses" | "destinations" | "recent" | "db" | "ulysses"
>;

class DependencyProvider {
  #context: DependencySource;
  #tableName: string;
  #defaultTag: string;

  constructor(context: DependencySource, tableName: string, defaultTag: string) {
    this.#context = context;
    this.#tableName = tableName;
    this.#defaultTag = defaultTag;
  }

  get ui(): UIService {
    return this.#context.ui;
  }

  get fileSystem(): PipelineFileSystem {
    return this.#context.fs;
  }

  get settings(): CPSettingsFile {
    return this.#context.settings;
  }

  get textUtilities(): TextService {
    return this.#context.text;
  }

  get tableName(): string {
    return this.#tableName;
  }

  get defaultTag(): string {
    return this.#defaultTag;
  }

  get statuses(): Statuses {
    return this.#context.statuses;
  }

  get destinations(): Destinations {
    return this.#context.destinations;
  }

  get recentRecords(): RecentRecords {
    return this.#context.recent;
  }

  get database(): PipelineDatabase {
    return this.#context.db;
  }

  get ulysses(): UlyssesService {
    return this.#context.ulysses;
  }
}
