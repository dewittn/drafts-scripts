if (typeof UIUtilities == "undefined") require("shared/libraries/UIUtilities.js");

/**
 * @typedef {object} MockPromptAnswer
 * @property {boolean} [shown]
 * @property {string} [button]
 * @property {Record<string, any>} [fieldValues]
 */

/**
 * @typedef {object} MockUIOptions
 * @property {MockPromptAnswer[]} [answers]
 * @property {Record<string, MockPromptAnswer>} [answersByTitle]
 * @property {Record<string, any>} [settings]
 */

/** @implements {UIService} */
class MockUI {
  #answers;
  #answersByTitle;
  #settings;

  /** @param {MockUIOptions} [options] */
  constructor({ answers = [], answersByTitle = {}, settings = {} } = {}) {
    this.#answers = [...answers];
    this.#answersByTitle = answersByTitle;
    this.#settings = JSON.parse(JSON.stringify(settings));
    this.debug = false;
    this.utilities = new UIUtilities();
    /** @type {MenuPrompt[]} */
    this.menus = [];
    /** @type {YesNoSettings[]} */
    this.yesNos = [];
    /** @type {PromptText[]} */
    this.pages = [];
    /** @type {string[]} */
    this.inserted = [];
    /** @type {[AppMessageType, string][]} */
    this.allMessages = [];
    this.cancels = 0;
  }

  get draftLogUUID() {
    return undefined;
  }

  /** @param {AppMessageType} type */
  messages(type) {
    return this.allMessages.filter(([shownType]) => shownType == type).map(([, message]) => message);
  }

  /** @param {string} fnName */
  settings(fnName) {
    return this.#settings[fnName];
  }

  /** @param {string} fnName */
  settingsCopy(fnName) {
    return JSON.parse(JSON.stringify(this.settings(fnName)));
  }

  /**
   * @param {MenuPrompt} menuSettings
   * @returns {Prompt}
   */
  buildMenu(menuSettings) {
    this.menus.push(menuSettings);
    const { shown = true, button, fieldValues = {} } = this.#answerFor(menuSettings.menuTitle) ?? { shown: false };
    return /** @type {Prompt} */ (/** @type {unknown} */ ({ show: () => shown, buttonPressed: button, fieldValues }));
  }

  /**
   * @param {YesNoSettings | undefined} menuSettings
   * @returns {YesNoAnswer}
   */
  yesNoPrompt(menuSettings) {
    if (menuSettings == undefined) return this.displayErrorMessage("Menu settings passed to yesNoPrompt() are undefined!");

    /** @type {MenuItem[]} */
    const menuItems = [
      { type: "button", data: { name: "Yes", value: "yes" } },
      { type: "button", data: { name: "No", value: "no" } },
    ];
    this.yesNos.push({ ...menuSettings, menuItems });
    return this.#answerFor(menuSettings.menuTitle)?.button ?? "no";
  }

  /** @param {PromptText[]} pages */
  showPages(pages) {
    this.pages.push(...pages);
  }

  /** @param {string} text */
  insertAtCursor(text) {
    this.inserted.push(text);
  }

  /** @returns {string} */
  currentLine() {
    throw new Error("MockUI has no editor: currentLine() is not faked");
  }

  /** @param {string} text */
  insertAtLineEnd(text) {
    throw new Error(`MockUI has no editor: insertAtLineEnd("${text}") is not faked`);
  }

  /**
   * @param {string} errorMessage
   * @returns {false}
   */
  displayErrorMessage(errorMessage) {
    this.allMessages.push(["error", errorMessage]);
    this.cancels++;
    return false;
  }

  /** @param {string} warningMessage */
  displayWarningMessage(warningMessage) {
    this.allMessages.push(["warning", warningMessage]);
  }

  /** @param {string} infoMessage */
  displayInfoMessage(infoMessage) {
    this.allMessages.push(["info", infoMessage]);
  }

  /** @param {string} successMessage */
  displaySuccessMessage(successMessage) {
    this.allMessages.push(["success", successMessage]);
  }

  /**
   * @param {AppMessageType} type
   * @param {string} message
   * @returns {undefined}
   */
  displayAppMessage(type, message) {
    this.allMessages.push([type, message]);
    return undefined;
  }

  debugLog() {}

  logError() {}

  displayDebugMessage() {}

  /** @param {string | undefined} title */
  #answerFor(title) {
    return this.#answersByTitle[title] ?? this.#answers.shift();
  }
}

class RecordingTemplate {
  static basePath = "/Library/Templates";
  /** @type {RecordingTemplate[]} */
  static made = [];
  /** @type {string | undefined} */
  static text = "template text";

  static load() {
    return RecordingTemplate.text;
  }

  static available() {
    return RecordingTemplate.text != undefined;
  }

  /** @param {CPTemplateSettings} settings */
  constructor(settings) {
    this.settings = settings;
    this.draftID = `NEW-${RecordingTemplate.made.length + 1}`;
    /** @type {{ uuid: string, content: string } | undefined} */
    this.draft = { uuid: this.draftID, content: "" };
    this.displayTitle = `New draft ${this.draftID}`;
    /** @type {string[]} */
    this.steps = [];
    /** @type {string | undefined} */
    this.flaggedWith = undefined;
    RecordingTemplate.made.push(this);
  }

  get templateMissing() {
    return this.draft == undefined;
  }

  archive() {
    this.steps.push("archive");
    return this;
  }

  /** @param {string} color */
  flag(color) {
    this.flaggedWith = color;
    this.steps.push("flag");
    return this;
  }

  save() {
    this.steps.push("save");
    return this;
  }

  activate() {
    this.steps.push("activate");
    return this;
  }
}

class MockDatabase {
  constructor(testRecords = [], options = {}) {
    this.records = new Map(testRecords.map(r => [r.docID, r]));
    this.queries = [];
    this.debug = options.debug || false;
    this.shouldFail = options.shouldFail || false;
    this.databaseError = false;
    this.stackTrace = {};
    this.currentRecord = undefined;
  }

  deleteUsingDoc(doc) {
    this.queries.push({ type: 'delete', doc });
    if (this.shouldFail) {
      this.databaseError = true;
      this.stackTrace = { errorMessage: 'Mock delete failed' };
      return false;
    }

    this.records.delete(doc.docID);
    return true;
  }

  retrieveRecordByDocID(doc) {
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

  retrieveRecordByField(field, value) {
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

  retrieveRecordsByField(field, value) {
    this.queries.push({ type: 'getAllByField', field, value });
    if (this.shouldFail) {
      this.databaseError = true;
      return undefined;
    }

    return [...this.records.values()].filter((record) => record[field] === value);
  }

  retrieveRecordById(id) {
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

  updateUsingDoc(doc) {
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

  createRecord(fields) {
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

  getQueries() {
    return this.queries;
  }

  getQueriesByType(type) {
    return this.queries.filter(q => q.type === type);
  }

  clearQueries() {
    this.queries = [];
  }

  resetError() {
    this.databaseError = false;
  }

  setShouldFail(shouldFail) {
    this.shouldFail = shouldFail;
    if (!shouldFail) {
      this.databaseError = false;
    }
  }
}

/**
 * @param {MockUIOptions} [options]
 * @returns {MockUI}
 */
function createMockUI(options) {
  return new MockUI(options);
}

/**
 * @param {Array} testRecords
 * @param {Object} options
 * @returns {MockDatabase}
 */
function createMockDatabase(testRecords = [], options = {}) {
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
