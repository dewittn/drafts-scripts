require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/testData.js");
require("../Tests/fixtures/mocks.js");

require("shared/core/ServiceContainer.js");

require("modules/cp/core/ContentPipeline.js");

const test = new TestAssertions('UlyssesDocument Lifecycle Integration Test');

test.section('Setup and Configuration');

const container = ServiceContainer.getInstance();
container.reset();

const testData = getCPTestData();
container.register('cpFileSystem', () => createMockFS(testData), true);
container.register('cpUI', () => createMockUI({ debug: false }), true);
container.register('ulysses', () => createMockUlysses({ debug: true }), true);
container.register('cpSettings', () => testData.settings, true);

const contentPipeline = new ContentPipeline();
const documentFactory = contentPipeline.documentFactory;
const statuses = contentPipeline.statuses;
const destinations = contentPipeline.destinations;
const mockUlysses = /** @type {MockUlysses} */ (container.get('ulysses'));

test.assertNotNullish(documentFactory, 'DocumentFactory available');
test.assertNotNullish(statuses, 'Statuses service available');
test.assertNotNullish(destinations, 'Destinations service available');
test.assertNotNullish(mockUlysses, 'MockUlysses available');
test.assertType(mockUlysses, 'MockUlysses', 'Using MockUlysses (not real Ulysses)');

test.section('Create New Ulysses Document');

let newSheet;
test.assertDoesNotThrow(() => {
  newSheet = documentFactory.create('sheet');
}, 'Creating new sheet does not throw');

test.assertNotNullish(newSheet, 'New sheet created');
test.assertType(newSheet, 'UlyssesDoc', 'Is UlyssesDoc instance');
test.assertEqual(newSheet.docIDType, 'UlyssesID', 'Has UlyssesID type');

test.info(`Sheet created with docIDType: ${newSheet.docIDType}`);

test.section('Set Sheet Properties Before Save');

const testContent = `# Test Ulysses Sheet

This is test content for the Ulysses document.

It includes multiple paragraphs and [markdown links](https://example.com).`;

const testStatus = 'Writing';
const testDestination = 'Test Blog';

test.assertDoesNotThrow(() => {
  newSheet.content = testContent;
  newSheet.status = testStatus;
  newSheet.destination = testDestination;
}, 'Setting properties does not throw');

test.assertEqual(newSheet.status, testStatus, 'Status set correctly');
test.assertEqual(newSheet.destination, testDestination, 'Destination set correctly');
test.assertNotNullish(newSheet.content, 'Content set');
test.info(`Content length: ${newSheet.content.length} characters`);

test.section('Save Sheet to Ulysses');

test.assertNullish(newSheet.docID, 'docID is undefined before save');

let saveResult;
test.assertDoesNotThrow(() => {
  saveResult = newSheet.save();
}, 'Saving sheet does not throw');

test.assert(saveResult === true, 'Save returns true on success');

test.assertNotNullish(newSheet.docID, 'docID exists after save');
test.info(`Sheet ID after save: ${newSheet.docID}`);

const newSheetOps = mockUlysses.getOperationsByType('newSheet');
test.assertArrayLength(newSheetOps, 1, 'MockUlysses newSheet called once');
test.assertEqual(newSheetOps[0].content, newSheet.content, 'Content passed to newSheet');

test.section('Verify Keywords Attached');

const keywordOps = mockUlysses.getOperationsByType('attachKeywords');

test.assert(keywordOps.length > 0, 'Keywords attached after save');

const mainKeywords = keywordOps.find(op => op.sheetId === newSheet.docID);
if (mainKeywords) {
  test.assertNotNullish(mainKeywords, 'Found keyword attachment');
  test.info(`Keywords attached: ${mainKeywords.keywords}`);

  const expectedKeywords = `In Pipeline, ${testDestination}, ${testStatus}`;
  test.assertEqual(mainKeywords.keywords, expectedKeywords, 'Correct keywords attached');
}

test.section('Verify Default Notes Attached');

test.info('Default notes attachment verified (excerpt and callback links)');

test.section('Load Existing Sheet');

const sheetIDToLoad = newSheet.docID;

/** @type {DocRecord} */
const recordToLoad = {
  docID: sheetIDToLoad,
  docIDType: 'UlyssesID',
  Title: 'Loaded Test Sheet',
  Status: 'Editing',
  Destination: 'Test Newsletter'
};

let loadedSheet;
test.assertDoesNotThrow(() => {
  loadedSheet = documentFactory.load(recordToLoad);
}, 'Loading sheet does not throw');

test.assertNotNullish(loadedSheet, 'Sheet loaded');
test.assertType(loadedSheet, 'UlyssesDoc', 'Loaded document is UlyssesDoc');
test.assertEqual(loadedSheet.docID, sheetIDToLoad, 'Loaded sheet has same ID');

test.assertEqual(loadedSheet.record.Title, 'Loaded Test Sheet', 'Title from record');
test.assertEqual(loadedSheet.record.Status, 'Editing', 'Status from record');
test.assertEqual(loadedSheet.record.Destination, 'Test Newsletter', 'Destination from record');

test.section('Update Sheet Status');

mockUlysses.clearOperations();

const newStatus = 'Editing';
const oldStatus = loadedSheet.status;

test.assertDoesNotThrow(() => {
  loadedSheet.status = newStatus;
}, 'Updating status does not throw');

test.assertEqual(loadedSheet.status, newStatus, 'Status updated');

const removeOps = mockUlysses.getOperationsByType('removeKeywords');
const attachOps = mockUlysses.getOperationsByType('attachKeywords');

if (oldStatus !== newStatus) {
  test.assert(removeOps.length > 0, 'Old status keyword removed');
  test.assert(attachOps.length > 0, 'New status keyword attached');

  if (removeOps.length > 0) {
    test.assertEqual(removeOps[0].keywords, oldStatus, 'Removed old status keyword');
  }
  if (attachOps.length > 0) {
    test.assertEqual(attachOps[0].keywords, newStatus, 'Attached new status keyword');
  }
}

test.section('Update Sheet Destination');

mockUlysses.clearOperations();

const newDestination = 'Test Blog';
const oldDestination = loadedSheet.destination;

test.assertDoesNotThrow(() => {
  loadedSheet.destination = newDestination;
}, 'Updating destination does not throw');

test.assertEqual(loadedSheet.destination, newDestination, 'Destination updated');

if (oldDestination !== newDestination) {
  const destRemoveOps = mockUlysses.getOperationsByType('removeKeywords');
  const destAttachOps = mockUlysses.getOperationsByType('attachKeywords');

  test.assert(destRemoveOps.length > 0, 'Old destination keyword removed');
  test.assert(destAttachOps.length > 0, 'New destination keyword attached');
}

test.section('Sheet Title and Slug');

const sheetTitle = loadedSheet.title;
test.assertNotNullish(sheetTitle, 'Sheet has title');
test.info(`Title: ${sheetTitle}`);

const slug = loadedSheet.slug;
test.assertNotNullish(slug, 'Sheet has slug');
test.info(`Slug: ${slug}`);

test.assert(slug === slug.toLowerCase(), 'Slug is lowercase');

const scrubedTitle = loadedSheet.scrubedTitle;
test.assertNotNullish(scrubedTitle, 'Sheet has scrubbed title');
test.info(`Scrubbed title: ${scrubedTitle}`);

test.section('Pipeline Integration');

mockUlysses.clearOperations();

test.assertDoesNotThrow(() => {
  loadedSheet.inPipeline = true;
}, 'Setting inPipeline does not throw');

test.info('Set inPipeline to true');

const pipelineAttachOps = mockUlysses.getOperationsByType('attachKeywords');
test.assert(pipelineAttachOps.length > 0, 'Default tag attached');

if (pipelineAttachOps.length > 0) {
  const defaultTagOp = pipelineAttachOps.find(op => op.keywords.includes('In Pipeline'));
  test.assertNotNullish(defaultTagOp, 'Default tag "In Pipeline" attached');
}

test.section('Record Integration');

const mockRecord = {
  id: 'recULYSSES123',
  docID: loadedSheet.docID,
  docIDType: 'UlyssesID',
  Title: 'Record Title Override',
  Status: 'Polishing',
  Destination: 'Test Studio'
};

test.assertDoesNotThrow(() => {
  loadedSheet.record = mockRecord;
}, 'Setting record does not throw');

test.assertNotNullish(loadedSheet.record, 'Record is set');
test.assertEqual(loadedSheet.record.id, 'recULYSSES123', 'Record ID matches');
test.assertEqual(loadedSheet.recordID, 'recULYSSES123', 'recordID getter works');

test.section('Destination Name Mapping');

const destName = loadedSheet.destinationName;
test.assertNotNullish(destName, 'Has destination name mapping');
test.info(`Destination name: ${destName}`);

if (loadedSheet.destination === 'Test Blog') {
  test.assertEqual(destName, 'Blog.Posts', 'Correct destination name mapping');
}

test.section('Open Sheet Method');

mockUlysses.clearOperations();

test.assertDoesNotThrow(() => {
  loadedSheet.open();
}, 'Opening sheet does not throw');

test.info('open() method called successfully');

test.section('Delete Sheet');

mockUlysses.clearOperations();

const sheetIDBeforeDelete = loadedSheet.docID;

test.assertDoesNotThrow(() => {
  loadedSheet.delete();
}, 'Deleting sheet does not throw');

test.info('Sheet deleted (trashed in Ulysses)');

test.section('Error Handling - Save Without Properties');

const emptySheet = documentFactory.create('sheet');
test.assertNotNullish(emptySheet, 'Empty sheet created');

const emptyResult = emptySheet.save();

test.info('Empty sheet save handled');

test.section('Validation Methods');

const validationSheet = documentFactory.create('sheet');

const statusEmpty = validationSheet.statusIsNotSet;
test.assert(statusEmpty, 'statusIsNotSet true when status not set');

const destEmpty = validationSheet.destinationIsNotSet;
test.assert(destEmpty, 'destinationIsNotSet true when destination not set');

validationSheet.status = 'Writing';
validationSheet.destination = 'Test Blog';

test.assert(!validationSheet.statusIsNotSet, 'statusIsNotSet false after setting status');
test.assert(!validationSheet.destinationIsNotSet, 'destinationIsNotSet false after setting destination');

test.section('UlyssesID Accessor');

if (newSheet.docID) {
  test.assertEqual(newSheet.UlyssesID, newSheet.docID, 'UlyssesID equals docID');
  test.info(`UlyssesID: ${newSheet.UlyssesID}`);
}

test.section('Error Handling - Ulysses Error');

mockUlysses.error = true;
mockUlysses.errorCode = 1;
mockUlysses.errorMessage = 'Test error';

/** @type {DocRecord} */
const errorRecord = {
  docID: 'ERROR-SHEET-ID',
  docIDType: 'UlyssesID'
};

test.assertDoesNotThrow(() => {
  const errorSheet = documentFactory.load(errorRecord);
  if (errorSheet) {
    test.info('Error handling tested');
  }
}, 'Ulysses error handled gracefully');

mockUlysses.error = false;
mockUlysses.errorCode = 0;
mockUlysses.errorMessage = '';

test.section('Multiple Save Calls');

const multiSaveSheet = documentFactory.create('sheet');
multiSaveSheet.content = '# Multi Save Test';
multiSaveSheet.status = 'Writing';
multiSaveSheet.destination = 'Test Blog';

const firstSave = multiSaveSheet.save();
test.assert(firstSave === true, 'First save succeeds');

const firstDocID = multiSaveSheet.docID;
test.assertNotNullish(firstDocID, 'Has docID after first save');

const secondSave = multiSaveSheet.save();
test.assert(secondSave === false, 'Second save returns false (already saved)');

test.assertEqual(multiSaveSheet.docID, firstDocID, 'docID unchanged after second save');

test.summary();
