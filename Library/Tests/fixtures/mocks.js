class MockUI {
  constructor(options = {}) {
    this.debug = options.debug || false;
    this.interactions = [];
    this.promptResponses = options.promptResponses || {};

    this.utilities = {
      getTextFieldValueFromMenu: (menu) => {
        const fieldValues = menu.fieldValues || {};
        const values = Object.values(fieldValues);
        return values.length > 0 ? values[0] : '';
      }
    };
  }

  settingsCopy(fnName) {
    return JSON.parse(JSON.stringify(/** @type {any} */ (this).settings(fnName)));
  }

  displayPrompt(config) {
    this.interactions.push({ type: 'prompt', config });
    if (this.debug) {
      console.log('[MockUI] Prompt:', config.menuTitle);
    }

    const key = config.menuTitle || 'default';
    return this.promptResponses[key] || config.defaultValue || null;
  }

  displayErrorMessage(config) {
    this.interactions.push({ type: 'error', config });
    if (this.debug) {
      console.log('[MockUI] Error:', config.errorMessage);
    }
  }

  displayInfoMessage(config) {
    this.interactions.push({ type: 'info', config });
    if (this.debug) {
      console.log('[MockUI] Info:', config.infoMessage);
    }
  }

  displaySuccessMessage(config) {
    this.interactions.push({ type: 'success', config });
    if (this.debug) {
      console.log('[MockUI] Success:', config.successMessage);
    }
  }

  displayDebugMessage(variable, label = '') {
    this.interactions.push({ type: 'debug', variable, label });
    if (this.debug) {
      console.log('[MockUI] Debug:', label, JSON.stringify(variable, null, 2));
    }
  }

  debugLog(message) {
    this.interactions.push({ type: 'debugLog', message });
    if (this.debug) console.log('[MockUI] Debug:', message);
  }

  logError(message, details = {}) {
    this.interactions.push({ type: 'logError', message, details });
    if (this.debug) console.log('[MockUI] Logged error:', message);
  }

  /**
   * @param {string} messageType
   * @param {string} message
   * @param {Object} debugData
   */
  displayAppMessage(messageType, message, debugData = null) {
    this.interactions.push({ type: 'appMessage', messageType, message, debugData });
    if (this.debug) {
      console.log(`[MockUI] App Message [${messageType}]:`, message);
      if (debugData) {
        console.log('[MockUI] Debug Data:', JSON.stringify(debugData, null, 2));
      }
    }
    return undefined;
  }

  /**
   * @param {Object} menuSettings
   * @returns {Object}
   */
  buildMenu(menuSettings) {
    this.interactions.push({ type: 'buildMenu', menuSettings });
    if (this.debug) {
      console.log('[MockUI] Build Menu:', menuSettings.menuTitle);
    }

    const menuTitle = menuSettings.menuTitle || 'default';

    let response = null;
    let hasResponse = false;

    if (menuTitle in this.promptResponses) {
      response = this.promptResponses[menuTitle];
      hasResponse = true;
    }
    else {
      for (const key in this.promptResponses) {
        if (menuTitle.includes(key)) {
          response = this.promptResponses[key];
          hasResponse = true;
          break;
        }
      }
    }
    if (!hasResponse && 'default' in this.promptResponses) {
      response = this.promptResponses['default'];
      hasResponse = true;
    }

    if (this.debug && hasResponse) {
      console.log('[MockUI] Using response:', response);
    }

    const baseFieldValues = hasResponse ? (response?.fieldValues || {}) : {};
    const smartFieldValues = new Proxy(baseFieldValues, {
      get(target, prop) {
        if (prop in target) {
          return target[prop];
        }
        if ('destination' in target) {
          return target['destination'];
        }
        const values = Object.values(target);
        return values.length > 0 ? values[0] : undefined;
      }
    });

    return {
      show: () => {
        if (this.debug) {
          console.log('[MockUI] Show prompt:', menuTitle, '(has response:', hasResponse, ')');
        }
        return hasResponse;
      },
      buttonPressed: hasResponse ? (response?.button || 'OK') : null,
      fieldValues: smartFieldValues
    };
  }

  yesNoPrompt(menuSettings) {
    return this.buildMenu(menuSettings).buttonPressed;
  }

  getInteractions() {
    return this.interactions;
  }

  getInteractionsByType(type) {
    return this.interactions.filter(i => i.type === type);
  }

  clearInteractions() {
    this.interactions = [];
  }

  setPromptResponse(promptTitle, response) {
    this.promptResponses[promptTitle] = response;
  }
}

class MockDatabase {
  #queryFields = [];
  #querySort = null;
  #queryMaxRecords = null;

  constructor(testRecords = [], options = {}) {
    this.records = new Map(testRecords.map(r => [r.docID, r]));
    this.queries = [];
    this.debug = options.debug || false;
    this.shouldFail = options.shouldFail || false;
    this.databaseError = false;
    this.stackTrace = {};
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

  /**
   * @param {Array} fieldList
   * @returns {MockDatabase}
   */
  fields(fieldList) {
    this.#queryFields = fieldList;
    if (this.debug) {
      console.log('[MockDatabase] Query fields:', fieldList);
    }
    return this;
  }

  /**
   * @param {string} field
   * @param {string} direction
   * @returns {MockDatabase}
   */
  sort(field, direction = 'asc') {
    this.#querySort = { field, direction };
    if (this.debug) {
      console.log('[MockDatabase] Query sort:', field, direction);
    }
    return this;
  }

  /**
   * @param {string|number} max
   * @returns {MockDatabase}
   */
  maxRecords(max) {
    this.#queryMaxRecords = parseInt(max);
    if (this.debug) {
      console.log('[MockDatabase] Query maxRecords:', this.#queryMaxRecords);
    }
    return this;
  }

  /**
   * @returns {Array}
   */
  select() {
    this.queries.push({
      type: 'select',
      fields: this.#queryFields,
      sort: this.#querySort,
      maxRecords: this.#queryMaxRecords
    });

    if (this.debug) {
      console.log('[MockDatabase] Executing select query');
    }

    if (this.shouldFail) {
      this.databaseError = true;
      return [];
    }

    let results = Array.from(this.records.values());

    if (this.#querySort) {
      const { field, direction } = this.#querySort;
      results.sort((a, b) => {
        const aVal = a.fields?.[field] || a[field];
        const bVal = b.fields?.[field] || b[field];

        if (aVal === bVal) return 0;
        if (direction === 'desc') {
          return aVal > bVal ? -1 : 1;
        }
        return aVal > bVal ? 1 : -1;
      });
    }

    if (this.#queryMaxRecords) {
      results = results.slice(0, this.#queryMaxRecords);
    }

    this.#queryFields = [];
    this.#querySort = null;
    this.#queryMaxRecords = null;

    return results;
  }
}

class MockFileSystem {
  constructor(testData = {}, options = {}) {
    this.data = testData;
    this.operations = [];
    this.debug = options.debug || false;
  }

  read(fileName) {
    this.operations.push({ type: 'read', fileName });
    if (this.debug) {
      console.log('[MockFS] Read:', fileName);
    }

    if (fileName && fileName.includes('destinations')) {
      const destinations = this.data.destinations || {};

      const normalizeDestinationKeys = (tableData) => {
        const normalized = {};
        for (const [key, value] of Object.entries(tableData)) {
          normalized[key] = value;
          if (key !== key.toLowerCase()) {
            normalized[key.toLowerCase()] = value;
          }
        }
        return normalized;
      };

      if (destinations.table1 && !destinations.Content) {
        return {
          ...destinations,
          Content: normalizeDestinationKeys(destinations.table1),
          table1: normalizeDestinationKeys(destinations.table1)
        };
      }

      const normalizedDestinations = {};
      for (const [tableName, tableData] of Object.entries(destinations)) {
        normalizedDestinations[tableName] = normalizeDestinationKeys(tableData);
      }

      return normalizedDestinations;
    }
    if (fileName && fileName.includes('settings')) {
      return this.data.settings || {};
    }

    return this.data[fileName] || null;
  }

  readFile(path) {
    this.operations.push({ type: 'read', path });
    if (this.debug) {
      console.log('[MockFS] Read:', path);
    }
    return this.data[path] || null;
  }

  write(fileName, content) {
    this.operations.push({ type: 'write', fileName, content });
    if (this.debug) {
      console.log('[MockFS] Write:', fileName);
    }
    this.data[fileName] = content;
    return true;
  }

  writeFile(path, content) {
    this.operations.push({ type: 'write', path, content });
    if (this.debug) {
      console.log('[MockFS] Write:', path);
    }
    this.data[path] = content;
  }

  fileExists(path) {
    this.operations.push({ type: 'exists', path });
    if (this.debug) {
      console.log('[MockFS] Exists:', path);
    }
    return path in this.data;
  }

  deleteFile(path) {
    this.operations.push({ type: 'delete', path });
    if (this.debug) {
      console.log('[MockFS] Delete:', path);
    }
    delete this.data[path];
  }

  getOperations() {
    return this.operations;
  }

  getOperationsByType(type) {
    return this.operations.filter(o => o.type === type);
  }

  clearOperations() {
    this.operations = [];
  }
}

class MockUlysses {
  constructor(options = {}) {
    this.debug = options.debug || false;
    this.operations = [];
    this.sheets = new Map();
    this.nextSheetId = 1;
    this.error = false;
    this.errorCode = 0;
    this.errorMessage = '';
  }

  /**
   * @param {string} content
   * @param {string} groupID
   * @returns {Object}
   */
  newSheet(content, groupID) {
    this.operations.push({ type: 'newSheet', content, groupID });
    if (this.debug) {
      console.log('[MockUlysses] newSheet:', groupID);
    }

    const sheetId = `mock-ulysses-${this.nextSheetId++}`;
    const sheet = {
      identifier: sheetId,
      title: this._extractTitle(content),
      text: content,
      keywords: [],
      notes: [],
      groupID: groupID,
      hasKeyword: function(keyword) {
        return this.keywords.includes(keyword);
      }
    };

    this.sheets.set(sheetId, sheet);
    return sheet;
  }

  /**
   * @param {string} sheetId
   * @returns {Object}
   */
  readSheet(sheetId) {
    this.operations.push({ type: 'readSheet', sheetId });
    if (this.debug) {
      console.log('[MockUlysses] readSheet:', sheetId);
    }

    const sheet = this.sheets.get(sheetId);
    if (!sheet) {
      this.error = true;
      this.errorCode = 1;
      this.errorMessage = 'Sheet not found';
      return null;
    }

    this.error = false;
    this.errorCode = 0;
    this.errorMessage = '';
    return sheet;
  }

  /**
   * @param {string} sheetId
   * @param {string} keywords
   */
  attachKeywords(sheetId, keywords) {
    this.operations.push({ type: 'attachKeywords', sheetId, keywords });
    if (this.debug) {
      console.log('[MockUlysses] attachKeywords:', sheetId, keywords);
    }

    if (!keywords || typeof keywords !== 'string') {
      if (this.debug) {
        console.log('[MockUlysses] Invalid keywords:', keywords);
      }
      return;
    }

    const sheet = this.sheets.get(sheetId);
    if (sheet) {
      const keywordArray = keywords.split(',').map(k => k.trim());
      sheet.keywords.push(...keywordArray);
    }
  }

  /**
   * @param {string} sheetId
   * @param {string} keywords
   */
  removeKeywords(sheetId, keywords) {
    this.operations.push({ type: 'removeKeywords', sheetId, keywords });
    if (this.debug) {
      console.log('[MockUlysses] removeKeywords:', sheetId, keywords);
    }

    if (!keywords || typeof keywords !== 'string') {
      if (this.debug) {
        console.log('[MockUlysses] Invalid keywords:', keywords);
      }
      return;
    }

    const sheet = this.sheets.get(sheetId);
    if (sheet) {
      const keywordsToRemove = keywords.split(',').map(k => k.trim());
      sheet.keywords = sheet.keywords.filter(k => !keywordsToRemove.includes(k));
    }
  }

  /**
   * @param {string} sheetId
   * @param {string} note
   */
  attachNote(sheetId, note) {
    this.operations.push({ type: 'attachNote', sheetId, note });
    if (this.debug) {
      console.log('[MockUlysses] attachNote:', sheetId);
    }

    const sheet = this.sheets.get(sheetId);
    if (sheet) {
      sheet.notes.push(note);
    }
  }

  /**
   * @param {string} sheetId
   * @param {number} index
   */
  removeNote(sheetId, index) {
    this.operations.push({ type: 'removeNote', sheetId, index });
    if (this.debug) {
      console.log('[MockUlysses] removeNote:', sheetId, index);
    }

    const sheet = this.sheets.get(sheetId);
    if (sheet && index >= 0 && index < sheet.notes.length) {
      sheet.notes.splice(index, 1);
    }
  }

  /**
   * @param {string} sheetId
   */
  open(sheetId) {
    this.operations.push({ type: 'open', sheetId });
    if (this.debug) {
      console.log('[MockUlysses] open:', sheetId);
    }
  }

  /**
   * @param {string} sheetId
   */
  trash(sheetId) {
    this.operations.push({ type: 'trash', sheetId });
    if (this.debug) {
      console.log('[MockUlysses] trash:', sheetId);
    }
    this.sheets.delete(sheetId);
  }

  _extractTitle(content) {
    if (!content) {
      return 'Untitled';
    }
    const lines = content.split('\n');
    const firstLine = lines[0] || 'Untitled';
    return firstLine.replace(/^#+\s*/, '').trim();
  }

  getOperations() {
    return this.operations;
  }

  getOperationsByType(type) {
    return this.operations.filter(o => o.type === type);
  }

  clearOperations() {
    this.operations = [];
  }

  getSheet(sheetId) {
    return this.sheets.get(sheetId);
  }

  reset() {
    this.operations = [];
    this.sheets.clear();
    this.nextSheetId = 1;
    this.error = false;
    this.errorCode = 0;
    this.errorMessage = '';
  }
}

/**
 * @param {Object} options
 * @returns {MockUI}
 */
function createMockUI(options = {}) {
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

/**
 * @param {Object} testData
 * @param {Object} options
 * @returns {MockFileSystem}
 */
function createMockFileSystem(testData = {}, options = {}) {
  return new MockFileSystem(testData, options);
}

/**
 * @param {Object} options
 * @returns {MockUlysses}
 */
function createMockUlysses(options = {}) {
  return new MockUlysses(options);
}

/**
 * @param {Object} testData
 * @param {Object} options
 * @returns {MockFileSystem}
 */
function createMockFS(testData = {}, options = {}) {
  return createMockFileSystem(testData, options);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    MockUI,
    MockDatabase,
    MockFileSystem,
    MockUlysses,
    createMockUI,
    createMockDatabase,
    createMockFileSystem,
    createMockFS,
    createMockUlysses,
  };
}
