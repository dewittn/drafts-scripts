require("shared/libraries/bear.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class BearDoc {
  static docIDType: DocIDType = "BearID";
  declare ["constructor"]: typeof BearDoc;
  #dependencyProvider: DependencyProvider;
  #ui: UIService;
  #text: TextService;
  #bear: Bear;

  #data: ExternalDocData;
  #stackTrace: ErrorDetails | undefined;
  #inPipeline: boolean | undefined;
  #currentDest: string | undefined;
  #currentStatus: string | undefined;
  #currentTitle: string | undefined;
  #loadFailed = false;
  #errorShown = false;
  declare note: BearNote | undefined;

  constructor(dependencyProvider: DependencyProvider, record: DocRecord = {}) {
    this.#dependencyProvider = dependencyProvider;
    this.#ui = dependencyProvider.ui;
    this.#text = dependencyProvider.textUtilities;
    this.#bear = new Bear();

    this.#data = { record, docID: record.docID };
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

  get stackTrace(): ErrorDetails | undefined {
    return this.#stackTrace;
  }

  get errorShown(): boolean {
    return this.#errorShown;
  }

  get id(): string | undefined {
    return this.#data.docID;
  }

  get docID(): string | undefined {
    return this.#data.docID;
  }

  get docIDType(): DocIDType {
    return this.constructor.docIDType;
  }

  get record(): DocRecord {
    return this.#data.record;
  }

  set record(record: DocRecord | undefined) {
    const errorMessage = "Record does not have an id!";
    if (record?.docID == undefined) {
      this.#ui.displayAppMessage("error", errorMessage, {
        errorMessage: errorMessage,
        class: "BearDoc",
        function: "set record()",
        record: record,
      });
      return;
    }

    if (record.docID != this.docID) {
      record.docID = this.docID;
      record.docIDType = this.docIDType;
    }

    this.#data.record = record;
  }

  get recordID(): RecordID | null | undefined {
    return this.record.id;
  }

  get title(): string | undefined {
    if (this.#currentTitle == undefined) {
      this.#currentTitle = this.#getTitleOfNote();
    }

    return this.#currentTitle;
  }

  get Title(): string | undefined {
    return this.title;
  }

  get scrubbedTitle(): string {
    if (this.#data?.scrubbedTitle == undefined) {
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

  get BearID(): string | undefined {
    return this.#data.docID;
  }

  get content(): string | undefined {
    return this.#data.content;
  }

  set content(newContent: string) {
    this.#data.content = this.#text.convertMarkdown(newContent);
  }

  get status(): string {
    if (this.#currentStatus == undefined) {
      this.#currentStatus = this.#getStatusOfNote();
    }

    return this.#currentStatus;
  }

  set status(newStatus: string) {
    if (newStatus == undefined) return;
    if (this.#currentStatus == undefined) {
      this.#currentStatus = this.#getStatusOfNote();
    }
    if (this.#currentStatus == newStatus) return;

    if (this.docID != undefined) {
      this.#updateTags(this.#currentStatus, newStatus);
    }
    this.#currentStatus = newStatus;
  }

  get statusIsNotSet(): boolean {
    return this.status == "";
  }

  get destination(): string {
    if (this.#currentDest == undefined) {
      this.#currentDest = this.#getDestinationOfNote();
    }

    return this.#currentDest;
  }

  set destination(newDest: string) {
    if (this.#destinations.isValidKey(newDest) == false) return;
    if (this.#currentDest == undefined) this.#currentDest = this.#getDestinationOfNote();
    if (this.#currentDest == newDest) return;

    if (this.docID != undefined) {
      this.#updateTags(this.#currentDest, newDest);
    }
    this.#currentDest = newDest;
  }

  get destinationIsNotSet(): boolean {
    return this.#currentDest == "";
  }

  get destinationName(): string | undefined {
    return this.#destinations.lookupDestinationName(this.destination);
  }

  get inPipeline(): boolean {
    if (this.#inPipeline == undefined) {
      this.#inPipeline = this.#noteIsInPipeline();
    }

    return this.#inPipeline;
  }

  set inPipeline(value: boolean) {
    if (typeof value !== "boolean") return;

    if (value && this.docID != undefined) {
      const currentText = this.note?.text || "";
      const pipelineTag = `#${this.#defaultTag}`;
      if (!currentText.includes(pipelineTag)) {
        this.#bear.addText(this.docID, null, `\n${pipelineTag}`, "append", "no");
      }
    }
    this.#inPipeline = value;
  }

  open(): unknown {
    return this.#bear.open(this.docID);
  }

  save(): boolean {
    if (this.docID != undefined) return false;

    const tags = this.#buildTags();
    const note = this.#bear.create(this.title, this.content, tags);

    if (!(note instanceof BearNote)) {
      this.#stackTrace = {
        class: "BearDoc",
        function: "save()",
        note: note,
        content: this.content,
        tags: tags,
        error: this.#bear.errorMessage,
      };
      this.#errorShown = this.#bear.error;
      return false;
    }

    this.note = note;
    this.#data.docID = note.identifier;
    return true;
  }

  delete(): void {
    this.#bear.trash(this.docID);
  }

  // **************
  // * Private Functions
  // **************
  #loadNote(): BearNote | undefined {
    if (this.note != undefined) return this.note;
    if (this.#loadFailed) return undefined;

    const note = this.#bear.readNote(this.docID);
    if (note instanceof BearNote) {
      this.note = note;
      return note;
    }

    this.#loadFailed = true;
    if (!this.#bear.error && note !== false) this.#reportNoteNotLoaded();
    return undefined;
  }

  #reportNoteNotLoaded(): void {
    this.#ui.displayAppMessage("error", `Bear note ${this.docID} could not be loaded.`, {
      class: "BearDoc",
      function: "#loadNote()",
      docID: this.docID,
    });
    DraftsRuntime.cancel();
  }

  #getTitleOfNote(): string | undefined {
    if (this.record?.Title != undefined) return this.record.Title;

    return this.#loadNote()?.title;
  }

  #getDestinationOfNote(): string {
    if (this.record?.Destination != undefined) return this.record.Destination;
    if (this.docID == undefined) return "";

    const note = this.#loadNote();
    if (note == undefined) return "";

    const checkDestFunction = (testNote: BearNote) => (dest: string) => {
      return testNote.hasTag(dest);
    };

    const hasDest = checkDestFunction(note);

    return this.#destinations.getCurrentDestination(hasDest);
  }

  #getStatusOfNote(): string {
    if (this.record?.Status != undefined) return this.record.Status;
    if (this.docID == undefined) return "";

    const note = this.#loadNote();
    if (note == undefined) return "";

    const checkStatusFunction = (testNote: BearNote) => (status: string) => {
      return testNote.hasTag(status);
    };
    const hasStatus = checkStatusFunction(note);

    return this.#statuses.getCurrentStatus(hasStatus);
  }

  #updateTags(tagToRemove: string | undefined, tagToAdd: string): void {
    if (this.docID == undefined) return;

    if (this.#loadNote() == undefined) return;

    const newTag = tagToAdd.startsWith('#') ? tagToAdd : `#${tagToAdd}`;
    this.#bear.addText(this.docID, null, `\n${newTag}`, "append", "no");
  }

  #buildTags(): string {
    const tags: string[] = [];

    if (this.#defaultTag) tags.push(this.#defaultTag);
    if (this.destination) tags.push(this.destination);
    if (this.status) tags.push(this.status);

    return tags.join(", ");
  }

  #noteIsInPipeline(): boolean {
    if (this.docID == undefined) return false;

    const note = this.#loadNote();
    if (note == undefined) return false;

    return note.hasTag(this.#defaultTag);
  }
}