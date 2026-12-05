require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/testData.js");
require("../Tests/fixtures/mocks.js");

require("shared/core/ServiceContainer.js");

require("modules/cp/core/ContentPipeline.js");

const test = new TestAssertions('RecentRecords Integration Test');

test.section('Setup and Configuration');

const container = ServiceContainer.getInstance();
container.reset();

const testData = getCPTestData();
container.register('cpFileSystem', () => createMockFS(testData), true);
container.register('cpUI', () => createMockUI({ debug: false }), true);
container.register('ulysses', () => createMockUlysses({ debug: false }), true);
container.register('cpDatabase', () => createMockDatabase(getMockRecords()), true);

const contentPipeline = new ContentPipeline();
const recentRecords = contentPipeline.recent;
const mockFS = /** @type {MockFileSystem} */ (container.get('cpFileSystem'));
const mockDB = /** @type {MockDatabase} */ (container.get('cpDatabase'));

test.assertNotNullish(recentRecords, 'RecentRecords instance created');
test.assertType(recentRecords, 'RecentRecords', 'Is RecentRecords instance');

test.section('Initial Load from File System');

const initialRecords = recentRecords.records;

test.assertNotNullish(initialRecords, 'Records loaded');
test.assertType(initialRecords, 'Array', 'Records is an array');

test.info(`Loaded ${initialRecords?.length || 0} records from cache`);

test.section('Save Document to Recent Records');

/** @type {RecentDocSource} */
const mockDoc = {
  recordID: 'recSAVE001',
  title: 'Test Save Document',
  scrubedTitle: 'Test Save Document',
  docID: 'TEST-SAVE-UUID-001',
  docIDType: 'DraftsID',
  destination: 'Test Blog',
  status: 'Writing'
};

let saveResult;
test.assertDoesNotThrow(() => {
  saveResult = recentRecords.save(mockDoc);
}, 'Saving document does not throw');

test.assert(saveResult === true, 'Save returns true on success');

const recordsAfterSave = recentRecords.records;
test.assert(recordsAfterSave.length > 0, 'Records cache is not empty');

const firstRecord = recordsAfterSave[0];
test.assertEqual(firstRecord.id, 'recSAVE001', 'Saved record is first in cache');
test.assertEqual(firstRecord.fields.Title, 'Test Save Document', 'Title saved correctly');
test.assertEqual(firstRecord.fields.docID, 'TEST-SAVE-UUID-001', 'docID saved correctly');
test.assertEqual(firstRecord.fields.docIDType, 'DraftsID', 'docIDType saved correctly');
test.assertEqual(firstRecord.fields.Destination, 'test blog', 'Destination lowercased and saved');
test.assertEqual(firstRecord.fields.Status, 'Writing', 'Status saved correctly');
test.assertNotNullish(firstRecord.fields.Updated, 'Has Updated timestamp');

test.section('Save Multiple Documents - Ordering');

/** @type {RecentDocSource} */
const doc2 = {
  recordID: 'recSAVE002',
  title: 'Second Document',
  scrubedTitle: 'Second Document',
  docID: 'TEST-SAVE-UUID-002',
  docIDType: 'UlyssesID',
  destination: 'Test Newsletter',
  status: 'Editing'
};

/** @type {RecentDocSource} */
const doc3 = {
  recordID: 'recSAVE003',
  title: 'Third Document',
  scrubedTitle: 'Third Document',
  docID: 'TEST-SAVE-UUID-003',
  docIDType: 'DraftsID',
  destination: 'Test Studio',
  status: 'Polishing'
};

recentRecords.save(doc2);
recentRecords.save(doc3);

const recordsAfterMultiple = recentRecords.records;
test.assert(recordsAfterMultiple.length >= 3, 'Multiple documents saved');

test.assertEqual(recordsAfterMultiple[0].id, 'recSAVE003', 'Most recent document is first');
test.assertEqual(recordsAfterMultiple[1].id, 'recSAVE002', 'Second most recent is second');
test.assertEqual(recordsAfterMultiple[2].id, 'recSAVE001', 'Third most recent is third');

test.section('Update Existing Document - No Duplicates');

const doc2Updated = {
  ...doc2,
  status: 'Publishing'
};

const lengthBefore = recentRecords.records.length;

recentRecords.save(doc2Updated);

const recordsAfterUpdate = recentRecords.records;

test.assertEqual(recordsAfterUpdate.length, lengthBefore, 'No duplicate record created');

test.assertEqual(recordsAfterUpdate[0].id, 'recSAVE002', 'Updated record moved to front');
test.assertEqual(recordsAfterUpdate[0].fields.Status, 'Publishing', 'Status updated');

const doc2Count = recordsAfterUpdate.filter(r => r.id === 'recSAVE002').length;
test.assertEqual(doc2Count, 1, 'No duplicate entries for same record ID');

test.section('Cache Size Limit - 15 Records Max');

for (let i = 1; i <= 20; i++) {
  /** @type {RecentDocSource} */
  const doc = {
    recordID: `recLIMIT${i.toString().padStart(3, '0')}`,
    title: `Limit Test ${i}`,
    scrubedTitle: `Limit Test ${i}`,
    docID: `LIMIT-UUID-${i.toString().padStart(3, '0')}`,
    docIDType: 'DraftsID',
    destination: 'Test Blog',
    status: 'Writing'
  };
  recentRecords.save(doc);
}

const recordsAfterLimit = recentRecords.records;

test.assertArrayLength(recordsAfterLimit, 15, 'Cache limited to 15 records');

test.assertEqual(recordsAfterLimit[0].id, 'recLIMIT020', 'Most recent is first');

test.assertEqual(recordsAfterLimit[14].id, 'recLIMIT006', 'Oldest kept is 15th');

test.section('Delete Document from Recent Records');

const lengthBeforeDelete = recentRecords.records.length;

const docToDelete = {
  recordID: 'recLIMIT015'
};

let deleteResult;
test.assertDoesNotThrow(() => {
  deleteResult = recentRecords.delete(docToDelete);
}, 'Deleting document does not throw');

test.assert(deleteResult === true, 'Delete returns true on success');

const recordsAfterDelete = recentRecords.records;

test.assertEqual(recordsAfterDelete.length, lengthBeforeDelete - 1, 'One record removed');

const deletedStillExists = recordsAfterDelete.find(r => r.id === 'recLIMIT015');
test.assertNullish(deletedStillExists, 'Deleted record not in cache');

test.section('Error Handling - Save with Missing Title');

const invalidDoc = {
  recordID: 'recINVALID001',
  docID: 'INVALID-UUID',
  docIDType: 'DraftsID',
  destination: 'Test Blog',
  status: 'Writing'
};

const invalidSaveResult = recentRecords.save(invalidDoc);

test.assert(invalidSaveResult === false, 'Save with missing title returns false');
test.assertNotNullish(recentRecords.stackTrace, 'Stack trace set for error');
test.info(`Error: ${recentRecords.stackTrace.errorMessage}`);

test.section('Error Handling - Delete with Undefined Doc');

const invalidDeleteResult = recentRecords.delete(undefined);

test.assert(invalidDeleteResult === false, 'Delete with undefined returns false');
test.assertNotNullish(recentRecords.stackTrace, 'Stack trace set for error');

test.section('Select by Index');

const selectedRecord = recentRecords.selectByIndex(0);

test.assertNotNullish(selectedRecord, 'Record selected by index');
test.assertType(selectedRecord, 'RecentRecord', 'Returns RecentRecord instance');

test.assertNotNullish(selectedRecord.docID, 'RecentRecord has docID');
test.assertNotNullish(selectedRecord.docIDType, 'RecentRecord has docIDType');
test.assertNotNullish(selectedRecord.title, 'RecentRecord has title');
test.assertNotNullish(selectedRecord.id, 'RecentRecord has id');

test.info(`Selected record: ${selectedRecord.title}`);
test.info(`docID: ${selectedRecord.docID}, type: ${selectedRecord.docIDType}`);

test.assertEqual(selectedRecord.Title, selectedRecord.title, 'Title alias works');

test.section('Select Invalid Index');

const invalidSelection = recentRecords.selectByIndex(9999);
test.assertNullish(invalidSelection, 'Invalid index returns undefined');

const negativeSelection = recentRecords.selectByIndex(-1);
test.assertNullish(negativeSelection, 'Negative index returns undefined');

test.section('RecentRecord - DraftsID Detection');

const draftsIDRecord = {
  id: 'recOLDFORMAT001',
  fields: {
    Title: 'Old Format Draft',
    DraftsID: 'OLD-DRAFTS-UUID',
    Status: 'Writing'
  }
};

const oldFormatRecord = new RecentRecord(draftsIDRecord);

test.assertEqual(oldFormatRecord.docID, 'OLD-DRAFTS-UUID', 'DraftsID detected');
test.assertEqual(oldFormatRecord.docIDType, 'DraftsID', 'docIDType set to DraftsID');

test.section('RecentRecord - UlyssesID Detection');

const ulyssesIDRecord = {
  id: 'recOLDFORMAT002',
  fields: {
    Title: 'Old Format Sheet',
    UlyssesID: 'OLD-ULYSSES-UUID',
    Status: 'Editing'
  }
};

const oldFormatSheet = new RecentRecord(ulyssesIDRecord);

test.assertEqual(oldFormatSheet.docID, 'OLD-ULYSSES-UUID', 'UlyssesID detected');
test.assertEqual(oldFormatSheet.docIDType, 'UlyssesID', 'docIDType set to UlyssesID');

test.section('RecentRecord - New Format with docID/docIDType');

/** @type {RecentRecordData} */
const newFormatRecord = {
  id: 'recNEWFORMAT001',
  fields: {
    Title: 'New Format Document',
    docID: 'NEW-FORMAT-UUID',
    docIDType: 'DraftsID',
    Status: 'Polishing'
  }
};

const newFormat = new RecentRecord(newFormatRecord);

test.assertEqual(newFormat.docID, 'NEW-FORMAT-UUID', 'docID from new format');
test.assertEqual(newFormat.docIDType, 'DraftsID', 'docIDType from new format');

test.section('All Records Access');

const allRecords = recentRecords.allRecords;

test.assertNotNullish(allRecords, 'allRecords accessible');
test.assertType(allRecords, 'Object', 'allRecords is an object');

test.assertNotNullish(allRecords.Content, 'Contains Content table key');

test.info(`All records contains ${Object.keys(allRecords).length} tables`);

test.section('File System Write Verification');

const writeOps = mockFS.getOperationsByType('write');

test.assert(writeOps.length > 0, 'File system writes occurred');
test.info(`File system writes: ${writeOps.length}`);

test.section('Database Fallback - No Cache File');

const emptyFS = createMockFS({ destinations: testData.destinations });
container.register('cpFileSystem', () => emptyFS, true);

container.resetSingletons();
const contentPipeline2 = new ContentPipeline();
const recentRecords2 = contentPipeline2.recent;

test.info('Testing database fallback when cache file missing');

test.section('Null Record Filtering');

const recordsWithNull = recentRecords.records;
recordsWithNull.push(null);

/** @type {RecentDocSource} */
const docWithNull = {
  recordID: 'recNULLTEST',
  title: 'Null Test',
  scrubedTitle: 'Null Test',
  docID: 'NULL-TEST-UUID',
  docIDType: 'DraftsID',
  destination: 'Test Blog',
  status: 'Writing'
};

recentRecords.save(docWithNull);

const recordsAfterNull = recentRecords.records;

const hasNull = recordsAfterNull.includes(null);
test.assert(!hasNull, 'Null records filtered out');

test.summary();
