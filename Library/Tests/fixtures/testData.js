/**
 * @returns {Object}
 */
function loadCPTestData() {
  const fs = FileManager.createCloud();
  const path = '/Library/Data/tests/cp-test-data.json';

  try {
    const content = fs.readString(path);
    if (!content) {
      throw new Error(`Test data file not found: ${path}`);
    }
    return JSON.parse(content);
  } catch (e) {
    console.error(`Failed to load test data from ${path}: ${e.message}`);
    throw e;
  }
}

class TestDataHelper {
  constructor(data) {
    this.data = data;
  }

  /**
   * @returns {Object}
   */
  getSettings() {
    return this.data.settings;
  }

  /**
   * @param {string} tableName
   * @returns {Object}
   */
  getDestinationsData(tableName = 'table1') {
    return this.data.destinations[tableName] || {};
  }

  /**
   * @returns {Object}
   */
  getAllDestinationsData() {
    return this.data.destinations;
  }

  /**
   * @param {string} docID
   * @returns {Object|null}
   */
  getMockRecord(docID) {
    return this.data.mockRecords.find(r => r.docID === docID) || null;
  }

  /**
   * @returns {Array}
   */
  getAllMockRecords() {
    return this.data.mockRecords;
  }

  /**
   * @param {string} destination
   * @returns {Array}
   */
  getMockRecordsByDestination(destination) {
    return this.data.mockRecords.filter(r => r.Destination === destination);
  }

  /**
   * @param {string} status
   * @returns {Array}
   */
  getMockRecordsByStatus(status) {
    return this.data.mockRecords.filter(r => r.Status === status);
  }

  /**
   * @param {string} scenarioName
   * @returns {Object|null}
   */
  getScenario(scenarioName) {
    return this.data.scenarios[scenarioName] || null;
  }

  /**
   * @returns {Object}
   */
  getSettingsCopy() {
    return JSON.parse(JSON.stringify(this.data.settings));
  }

  /**
   * @param {string} tableName
   * @returns {Object}
   */
  getDestinationsDataCopy(tableName = 'table1') {
    const dests = this.getDestinationsData(tableName);
    return JSON.parse(JSON.stringify(dests));
  }
}

/**
 * @returns {TestDataHelper}
 */
function createCPTestData() {
  const data = loadCPTestData();
  return new TestDataHelper(data);
}

/**
 * @returns {Object}
 */
function getCPTestData() {
  return loadCPTestData();
}

/**
 * @returns {Object}
 */
function getCPTestSettings() {
  return createCPTestData().getSettings();
}

/**
 * @param {string} tableName
 * @returns {Object}
 */
function getCPTestDestinations(tableName = 'table1') {
  return createCPTestData().getDestinationsData(tableName);
}

/**
 * @returns {Array}
 */
function getCPTestMockRecords() {
  return createCPTestData().getAllMockRecords();
}

/**
 * @returns {Array}
 */
function getMockRecords() {
  return getCPTestMockRecords();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    loadCPTestData,
    TestDataHelper,
    createCPTestData,
    getCPTestData,
    getCPTestSettings,
    getCPTestDestinations,
    getCPTestMockRecords,
    getMockRecords,
  };
}
