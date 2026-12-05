require("modules/cp/templates/template_factory.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class DraftsDoc {
  static docIDType: DocIDType = "DraftsID";
  declare ["constructor"]: typeof DraftsDoc;
  #dependencyProvider: DependencyProvider;
  #ui: UIService;
  #text: TextService;
  #settings: DraftsDocSettings;
  #template_factory: TemplateFactory;

  #data: DocumentText = {};
  #docID: string | undefined;
  #record: DocRecord;
  #currentDest: string | void | undefined;
  #currentStatus: string | undefined;
  #currentTitle: string | undefined;
  #inPipeline: boolean | undefined;
  declare workingDraft: Draft | undefined;

  constructor(dependencyProvider: DependencyProvider, settings: DraftsDocSettings, record: DocRecord = {}) {
    this.#dependencyProvider = dependencyProvider;
    this.#ui = dependencyProvider.ui;
    this.#text = dependencyProvider.textUtilities;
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

  get scrubedTitle(): string {
    if (this.#data.scrubedTitle == undefined) {
      this.#data.scrubedTitle = this.#getScrubedTitleOfDraft();
    }

    return this.#data.scrubedTitle;
  }

  get slug(): string {
    if (this.#data.slug == undefined) {
      this.#data.slug = this.#text.convertTitleToSlug(this.scrubedTitle);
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

  get status(): string | undefined {
    if (this.#currentStatus == undefined) {
      this.#currentStatus = this.#getStatusOfDraft();
    }

    return this.#currentStatus;
  }

  set status(newStatus: string) {
    this.#currentStatus = newStatus;

    if (this.workingDraft == undefined) {
      this.#logMissingDraft("set status");
      return;
    }

    if (this.inPipeline) newStatus = `${this.#defaultTag}::${newStatus}`;
    this.workingDraft.addTag(newStatus);
    this.workingDraft.update();
  }

  get statusIsNotSet(): boolean {
    return this.status == "";
  }

  get destination(): string | void {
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

    this.workingDraft.addTag(newDest);
    this.workingDraft.update();
    this.#currentDest = newDest;
  }

  get destinationIsNotSet(): boolean {
    return this.destination == "" || this.destination == undefined;
  }

  get destinationName(): string | void {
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
    this.#currentDest = destination;
    if (destination == undefined) {
      DraftsRuntime.cancel();
      return undefined;
    }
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

  #getDestinationOfDraft(): string | undefined {
    if (this.workingDraft == undefined) return undefined;

    const checkDestFunction = (testDraft: Draft) => (dest: string) => {
      return testDraft.hasTag(dest);
    };
    const hasDest = checkDestFunction(this.workingDraft);

    return this.#destinations.getCurrentDestination(hasDest);
  }

  #getStatusOfDraft(): string | undefined {
    if (this.workingDraft == undefined) return undefined;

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

  #getScrubedTitleOfDraft(): string {
    const scrubText = this.#destinations.getScrubText(this.destination);
    return this.#text.scrubTitle(this.title, scrubText);
  }

  #draftIsInPipeline(): boolean {
    if (this.workingDraft == undefined) return false;
    return this.workingDraft.hasTag(`${this.#defaultTag}::${this.status}`);
  }
}
