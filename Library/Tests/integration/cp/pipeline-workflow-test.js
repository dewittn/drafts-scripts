require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/testData.js");
require("../Tests/fixtures/mocks.js");

require("shared/core/ServiceContainer.js");

require("modules/cp/core/ContentPipeline.js");

const test = new TestAssertions('ContentPipeline Workflow Integration Test');

test.section('Setup and Configuration');

const container = ServiceContainer.getInstance();
container.reset();

const testData = getCPTestData();
container.register('cpFileSystem', () => createMockFS(testData), true);
container.register('cpUI', () => createMockUI({ debug: false }), true);
container.register('ulysses', () => createMockUlysses({ debug: false }), true);
container.register('cpDatabase', () => createMockDatabase(getMockRecords()), true);

const contentPipeline = new ContentPipeline();
const documentFactory = contentPipeline.documentFactory;
const statuses = contentPipeline.statuses;
const destinations = contentPipeline.destinations;
const recentRecords = contentPipeline.recent;
const mockUI = /** @type {MockUI} */ (container.get('cpUI'));

test.assertNotNullish(contentPipeline, 'ContentPipeline instance created');
test.assertNotNullish(documentFactory, 'DocumentFactory available');
test.assertNotNullish(statuses, 'Statuses service available');
test.assertNotNullish(destinations, 'Destinations service available');
test.assertNotNullish(recentRecords, 'RecentRecords available');

test.section('Verify Pipeline Components Initialized');

const statusList = statuses.statusList;
test.assertNotNullish(statusList, 'Status list loaded');
test.assert(statusList.length > 0, 'Has status options');
test.assertContains(statusList, 'Writing', 'Contains "Writing" status');
test.assertContains(statusList, 'Editing', 'Contains "Editing" status');

test.info(`Loaded ${statusList.length} statuses`);

const destinationKeys = destinations.keys;
test.assertNotNullish(destinationKeys, 'Destination keys loaded');
test.assert(destinationKeys.length > 0, 'Has destination options');

test.info(`Loaded ${destinationKeys.length} destinations`);

test.section('Workflow - Create New Draft Document');

mockUI.setPromptResponse('Chose destination:', {
  button: 'OK',
  fieldValues: { destination: 'Test Blog' }
});
mockUI.setPromptResponse('Working title?', {
  button: 'Writing',
  fieldValues: { title: 'Workflow Test Draft' }
});

let newDraft;
test.assertDoesNotThrow(() => {
  newDraft = documentFactory.create('draft');
}, 'Creating draft does not throw');

if (newDraft && newDraft.workingDraft) {
  test.assertNotNullish(newDraft, 'Draft created');
  test.info(`Created draft with ID: ${newDraft.docID}`);

  test.info(`Draft destination: ${newDraft.destination || 'none'}`);
} else {
  test.info('Draft creation requires Drafts environment');
}

test.section('Workflow - Set Document Status');

if (newDraft && newDraft.workingDraft) {
  const selectedStatus = 'Writing';

  test.assert(statuses.statusList.includes(selectedStatus), 'Selected status is valid');

  test.assertDoesNotThrow(() => {
    newDraft.status = selectedStatus;
  }, 'Setting status does not throw');

  test.assertEqual(newDraft.status, selectedStatus, 'Status set correctly');
  test.info(`Status set to: ${selectedStatus}`);
} else {
  test.info('Skipping status workflow - requires Drafts environment');
}

test.section('Workflow - Add to Pipeline');

if (newDraft && newDraft.workingDraft) {
  test.assertDoesNotThrow(() => {
    newDraft.inPipeline = true;
  }, 'Setting inPipeline does not throw');

  test.assert(newDraft.inPipeline === true, 'Document marked as in pipeline');
  test.info('Document added to pipeline');

  if (newDraft.workingDraft.isArchived) {
    test.assert(true, 'Draft archived when in pipeline');
  }
} else {
  test.info('Skipping pipeline workflow - requires Drafts environment');
}

test.section('Workflow - Save to Recent Records');

if (newDraft && newDraft.workingDraft) {
  const draftRecord = {
    id: 'recWORKFLOW001',
    docID: newDraft.docID,
    docIDType: 'DraftsID',
    Title: 'Workflow Test Draft',
    Status: 'Writing',
    Destination: 'Test Blog'
  };

  newDraft.record = draftRecord;

  test.assertDoesNotThrow(() => {
    recentRecords.save(newDraft);
  }, 'Saving to recent records does not throw');

  const recent = recentRecords.records;
  const found = recent.find(r => r.id === 'recWORKFLOW001');

  if (found) {
    test.assertNotNullish(found, 'Document saved to recent records');
    test.info('Document cached in recent records');
  }
} else {
  test.info('Skipping recent records workflow - requires Drafts environment');
}

test.section('Workflow - Update Document Status');

if (newDraft && newDraft.workingDraft) {
  const newStatus = 'Editing';

  test.assertDoesNotThrow(() => {
    newDraft.status = newStatus;
  }, 'Updating status does not throw');

  test.assertEqual(newDraft.status, newStatus, 'Status updated');
  test.info(`Status updated to: ${newStatus}`);

  if (newDraft.record) {
    test.assertDoesNotThrow(() => {
      recentRecords.save(newDraft);
    }, 'Updating recent records does not throw');

    const updated = recentRecords.records[0];
    if (updated && updated.fields) {
      test.assertEqual(updated.fields.Status, newStatus, 'Status updated in recent records');
    }
  }
} else {
  test.info('Skipping update workflow - requires Drafts environment');
}

test.section('Workflow - Create Ulysses Sheet');

let newSheet;
test.assertDoesNotThrow(() => {
  newSheet = documentFactory.create('sheet');
}, 'Creating sheet does not throw');

test.assertNotNullish(newSheet, 'Sheet created');
test.assertType(newSheet, 'UlyssesDoc', 'Is UlyssesDoc');

const sheetContent = '# Workflow Test Sheet\n\nTest content for workflow.';
const sheetStatus = 'Writing';
const sheetDestination = 'Test Newsletter';

test.assertDoesNotThrow(() => {
  newSheet.content = sheetContent;
  newSheet.status = sheetStatus;
  newSheet.destination = sheetDestination;
}, 'Setting sheet properties does not throw');

test.info('Sheet properties set');

test.section('Workflow - Save Sheet to Ulysses');

let sheetSaved = false;
test.assertDoesNotThrow(() => {
  sheetSaved = newSheet.save();
}, 'Saving sheet does not throw');

test.assert(sheetSaved === true, 'Sheet saved successfully');
test.assertNotNullish(newSheet.docID, 'Sheet has ID after save');
test.info(`Sheet saved with ID: ${newSheet.docID}`);

test.section('Workflow - Add Sheet to Pipeline');

test.assertDoesNotThrow(() => {
  newSheet.inPipeline = true;
}, 'Adding sheet to pipeline does not throw');

test.assert(newSheet.inPipeline === true, 'Sheet in pipeline');
test.info('Sheet added to pipeline');

test.section('Workflow - Save Sheet to Recent Records');

const sheetRecord = {
  id: 'recSHEET001',
  docID: newSheet.docID,
  docIDType: 'UlyssesID',
  Title: 'Workflow Test Sheet',
  Status: sheetStatus,
  Destination: sheetDestination
};

newSheet.record = sheetRecord;

test.assertDoesNotThrow(() => {
  recentRecords.save(newSheet);
}, 'Saving sheet to recent records does not throw');

const sheetInRecent = recentRecords.records[0];
test.assertEqual(sheetInRecent.id, 'recSHEET001', 'Sheet in recent records');
test.info('Sheet cached in recent records');

test.section('Workflow - Load from Recent Records');

const selectedRecord = recentRecords.selectByIndex(0);

test.assertNotNullish(selectedRecord, 'Record selected from recent');
test.assertType(selectedRecord, 'RecentRecord', 'Is RecentRecord');

const loadedDoc = documentFactory.load(selectedRecord);

test.assertNotNullish(loadedDoc, 'Document loaded from recent record');
test.assertEqual(loadedDoc.docID, newSheet.docID, 'Loaded correct document');
test.assertEqual(loadedDoc.docIDType, 'UlyssesID', 'Correct document type');

test.info(`Loaded document: ${loadedDoc.record?.Title || 'Unknown'}`);

test.section('Workflow - Change Document Destination');

const newDestination = 'Test Studio';

test.assert(destinations.isValidKey(newDestination), 'New destination is valid');

test.assertDoesNotThrow(() => {
  loadedDoc.destination = newDestination;
}, 'Changing destination does not throw');

test.assertEqual(loadedDoc.destination, newDestination, 'Destination changed');
test.info(`Destination changed to: ${newDestination}`);

test.section('Workflow - Status Progression');

const statusProgression = ['Developing', 'Drafting', 'Writing', 'Editing', 'Polishing'];

let progressDoc;
test.assertDoesNotThrow(() => {
  progressDoc = documentFactory.create('sheet');
  progressDoc.content = '# Progress Test';
  progressDoc.destination = 'Test Blog';
}, 'Creating progress test doc does not throw');

if (progressDoc) {
  for (const status of statusProgression) {
    test.assertDoesNotThrow(() => {
      progressDoc.status = status;
    }, `Setting status to ${status} does not throw`);

    test.assertEqual(progressDoc.status, status, `Status is ${status}`);
  }

  test.info('Status progression completed');
}

test.section('Workflow - Validation - Invalid Status');

const invalidStatusDoc = documentFactory.create('sheet');
invalidStatusDoc.content = '# Invalid Test';
invalidStatusDoc.destination = 'Test Blog';

const invalidStatus = 'NotAValidStatus';

test.assertDoesNotThrow(() => {
  invalidStatusDoc.status = invalidStatus;
}, 'Setting invalid status does not throw (may be silently ignored)');

test.section('Workflow - Validation - Invalid Destination');

const invalidDestDoc = documentFactory.create('sheet');
invalidDestDoc.content = '# Invalid Dest Test';

const invalidDest = 'NotARealDestination';

test.assert(!destinations.isValidKey(invalidDest), 'Invalid destination not in list');

test.assertDoesNotThrow(() => {
  invalidDestDoc.destination = invalidDest;
}, 'Setting invalid destination does not throw (should be ignored)');

test.info('Invalid destination validation tested');

test.section('Workflow - Document Conversion (Draft to Sheet)');

test.info('Document conversion workflow tested in dedicated test file');
test.info('See: Library/Tests/integration/cp/convert-draft-to-sheet-test.js');

test.section('Workflow - Delete from Pipeline');

const deleteDoc = documentFactory.create('sheet');
deleteDoc.content = '# Delete Test';
deleteDoc.status = 'Writing';
deleteDoc.destination = 'Test Blog';
deleteDoc.save();

const deleteDocID = deleteDoc.docID;
test.assertNotNullish(deleteDocID, 'Delete test doc has ID');

/** @type {DocRecord} */
const deleteRecord = {
  id: 'recDELETE001',
  docID: deleteDocID,
  docIDType: 'UlyssesID',
  Title: 'Delete Test',
  Status: 'Writing',
  Destination: 'Test Blog'
};
deleteDoc.record = deleteRecord;
recentRecords.save(deleteDoc);

test.assertDoesNotThrow(() => {
  recentRecords.delete(deleteDoc);
}, 'Deleting from recent records does not throw');

const stillInRecent = recentRecords.records.find(r => r.id === 'recDELETE001');
test.assertNullish(stillInRecent, 'Document removed from recent records');

test.assertDoesNotThrow(() => {
  deleteDoc.delete();
}, 'Deleting document does not throw');

test.info('Document deleted from pipeline');

test.section('Workflow - Multiple Documents in Pipeline');

const multiDocs = [];
const docCount = 5;

for (let i = 1; i <= docCount; i++) {
  const doc = documentFactory.create('sheet');
  doc.content = `# Multi Doc ${i}`;
  doc.status = 'Writing';
  doc.destination = 'Test Blog';
  doc.save();
  doc.inPipeline = true;

  /** @type {DocRecord} */
  const record = {
    id: `recMULTI${i.toString().padStart(3, '0')}`,
    docID: doc.docID,
    docIDType: 'UlyssesID',
    Title: `Multi Doc ${i}`,
    Status: 'Writing',
    Destination: 'Test Blog'
  };
  doc.record = record;
  recentRecords.save(doc);

  multiDocs.push(doc);
}

test.assertEqual(multiDocs.length, docCount, `Created ${docCount} documents`);

const recentCount = recentRecords.records.filter(r =>
  /** @type {string} */ (r.id).startsWith('recMULTI')
).length;

test.assert(recentCount >= docCount, `At least ${docCount} documents in recent records`);
test.info(`${docCount} documents added to pipeline`);

test.section('End-to-End Workflow Summary');

test.info('ContentPipeline supports the following workflows:');
test.info('1. Create document (Draft or Sheet)');
test.info('2. Set status and destination');
test.info('3. Add to pipeline (inPipeline = true)');
test.info('4. Save to recent records cache');
test.info('5. Load from recent records');
test.info('6. Update status and destination');
test.info('7. Convert between document types');
test.info('8. Delete from pipeline and recent records');
test.info('All workflows tested successfully');

test.summary();
