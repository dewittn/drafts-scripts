if (typeof DependencyProvider == "undefined") require("modules/cp/core/DependencyProvider.js");
if (typeof Statuses == "undefined") require("modules/cp/core/Statuses.js");
if (typeof Destinations == "undefined") require("modules/cp/core/Destinations.js");
if (typeof RecentRecords == "undefined") require("modules/cp/core/RecentRecords.js");
if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
if (typeof CloudFS == "undefined") require("modules/cp/filesystems/CloudFS.js");
if (typeof NocoController == "undefined") require("modules/cp/databases/NocoDB.js");
if (typeof DocumentFactory == "undefined") require("modules/cp/documents/DocumentFactory.js");
if (typeof TemplateFactory == "undefined") require("modules/cp/templates/template_factory.js");
if (typeof ServiceContainer == "undefined") require("shared/core/ServiceContainer.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

if (typeof BaseManager == "undefined") require("modules/cp/managers/BaseManager.js");
if (typeof DocumentManager == "undefined") require("modules/cp/managers/DocumentManager.js");
if (typeof PipelineManager == "undefined") require("modules/cp/managers/PipelineManager.js");
if (typeof StatusManager == "undefined") require("modules/cp/managers/StatusManager.js");
if (typeof MenuOrchestrator == "undefined") require("modules/cp/managers/MenuOrchestrator.js");
if (typeof NavigationManager == "undefined") require("modules/cp/managers/NavigationManager.js");

class ContentPipeline {
  static basePath = "/Library/Data/cp/";
  static settingsFile = "cp/settings.json";
  declare ["constructor"]: typeof ContentPipeline;
  static #stepCalls: Record<PipelineStep, (pipeline: ContentPipeline) => unknown> = {
    welcome: (pipeline) => pipeline.welcome(),
    openDoc: (pipeline) => pipeline.openDoc(),
    modifyActiveDoc: (pipeline) => pipeline.modifyActiveDoc(),
    deleteContent: (pipeline) => pipeline.deleteContent(),
    useCurrentDraft: (pipeline) => pipeline.useCurrentDraft(),
    addContent: (pipeline) => pipeline.addContent(),
    selectDocByStatus: (pipeline) => pipeline.selectDocByStatus(),
    createNewDoc: (pipeline) => pipeline.createNewDoc(),
    addDocToPipeline: (pipeline) => pipeline.addDocToPipeline(),
    addSheetToPipeline: (pipeline) => pipeline.addDocToPipeline("UlyssesID"),
    updateStatusOfDoc: (pipeline) => pipeline.updateStatusOfDoc(),
    convertDraft: (pipeline) => pipeline.convertDraft(),
  };

  static isMenuStep(name: string): name is PipelineStep {
    return Object.hasOwn(ContentPipeline.#stepCalls, name);
  }

  #fs: PipelineFileSystem | undefined;
  #ui: UIService | undefined;
  #db: PipelineDatabase | undefined;
  #text: TextService | undefined;
  #ulysses: UlyssesService | undefined;
  #recent: RecentRecords | undefined;
  #statuses: Statuses | undefined;
  #settings: CPSettingsFile | undefined;
  #tableName: string;
  #activeDoc: ActiveDoc;
  #destinations: Destinations | undefined;
  #document_factory: DocumentFactory | undefined;
  #services: ServiceContainer;
  #dependencyProvider: DependencyProvider;
  #debug = false;

  #documentManager: DocumentManager | undefined;
  #pipelineManager: PipelineManager | undefined;
  #statusManager: StatusManager | undefined;
  #menuOrchestrator: MenuOrchestrator | undefined;
  #navigationManager: NavigationManager | undefined;

  constructor(table: string = "Content") {
    this.#tableName = table;
    this.#services = ServiceContainer.getInstance();
    this.#activeDoc = null;

    this.#registerServices(table);

    const settingsDefaultTag = this.settings.defaultTag;
    if (settingsDefaultTag == undefined) {
      throw new Error(
        `[ContentPipeline] defaultTag not found in settings. Run "bun run sync" to generate settings.json.`
      );
    }
    const defaultTag = typeof settingsDefaultTag === 'string'
      ? settingsDefaultTag
      : settingsDefaultTag[this.#tableName];

    this.#dependencyProvider = new DependencyProvider(
      this,
      this.#tableName,
      defaultTag,
    );

    this.#loadWorkspace();
  }

  #registerServices(table: string) {
    if (!this.#services.has("cpSettings")) {
      this.#services.register("cpSettings", (): CPSettingsFile => {
        if (typeof Settings == "undefined") {
          require("modules/cp/filesystems/CloudFS.js");
        }
        return new Settings(this.settingsFile) as CPSettingsFile;
      });
    }

    if (!this.#services.has("cpFileSystem")) {
      this.#services.register("cpFileSystem", (): PipelineFileSystem => {
        if (typeof CloudFS == "undefined") {
          require("modules/cp/filesystems/CloudFS.js");
        }
        return new CloudFS(this.basePath);
      });
    }

    if (!this.#services.has("cpUI")) {
      this.#services.register("cpUI", (c): UIService => {
        if (typeof DraftsUI == "undefined") {
          require("shared/libraries/DraftsUI.js");
        }
        const settings = c.get("cpSettings");
        return new DraftsUI(settings.ui);
      });
    }

    if (!this.#services.has("textUtilities")) {
      this.#services.register("textUtilities", (): TextService => {
        if (typeof TextUtilities == "undefined") {
          require("modules/cp/utils/TextUtilities.js");
        }
        return new TextUtilities();
      });
    }

    if (!this.#services.has("ulysses")) {
      this.#services.register("ulysses", (): UlyssesService => {
        if (typeof Ulysses == "undefined") {
          require("shared/libraries/ulysses-v2.js");
        }
        return new Ulysses();
      });
    }
  }

  get settings(): CPSettingsFile {
    if (!this.#settings) {
      this.#settings = this.#services.get("cpSettings");
    }
    return this.#settings;
  }

  get fs(): PipelineFileSystem {
    if (!this.#fs) {
      this.#fs = this.#services.get("cpFileSystem");
    }
    return this.#fs;
  }

  get ui(): UIService {
    if (!this.#ui) {
      this.#ui = this.#services.get("cpUI");
    }
    return this.#ui;
  }

  get text(): TextService {
    if (!this.#text) {
      this.#text = this.#services.get("textUtilities");
    }
    return this.#text;
  }

  get ulysses(): UlyssesService {
    if (!this.#ulysses) {
      this.#ulysses = this.#services.get("ulysses");
    }
    return this.#ulysses;
  }

  get statuses(): Statuses {
    if (!this.#statuses) {
      if (typeof Statuses == "undefined") {
        require("modules/cp/core/Statuses.js");
      }
      this.#statuses = new Statuses(this.#dependencyProvider);
    }
    return this.#statuses;
  }

  get destinations(): Destinations {
    if (!this.#destinations) {
      if (typeof Destinations == "undefined") {
        require("modules/cp/core/Destinations.js");
      }
      this.#destinations = new Destinations(this.#dependencyProvider);
    }
    return this.#destinations;
  }

  get recent(): RecentRecords {
    if (!this.#recent) {
      if (typeof RecentRecords == "undefined") {
        require("modules/cp/core/RecentRecords.js");
      }
      this.#recent = new RecentRecords(this.#dependencyProvider);
    }
    return this.#recent;
  }

  get db(): PipelineDatabase {
    if (!this.#db) {
      if (this.#services.has('cpDatabase')) {
        this.#db = this.#services.get('cpDatabase');
      } else {
        if (typeof NocoController == "undefined") {
          require("modules/cp/databases/NocoDB.js");
        }
        this.#db = new NocoController(this.#dependencyProvider);
      }
    }
    return this.#db;
  }

  get document_factory(): DocumentFactory {
    if (!this.#document_factory) {
      if (typeof DocumentFactory == "undefined") {
        require("modules/cp/documents/DocumentFactory.js");
      }
      this.#document_factory = new DocumentFactory(this.#dependencyProvider);
    }
    return this.#document_factory;
  }

  get documentFactory(): DocumentFactory {
    return this.document_factory;
  }

  get #documents(): DocumentManager {
    if (!this.#documentManager) {
      this.#documentManager = new DocumentManager(this.#getManagerContext());
    }
    return this.#documentManager;
  }

  get #pipeline(): PipelineManager {
    if (!this.#pipelineManager) {
      this.#pipelineManager = new PipelineManager(this.#getManagerContext());
    }
    return this.#pipelineManager;
  }

  get #status(): StatusManager {
    if (!this.#statusManager) {
      this.#statusManager = new StatusManager(this.#getManagerContext());
    }
    return this.#statusManager;
  }

  get #menus(): MenuOrchestrator {
    if (!this.#menuOrchestrator) {
      this.#menuOrchestrator = new MenuOrchestrator(this.#getManagerContext());
    }
    return this.#menuOrchestrator;
  }

  get #navigation(): NavigationManager {
    if (!this.#navigationManager) {
      this.#navigationManager = new NavigationManager(
        this.#getManagerContext(),
      );
    }
    return this.#navigationManager;
  }

  #getManagerContext(): ManagerContext {
    const pipeline = this;
    return {
      dependencyProvider: this.#dependencyProvider,
      get activeDoc() { return pipeline.#activeDoc; },
      setActiveDoc: (doc: ActiveDoc) => {
        this.#activeDoc = doc;
      },
      database: this.db,
      statuses: this.statuses,
      destinations: this.destinations,
      recentRecords: this.recent,
      documentFactory: this.document_factory,
    };
  }

  // **************
  // * Getter and Setter functions
  // **************
  get debug(): boolean {
    return this.#debug;
  }

  set debug(value: boolean) {
    this.#debug = value;
    this.db.debug = value;
    this.ui.debug = value;
    this.ulysses.debug = value;
  }

  get tableName(): string {
    return this.#tableName;
  }

  get settingsFile(): string {
    return this.constructor.settingsFile;
  }

  get dirPrefix(): string {
    return this.settings.dirPrefix;
  }

  get basePath(): string {
    return this.constructor.basePath;
  }

  get databaseError(): boolean {
    return this.db.databaseError;
  }

  get activeDocInPipeline(): boolean {
    return this.db.docIsInPipeline(this.#activeDoc);
  }

  get activeDocIsUndefined(): boolean {
    return this.#activeDoc == undefined;
  }

  get recentRecordsUpdated(): boolean {
    return this.recent.save(this.#activeDoc);
  }

  // **************
  // * Welcome
  // **************
  welcome() {
    const nextFunction = this.#menus.showWelcome();
    this.#functionToRunNext(nextFunction);
  }

  // **************
  // * openDoc()
  // **************
  openDoc(docID?: string, docIDType?: DocIDType) {
    return this.#documents.open(docID, docIDType);
  }

  // **************
  // * useCurrentDraft()
  // **************
  useCurrentDraft() {
    const nextFunction = this.#menus.showCurrentDraftMenu();
    this.#functionToRunNext(nextFunction);
  }

  // **************
  // * addContent()
  // *
  // **************
  addContent() {
    const nextFunction = this.#menus.showAddContentMenu();
    this.#functionToRunNext(nextFunction);
  }

  // **************
  // * deleteContent()
  // **************
  deleteContent() {
    return this.#documents.delete();
  }

  // **************
  // * createNewDoc()
  // **************
  createNewDoc() {
    this.#activeDoc = this.#documents.create();
    if (this.#activeDoc == undefined) return DraftsRuntime.cancel();
    this.addDocToPipeline();
    this.#activeDoc.open();
  }

  // **************
  // * selectDocByStatus()
  // **************
  selectDocByStatus() {
    const nextFunction = this.#menus.showDocumentsByStatus();
    this.#functionToRunNext(nextFunction);
  }

  // **************
  // * modifyActiveDoc()
  // **************
  modifyActiveDoc(docIDType?: DocIDType, docID?: string) {
    const nextFunction = this.#documents.modify(docIDType, docID);
    this.#functionToRunNext(nextFunction);
  }

  // **************
  // * addDocToPipeline()
  // **************
  addDocToPipeline(docIDType?: DocIDType, docID: string | undefined = undefined) {
    return this.#pipeline.addDocument(docIDType, docID);
  }

  // **************
  // * convertDraft()
  // **************
  convertDraft(uuid: string = draft.uuid) {
    return this.#pipeline.convertDraft(uuid);
  }

  // **************
  // * updateStatusOfDoc()
  // **************
  updateStatusOfDoc(docID?: string, docIDType?: DocIDType): StatusUpdateResult {
    const result = this.#status.updateStatus(docID, docIDType);

    if (result && typeof result === "object" && result.action) {
      switch (result.action) {
        case "addToPipeline":
          if (this.addDocToPipeline() !== true) return;
          if (this.#activeDoc?.inPipeline !== true) return;
          return this.updateStatusOfDoc(docID, docIDType);

        case "convertDoc":
          this.#pipeline.convertDraft();
          break;

        case "back":
          return this.#functionToRunNext("modifyActiveDoc");
      }
    }

    return result;
  }

  // **************
  // * syncStatusOfSheet()
  // **************
  syncStatusOfSheet(targetId: string) {
    return this.#status.syncStatusFromDatabase(targetId);
  }

  // **************
  // * getPublishedPostURL()
  // **************
  getPublishedPostURL(year: number | string = new Date().getFullYear()): string | void {
    const result = this.#navigation.getPublishedPostURL(year);
    if (typeof result === "object") return this.getPublishedPostURL(result.year);

    return result;
  }

  // **************
  // * Private Functions
  // **************
  #functionToRunNext(name: string | void): void {
    if (name == "canceled" || name == undefined) return DraftsRuntime.cancel();

    const route = this.#navigation.routeToFunction(name);
    if (route == undefined) return;
    if (!ContentPipeline.isMenuStep(route.action)) return this.#reportUnknownStep(route.action);
    ContentPipeline.#stepCalls[route.action](this);
  }

  #reportUnknownStep(name: string): void {
    this.ui.displayErrorMessage(`The menu settings name a step that does not exist: "${name}".`, {
      class: "ContentPipeline",
      function: "#functionToRunNext()",
      step: name,
      settingsFile: this.settingsFile,
    });
  }

  #loadWorkspace() {
    const { defaultWorkspace } = this.settings;
    DraftsRuntime.loadWorkspace(defaultWorkspace);
  }
}
