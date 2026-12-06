if (typeof UIUtilities == "undefined") require("shared/libraries/UIUtilities.js");

type MockPromptAnswer = {
  shown?: boolean;
  button?: string;
  fieldValues?: Record<string, any>;
};

type MockUIOptions = {
  answers?: MockPromptAnswer[];
  answersByTitle?: Record<string, MockPromptAnswer>;
  settings?: Record<string, any>;
};

class MockUI implements UIService {
  #answers: MockPromptAnswer[];
  #answersByTitle: Record<string, MockPromptAnswer>;
  #settings: Record<string, any>;
  declare debug: boolean;
  declare utilities: UIUtilities;
  declare menus: MenuPrompt[];
  declare yesNos: YesNoSettings[];
  declare pages: PromptText[];
  declare inserted: string[];
  declare allMessages: [AppMessageType, string][];
  declare cancels: number;

  constructor({ answers = [], answersByTitle = {}, settings = {} }: MockUIOptions = {}) {
    this.#answers = [...answers];
    this.#answersByTitle = answersByTitle;
    this.#settings = JSON.parse(JSON.stringify(settings));
    this.debug = false;
    this.utilities = new UIUtilities();
    this.menus = [];
    this.yesNos = [];
    this.pages = [];
    this.inserted = [];
    this.allMessages = [];
    this.cancels = 0;
  }

  get draftLogUUID(): string | undefined {
    return undefined;
  }

  messages(type: AppMessageType): string[] {
    return this.allMessages.filter(([shownType]) => shownType == type).map(([, message]) => message);
  }

  settings(fnName: string): any {
    return this.#settings[fnName];
  }

  settingsCopy(fnName: string): any {
    return JSON.parse(JSON.stringify(this.settings(fnName)));
  }

  buildMenu(menuSettings: MenuPrompt): Prompt {
    this.menus.push(menuSettings);
    const { shown = true, button, fieldValues = {} } = this.#answerFor(menuSettings.menuTitle) ?? { shown: false };
    return { show: () => shown, buttonPressed: button, fieldValues } as unknown as Prompt;
  }

  yesNoPrompt(menuSettings: YesNoSettings | undefined): YesNoAnswer {
    if (menuSettings == undefined) return this.displayErrorMessage("Menu settings passed to yesNoPrompt() are undefined!");

    const menuItems: MenuItem[] = [
      { type: "button", data: { name: "Yes", value: "yes" } },
      { type: "button", data: { name: "No", value: "no" } },
    ];
    this.yesNos.push({ ...menuSettings, menuItems });
    return this.#answerFor(menuSettings.menuTitle)?.button ?? "no";
  }

  showPages(pages: PromptText[]): void {
    this.pages.push(...pages);
  }

  insertAtCursor(text: string): void {
    this.inserted.push(text);
  }

  currentLine(): string {
    throw new Error("MockUI has no editor: currentLine() is not faked");
  }

  insertAtLineEnd(text: string): void {
    throw new Error(`MockUI has no editor: insertAtLineEnd("${text}") is not faked`);
  }

  displayErrorMessage(errorMessage: string): false {
    this.allMessages.push(["error", errorMessage]);
    this.cancels++;
    return false;
  }

  displayWarningMessage(warningMessage: string): void {
    this.allMessages.push(["warning", warningMessage]);
  }

  displayInfoMessage(infoMessage: string): void {
    this.allMessages.push(["info", infoMessage]);
  }

  displaySuccessMessage(successMessage: string): void {
    this.allMessages.push(["success", successMessage]);
  }

  displayAppMessage(type: AppMessageType, message: string): undefined {
    this.allMessages.push([type, message]);
    return undefined;
  }

  debugLog(): void {}

  logError(): void {}

  displayDebugMessage(): void {}

  #answerFor(title: string | undefined): MockPromptAnswer | undefined {
    return this.#answersByTitle[title as string] ?? this.#answers.shift();
  }
}

type RecordingTemplateDraft = { uuid: string; content: string };

class RecordingTemplate implements Pick<Template, "draftID" | "displayTitle" | "templateMissing"> {
  static basePath = "/Library/Templates";
  static made: RecordingTemplate[] = [];
  static text: string | undefined = "template text";
  declare settings: CPTemplateSettings;
  declare draftID: string;
  declare draft: RecordingTemplateDraft | undefined;
  declare displayTitle: string;
  declare steps: string[];
  declare flaggedWith: string | undefined;

  static load(): string | undefined {
    return RecordingTemplate.text;
  }

  static available(): boolean {
    return RecordingTemplate.text != undefined;
  }

  constructor(settings: CPTemplateSettings) {
    this.settings = settings;
    this.draftID = `NEW-${RecordingTemplate.made.length + 1}`;
    this.draft = { uuid: this.draftID, content: "" };
    this.displayTitle = `New draft ${this.draftID}`;
    this.steps = [];
    this.flaggedWith = undefined;
    RecordingTemplate.made.push(this);
  }

  get templateMissing(): boolean {
    return this.draft == undefined;
  }

  archive(): this {
    this.steps.push("archive");
    return this;
  }

  flag(color: string): this {
    this.flaggedWith = color;
    this.steps.push("flag");
    return this;
  }

  save(): this {
    this.steps.push("save");
    return this;
  }

  activate(): this {
    this.steps.push("activate");
    return this;
  }
}

type MockRecord = { docID?: string; id?: RecordID; [field: string]: unknown };

type MockDatabaseOptions = { debug?: boolean; shouldFail?: boolean };

type MockQuery =
  | { type: "delete" | "getByDocID" | "update"; doc: DocLocator }
  | { type: "getByField" | "getAllByField"; field: string; value: unknown }
  | { type: "getById"; id: RecordID }
  | { type: "create"; fields: MockRecord };

class MockDatabase implements Pick<ManagerDatabase, "databaseError" | "stackTrace" | "currentRecord" | "deleteUsingDoc"> {
  declare records: Map<string | undefined, MockRecord>;
  declare queries: MockQuery[];
  declare debug: boolean;
  declare shouldFail: boolean;
  declare databaseError: boolean;
  declare stackTrace: ErrorDetails;
  declare currentRecord: ContentRecord | undefined;

  constructor(testRecords: MockRecord[] = [], options: MockDatabaseOptions = {}) {
    this.records = new Map(testRecords.map(r => [r.docID, r]));
    this.queries = [];
    this.debug = options.debug || false;
    this.shouldFail = options.shouldFail || false;
    this.databaseError = false;
    this.stackTrace = {};
    this.currentRecord = undefined;
  }

  deleteUsingDoc(doc: DocLocator): boolean {
    this.queries.push({ type: 'delete', doc });
    if (this.shouldFail) {
      this.databaseError = true;
      this.stackTrace = { errorMessage: 'Mock delete failed' };
      return false;
    }

    this.records.delete(doc.docID);
    return true;
  }

  retrieveRecordByDocID(doc: DocLocator): MockRecord | null {
    this.queries.push({ type: 'getByDocID', doc });
    if (this.debug) {
      console.log('[MockDatabase] Query: getByDocID', doc.docID);
    }

    if (this.shouldFail) {
      this.databaseError = true;
      return null;
    }

    const record = this.records.get(doc.docID);
    return record || null;
  }

  retrieveRecordByField(field: string, value: unknown): MockRecord | null {
    this.queries.push({ type: 'getByField', field, value });
    if (this.debug) {
      console.log('[MockDatabase] Query: getByField', field, value);
    }

    if (this.shouldFail) {
      this.databaseError = true;
      return null;
    }

    for (const record of this.records.values()) {
      if (record[field] === value) {
        return record;
      }
    }
    return null;
  }

  retrieveRecordsByField(field: string, value: unknown): MockRecord[] | undefined {
    this.queries.push({ type: 'getAllByField', field, value });
    if (this.shouldFail) {
      this.databaseError = true;
      return undefined;
    }

    return [...this.records.values()].filter((record) => record[field] === value);
  }

  retrieveRecordById(id: RecordID): MockRecord | null {
    this.queries.push({ type: 'getById', id });
    if (this.debug) {
      console.log('[MockDatabase] Query: getById', id);
    }

    if (this.shouldFail) {
      this.databaseError = true;
      return null;
    }

    for (const record of this.records.values()) {
      if (record.id === id) {
        return record;
      }
    }
    return null;
  }

  updateUsingDoc(doc: DocLocator): MockRecord | null {
    this.queries.push({ type: 'update', doc });
    if (this.debug) {
      console.log('[MockDatabase] Update:', doc.docID);
    }

    if (this.shouldFail) {
      this.databaseError = true;
      return null;
    }

    return this.records.get(doc.docID) || null;
  }

  createRecord(fields: MockRecord): MockRecord | null {
    this.queries.push({ type: 'create', fields });
    if (this.debug) {
      console.log('[MockDatabase] Create:', fields);
    }

    if (this.shouldFail) {
      this.databaseError = true;
      return null;
    }

    const newRecord = { id: `rec${Date.now()}`, ...fields };
    this.records.set(newRecord.docID, newRecord);
    return newRecord;
  }

  getQueries(): MockQuery[] {
    return this.queries;
  }

  getQueriesByType(type: MockQuery["type"]): MockQuery[] {
    return this.queries.filter(q => q.type === type);
  }

  clearQueries(): void {
    this.queries = [];
  }

  resetError(): void {
    this.databaseError = false;
  }

  setShouldFail(shouldFail: boolean): void {
    this.shouldFail = shouldFail;
    if (!shouldFail) {
      this.databaseError = false;
    }
  }
}

function createMockUI(options?: MockUIOptions): MockUI {
  return new MockUI(options);
}

function createMockDatabase(testRecords: MockRecord[] = [], options: MockDatabaseOptions = {}): MockDatabase {
  return new MockDatabase(testRecords, options);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    MockUI,
    RecordingTemplate,
    MockDatabase,
    createMockUI,
    createMockDatabase,
  };
}
