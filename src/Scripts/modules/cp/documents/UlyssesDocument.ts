require("shared/libraries/ulysses-v2.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class UlyssesDoc {
  static docIDType: DocIDType = "UlyssesID";
  declare ["constructor"]: typeof UlyssesDoc;
  #dependencyProvider: DependencyProvider;
  #ui: UIService;
  #text: TextService;
  #ulysses: UlyssesService;
  #settings: UlyssesDocSettings;

  #data: ExternalDocData;
  #stackTrace: ErrorDetails | undefined;
  #inPipeline: boolean | undefined;
  #currentDest: string | undefined;
  #currentStatus: string | undefined;
  #currentTitle: string | undefined;
  #loadFailed = false;
  #errorShown = false;
  declare sheet: UlyssesSheet | UlyssesReply | undefined;

  constructor(dependencyProvider: DependencyProvider, settings: UlyssesDocSettings, record: DocRecord = {}) {
    this.#dependencyProvider = dependencyProvider;
    this.#ui = dependencyProvider.ui;
    this.#text = dependencyProvider.textUtilities;
    this.#settings = settings;
    this.#ulysses = dependencyProvider.ulysses;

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
        class: "UlyssesDoc",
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
      this.#currentTitle = this.#getTitleOfSheet();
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

  get UlyssesID(): string | undefined {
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
      this.#currentStatus = this.#getStatusOfSheet();
    }

    return this.#currentStatus;
  }

  set status(newStatus: string) {
    if (newStatus == undefined) return;
    if (this.#currentStatus == undefined) {
      this.#currentStatus = this.#getStatusOfSheet();
    }
    if (this.#currentStatus == newStatus) return;

    if (this.docID != undefined) {
      this.#updateKeywords(this.#currentStatus, newStatus);
    }
    this.#currentStatus = newStatus;
  }

  get statusIsNotSet(): boolean {
    return this.status == "";
  }

  get destination(): string {
    if (this.#currentDest == undefined) {
      this.#currentDest = this.#getDestinationOfSheet();
    }

    return this.#currentDest;
  }

  set destination(newDest: string) {
    if (this.#destinations.isValidKey(newDest) == false) return;
    if (this.#currentDest == undefined) this.#currentDest = this.#getDestinationOfSheet();
    if (this.#currentDest == newDest) return;

    if (this.docID != undefined) {
      this.#updateKeywords(this.#currentDest, newDest);
    }
    this.#currentDest = newDest;
  }

  get destinationIsNotSet(): boolean {
    return this.destination == "";
  }

  get destinationName(): string | undefined {
    return this.#destinations.lookupDestinationName(this.destination);
  }

  get inPipeline(): boolean {
    if (this.#inPipeline == undefined) {
      this.#inPipeline = this.#sheetIsInPipeline();
    }

    return this.#inPipeline;
  }

  set inPipeline(value: boolean) {
    if (typeof value !== "boolean") return;

    if (value) this.#withDocID((docID) => this.#ulysses.attachKeywords(docID, this.#defaultTag));
    if (value == false) this.#leavePipeline();
    this.#inPipeline = value;
  }

  open(): boolean {
    return this.#withDocID((docID) => this.#ulysses.open(docID)) ?? false;
  }

  save(): boolean {
    if (this.docID != undefined) return false;
    const { content, destination } = this;
    const groupID = this.#destinations.lookupGroupID(destination);
    if (!content) return this.#reportNotSaved(`The document for "${destination}" has no text to send to Ulysses.`, groupID);
    if (groupID == undefined) return this.#reportNotSaved(`Destination "${destination}" has no Ulysses group ID.`, groupID);

    this.sheet = this.#ulysses.newSheet(content, groupID);
    if (!(this.sheet instanceof UlyssesSheet)) {
      this.#stackTrace = {
        class: "UlyssesDoc",
        function: "save()",
        sheet: this.sheet,
        content: this.content,
        groupID: groupID,
      };
      this.#errorShown = this.#ulysses.error;
      return false;
    }

    const docID = this.sheet.identifier;
    this.#data.docID = docID;

    this.#ulysses.attachKeywords(
      docID,
      `${this.#defaultTag}, ${this.destination}, ${this.status}`,
    );
    this.attachDefaultNotes();
    return true;
  }

  delete(): void {
    this.#withDocID((docID) => this.#ulysses.trash(docID));
  }

  attachDefaultNotes(): void {
    const {
      excerptText,
      draftsCallbackData: cbData,
      pipelineLinks,
    } = this.#settings;
    const sheet = this.sheet;
    const docID = this.docID;
    if (docID == undefined || !(sheet instanceof UlyssesSheet)) return;

    sheet.notes.forEach((note: unknown) => {
      this.#ulysses.removeNote(docID, 0);
      DraftsRuntime.sleep(1);
    });

    if (excerptText != undefined) {
      this.#ulysses.attachNote(docID, excerptText);
    }

    if (pipelineLinks != undefined) {
      const markdownNote = pipelineLinks
        .map(
          (link) =>
            `[${link.linkText}](${cbData.baseURL}${cbData.runActionParams}${link.actionName}${cbData.uuidParams}${docID})`,
        )
        .join("\n");
      this.#ulysses.attachNote(docID, markdownNote);
    }

    sheet.notes.forEach((note: string) => {
      this.#ulysses.attachNote(docID, note);
      DraftsRuntime.sleep(1);
    });
  }

  // **************
  // * Private Functions
  // **************
  #loadSheet(): UlyssesSheet | undefined {
    if (this.sheet instanceof UlyssesSheet) return this.sheet;
    if (this.#loadFailed) return undefined;

    this.sheet = this.#withDocID((docID) => this.#ulysses.readSheet(docID));
    if (this.sheet instanceof UlyssesSheet) return this.sheet;

    this.#loadFailed = true;
    this.#errorShown = true;
    if (!this.#ulysses.error) this.#reportSheetNotLoaded();
    return undefined;
  }

  #reportNotSaved(message: string, groupID: string | undefined): false {
    this.#stackTrace = {
      class: "UlyssesDoc",
      function: "save()",
      destination: this.destination,
      groupID,
    };
    this.#ui.displayAppMessage("error", message, this.#stackTrace);
    DraftsRuntime.cancel();
    this.#errorShown = true;
    return false;
  }

  #reportSheetNotLoaded(): void {
    this.#ui.displayAppMessage("error", `Ulysses sheet ${this.docID} could not be loaded.`, {
      class: "UlyssesDoc",
      function: "#loadSheet()",
      docID: this.docID,
    });
    DraftsRuntime.cancel();
  }

  #getTitleOfSheet(): string | undefined {
    if (this.record?.Title != undefined) return this.record.Title;

    return this.#loadSheet()?.title;
  }

  #getDestinationOfSheet(): string {
    if (this.record?.Destination != undefined) return this.record.Destination;
    if (this.docID == undefined) return "";

    const sheet = this.#loadSheet();
    if (sheet == undefined) return "";

    const checkDestFunction = (testSheet: UlyssesSheet) => (dest: string) => {
      return testSheet.hasKeyword(dest);
    };

    const hasDest = checkDestFunction(sheet);

    return this.#destinations.getCurrentDestination(hasDest);
  }

  #getStatusOfSheet(): string {
    if (this.record?.Status != undefined) return this.record.Status;
    if (this.docID == undefined) return "";

    const sheet = this.#loadSheet();
    if (sheet == undefined) return "";
    const checkStatusFunction = (testSheet: UlyssesSheet) => (status: string) => {
      return testSheet.hasKeyword(status);
    };
    const hasStatus = checkStatusFunction(sheet);

    return this.#statuses.getCurrentStatus(hasStatus);
  }

  #updateKeywords(keywordToRemove: string, keywordToAdd: string): void {
    this.#withDocID((docID) => {
      if (keywordToRemove != "") this.#removeKeywordsThenWait(docID, keywordToRemove);
      this.#ulysses.attachKeywords(docID, keywordToAdd);
    });
  }

  #removeKeywordsThenWait(docID: string, keywords: string): void {
    this.#ulysses.removeKeywords(docID, keywords);
    DraftsRuntime.sleep(1);
  }

  #withDocID<T>(call: (docID: string) => T): T | undefined {
    const docID = this.docID;
    if (docID == undefined) return undefined;
    return call(docID);
  }

  #leavePipeline(): void {
    const keywords = [this.#defaultTag, this.status].filter((keyword) => keyword);
    this.#withDocID((docID) => this.#ulysses.removeKeywords(docID, keywords.join(",")));
    this.#currentStatus = "";
  }

  #sheetIsInPipeline(): boolean {
    const sheet = this.#loadSheet();
    if (sheet == undefined) return false;

    return sheet.keywords.includes(this.#defaultTag);
  }
}
