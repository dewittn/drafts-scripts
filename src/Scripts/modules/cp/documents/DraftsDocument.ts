require("modules/cp/templates/template_factory.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class DraftsDoc {
  static docIDType: DocIDType = "DraftsID";
  declare ["constructor"]: typeof DraftsDoc;
  #dependencyProvider: DependencyProvider;
  #ui: UIService;
  #settings: DraftsDocSettings;
  #template_factory: TemplateFactory;

  #data: DocumentText = {};
  #docID: string | undefined;
  #record: DocRecord;
  #currentDest: string | undefined;
  #currentStatus: string | undefined;
  #currentTitle: string | undefined;
  #inPipeline: boolean | undefined;
  declare workingDraft: Draft | undefined;

  constructor(dependencyProvider: DependencyProvider, settings: DraftsDocSettings, record: DocRecord = {}) {
    this.#dependencyProvider = dependencyProvider;
    this.#ui = dependencyProvider.ui;
    this.#settings = settings;
    this.#template_factory = new TemplateFactory(dependencyProvider);

    this.#record = record;
    this.workingDraft = this.#findOrCreateWorkingDraft();
  }

  get #statuses(): Statuses {
    return this.#dependencyProvider.statuses;
  }

  get #destinations(): Destinations {
    return this.#dependencyProvider.destinations;
  }

  get #defaultTag(): string {
    return this.#dependencyProvider.defaultTag;
  }

  get id(): string | undefined {
    return this.docID;
  }

  get docID(): string | undefined {
    if (this.#docID == undefined) this.#docID = this.#getIdOfDraft();

    return this.#docID;
  }

  get docIDType(): DocIDType {
    return this.constructor.docIDType;
  }

  get record(): DocRecord {
    return this.#record;
  }

  set record(record: DocRecord | undefined) {
    if (record?.docID == undefined) {
      this.#ui.displayAppMessage("error", "Record does not have an id!", {
        class: "DraftsDocument",
        function: "set record()",
        record: record,
        ...DraftsDoc.#recordShape(record),
      });
      return;
    }

    if (record.docID != this.docID) {
      record.docID = this.docID;
      record.docIDType = this.docIDType;
    }

    this.#record = record;
  }

  get title(): string | undefined {
    if (this.#currentTitle == undefined) {
      this.#currentTitle = this.#getTitleOfDraft();
    }

    return this.#currentTitle;
  }

  get Title(): string | undefined {
    return this.title;
  }

  get scrubbedTitle(): string {
    if (this.#data.scrubbedTitle == undefined) {
      this.#data.scrubbedTitle = this.#destinations.shownTitle(this.destination, this.title ?? "");
    }

    return this.#data.scrubbedTitle;
  }

  get slug(): string {
    if (this.#data.slug == undefined) {
      this.#data.slug = this.record?.Slug || this.#destinations.slugFor(this.destination, this.title ?? "");
    }

    return this.#data.slug;
  }

  get recordID(): RecordID | null | undefined {
    return this?.record?.id;
  }

  get DraftsID(): string | undefined {
    return this.#docID;
  }

  get content(): string | undefined {
    return this.workingDraft?.content;
  }

  get status(): string {
    if (this.#currentStatus == undefined) {
      this.#currentStatus = this.#getStatusOfDraft();
    }

    return this.#currentStatus;
  }

  set status(newStatus: string) {
    const inPipeline = this.inPipeline;
    this.#currentStatus = newStatus;

    if (this.workingDraft == undefined) {
      this.#logMissingDraft("set status");
      return;
    }

    this.#removeStatusTags(this.workingDraft);
    this.workingDraft.addTag(inPipeline ? `${this.#defaultTag}::${newStatus}` : newStatus);
    this.workingDraft.update();
  }

  get statusIsNotSet(): boolean {
    return this.status == "";
  }

  get destination(): string {
    if (this.#currentDest == undefined) {
      this.#currentDest = this.#getDestinationOfDraft();
    }

    return this.#currentDest;
  }

  set destination(newDest: string) {
    if (this.#destinations.isValidKey(newDest) == false) return;

    if (this.workingDraft == undefined) {
      this.#logMissingDraft("set destination");
      return;
    }

    const workingDraft = this.workingDraft;
    this.#destinations.keys.forEach((key) => workingDraft.removeTag(key));
    workingDraft.addTag(newDest);
    workingDraft.update();
    this.#currentDest = newDest;
  }

  get destinationIsNotSet(): boolean {
    return this.destination == "" || this.destination == undefined;
  }

  get destinationName(): string | undefined {
    return this.#destinations.lookupDestinationName(this.destination);
  }

  get inPipeline(): boolean {
    if (this.#inPipeline == undefined) {
      this.#inPipeline = this.#draftIsInPipeline();
    }

    return this.#inPipeline;
  }

  set inPipeline(value: boolean) {
    if (typeof value !== "boolean") return;

    if (this.workingDraft == undefined) {
      this.#logMissingDraft("set inPipeline");
      return;
    }

    if (value) {
      this.workingDraft.removeTag(this.#defaultTag);
      this.workingDraft.removeTag(this.status);
      this.workingDraft.addTag(`${this.#defaultTag}::${this.status}`);
      this.workingDraft.isArchived = true;
      this.workingDraft.update();
    } else {
      this.#leavePipeline(this.workingDraft);
    }
    this.#inPipeline = value;
  }

  open(): void {
    if (this.workingDraft == undefined) {
      return this.#logMissingDraft("open");
    }
    DraftsRuntime.loadWorkspace("default", "Default");
    editor.load(this.workingDraft);
    editor.activate();
  }

  save(): void {
    if (this.workingDraft == undefined) {
      return this.#logMissingDraft("save");
    }
    this.workingDraft.update();
  }

  delete(): void {
    if (this.workingDraft == undefined) {
      return this.#logMissingDraft("delete");
    }
    this.workingDraft.isTrashed = true;
    this.workingDraft.update();
  }

  static #recordShape(record: DocRecord | undefined): ErrorDetails {
    if (record == undefined) return {};
    return { methods: Object.getOwnPropertyNames(record), type: record.constructor.name };
  }

  #leavePipeline(workingDraft: Draft): void {
    const defaultTag = this.#defaultTag;
    const statusList = this.#statuses.statusList;
    const isPipelineTag = (tag: string) =>
      tag == defaultTag || tag.startsWith(`${defaultTag}::`) || statusList.includes(tag);

    workingDraft.tags.filter(isPipelineTag).forEach((tag) => workingDraft.removeTag(tag));
    workingDraft.isArchived = false;
    workingDraft.update();
    this.#currentStatus = "";
  }

  #removeStatusTags(workingDraft: Draft): void {
    const defaultTag = this.#defaultTag;
    this.#statuses.statusList.forEach((status) => {
      workingDraft.removeTag(status);
      workingDraft.removeTag(`${defaultTag}::${status}`);
    });
  }

  #logMissingDraft(action: string): void {
    this.#ui.logError(`[DraftsDoc] Cannot ${action}: workingDraft is undefined`, {
      class: "DraftsDoc",
      action: action,
      docID: this.#record?.docID,
    });
  }

  #findOrCreateWorkingDraft(): Draft | undefined {
    if (this?.record?.docID != undefined) return DraftsRuntime.findDraft(this.record.docID);

    const destination = this.#destinations.select();
    if (destination == undefined) {
      DraftsRuntime.cancel();
      return undefined;
    }
    this.#currentDest = destination;
    if (destination == "") return;

    const templateDraft = this.#template_factory.create({
      destination: destination,
      templateName: this.#destinations.lookupTemplate(destination),
      uiSettings: this.#settings.createNewDraft,
    });

    if (templateDraft == undefined) {
      this.#ui.debugLog("[DraftsDoc] Template creation cancelled or failed");
      return undefined;
    }

    return templateDraft.draft;
  }

  #getIdOfDraft(): string | undefined {
    return this.record?.docID != undefined
      ? this.record.docID
      : this.workingDraft?.uuid;
  }

  #getDestinationOfDraft(): string {
    if (this.workingDraft == undefined) return "";

    const checkDestFunction = (testDraft: Draft) => (dest: string) => {
      return testDraft.hasTag(dest);
    };
    const hasDest = checkDestFunction(this.workingDraft);

    return this.#destinations.getCurrentDestination(hasDest);
  }

  #getStatusOfDraft(): string {
    if (this.workingDraft == undefined) return "";

    const defaultTag = this.#defaultTag;
    const checkStatusFunction = (testDraft: Draft) => (status: string) => {
      return (
        testDraft.hasTag(`${defaultTag}::${status}`) || testDraft.hasTag(status)
      );
    };
    const hasStatus = checkStatusFunction(this.workingDraft);

    return this.#statuses.getCurrentStatus(hasStatus);
  }

  #getTitleOfDraft(): string | undefined {
    if (this.workingDraft == undefined) return undefined;

    return this.record?.Title != undefined
      ? this.record.Title
      : this.workingDraft.displayTitle;
  }

  #draftIsInPipeline(): boolean {
    const workingDraft = this.workingDraft;
    if (workingDraft == undefined) return false;
    return this.#statuses.statusList.some((status) => workingDraft.hasTag(`${this.#defaultTag}::${status}`));
  }
}
