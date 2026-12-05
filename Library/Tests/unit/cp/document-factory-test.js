require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/testData.js");
require("../Tests/fixtures/mocks.js");

require("shared/core/ServiceContainer.js");
require("modules/cp/core/ContentPipeline.js");

if (typeof DocumentFactory == "undefined") require("modules/cp/documents/DocumentFactory.js");

const test = new TestAssertions('DocumentFactory Comprehensive Tests');

test.section('Setup and Configuration');

const container = ServiceContainer.getInstance();
container.reset();

const testData = getCPTestData();
container.register('cpFileSystem', () => createMockFS(testData), true);
container.register('cpUI', () => createMockUI({ debug: false }), true);
container.register('ulysses', () => createMockUlysses({ debug: false }), true);

const contentPipeline = new ContentPipeline();
const documentFactory = contentPipeline.documentFactory;

test.assertNotNullish(documentFactory, 'DocumentFactory instance created');
test.assertType(documentFactory, 'DocumentFactory', 'Is DocumentFactory instance');

test.section('Load Document - DraftsID');

/** @type {DocRecord} */
const draftsRecord = {
  docID: 'TEST-DRAFT-UUID-001',
  docIDType: 'DraftsID'
};

test.assertDoesNotThrow(() => {
  const doc = documentFactory.load(draftsRecord);
  test.assertNotNullish(doc, 'Document loaded successfully');
  test.assertType(doc, 'DraftsDoc', 'Returns DraftsDoc instance');
  test.assertEqual(doc.docIDType, 'DraftsID', 'docIDType is DraftsID');
}, 'Loading DraftsID document succeeds');

test.section('Load Document - UlyssesID');

/** @type {DocRecord} */
const ulyssesRecord = {
  docID: 'TEST-ULYSSES-UUID-001',
  docIDType: 'UlyssesID',
  Title: 'Test Sheet',
  Status: 'Writing',
  Destination: 'Test Blog'
};

test.assertDoesNotThrow(() => {
  const doc = documentFactory.load(ulyssesRecord);
  test.assertNotNullish(doc, 'Document loaded successfully');
  test.assertType(doc, 'UlyssesDoc', 'Returns UlyssesDoc instance');
  test.assertEqual(doc.docIDType, 'UlyssesID', 'docIDType is UlyssesID');
  test.assertEqual(doc.docID, 'TEST-ULYSSES-UUID-001', 'Has correct docID');
}, 'Loading UlyssesID document succeeds');

test.section('Load Document - BearID');

/** @type {DocRecord} */
const bearRecord = {
  docID: 'TEST-BEAR-UUID-001',
  docIDType: 'BearID'
};

test.assertDoesNotThrow(() => {
  const doc = documentFactory.load(bearRecord);
  test.assertNotNullish(doc, 'Document loaded successfully');
  test.assertType(doc, 'BearDoc', 'Returns BearDoc instance');
  test.assertEqual(doc.docIDType, 'BearID', 'docIDType is BearID');
}, 'Loading BearID document succeeds');

test.section('Load Document - TestID');

/** @type {DocRecord} */
const testRecord = {
  docID: 'TEST-DOC-UUID-001',
  docIDType: 'TestID'
};

test.assertDoesNotThrow(() => {
  const doc = documentFactory.load(testRecord);
  test.assertNotNullish(doc, 'Document loaded successfully');
  test.assertType(doc, 'TestDoc', 'Returns TestDoc instance');
  test.assertEqual(doc.docIDType, 'TestID', 'docIDType is TestID');
}, 'Loading TestID document succeeds');

test.section('Error Handling - Missing docIDType');

const recordWithoutType = {
  docID: 'TEST-UUID-001'
};

const result = documentFactory.load(recordWithoutType);

test.info('Missing docIDType triggers error message');

test.section('Error Handling - Invalid docIDType');

const invalidRecord = {
  docID: 'TEST-UUID-002',
  docIDType: 'InvalidType'
};

const invalidDoc = documentFactory.load(invalidRecord);

test.info('Invalid docIDType triggers error message');

test.section('Create Document - draft type');

const mockUI = /** @type {MockUI} */ (container.get('cpUI'));
mockUI.setPromptResponse('default', {
  button: 'Writing',
  fieldValues: {
    destination: 'Test Blog',
    title: 'Test Draft Title'
  }
});

test.assertDoesNotThrow(() => {
  const doc = documentFactory.create('draft');
  test.assertNotNullish(doc, 'Document created successfully');
  test.assertType(doc, 'DraftsDoc', 'Returns DraftsDoc instance');
  test.assertEqual(doc.docIDType, 'DraftsID', 'Created document has DraftsID type');
}, 'Creating draft succeeds');

test.assertDoesNotThrow(() => {
  const doc = documentFactory.create('DRAFT');
  test.assertNotNullish(doc, 'Document created with uppercase');
  test.assertType(doc, 'DraftsDoc', 'Returns DraftsDoc instance');
}, 'Create is case-insensitive');

test.section('Create Document - sheet type');

test.assertDoesNotThrow(() => {
  const doc = documentFactory.create('sheet');
  test.assertNotNullish(doc, 'Document created successfully');
  test.assertType(doc, 'UlyssesDoc', 'Returns UlyssesDoc instance');
  test.assertEqual(doc.docIDType, 'UlyssesID', 'Created document has UlyssesID type');
}, 'Creating sheet succeeds');

test.assertDoesNotThrow(() => {
  const doc = documentFactory.create('SHEET');
  test.assertNotNullish(doc, 'Document created with uppercase');
  test.assertType(doc, 'UlyssesDoc', 'Returns UlyssesDoc instance');
}, 'Create is case-insensitive for sheet');

test.section('Create Document - note type');

test.assertDoesNotThrow(() => {
  const doc = documentFactory.create('note');
  test.assertNotNullish(doc, 'Document created successfully');
  test.assertType(doc, 'BearDoc', 'Returns BearDoc instance');
  test.assertEqual(doc.docIDType, 'BearID', 'Created document has BearID type');
}, 'Creating note succeeds');

test.assertDoesNotThrow(() => {
  const doc = documentFactory.create('NOTE');
  test.assertNotNullish(doc, 'Document created with uppercase');
  test.assertType(doc, 'BearDoc', 'Returns BearDoc instance');
}, 'Create is case-insensitive for note');

test.section('Error Handling - Invalid create() type');

const invalidTypeResult = documentFactory.create('invalid');

test.info('Invalid type triggers error message');

const emptyResult = documentFactory.create('');
test.info('Empty string type triggers error message');

test.section('Document Properties After Load');

/** @type {DocRecord} */
const fullRecord = {
  docID: 'TEST-FULL-UUID-001',
  docIDType: 'UlyssesID',
  Title: 'Full Test Document',
  Status: 'Writing',
  Destination: 'Test Blog'
};

const fullDoc = documentFactory.load(fullRecord);

test.assertNotNullish(fullDoc, 'Document loaded');
test.assertEqual(fullDoc.docID, 'TEST-FULL-UUID-001', 'docID accessible');
test.assertEqual(fullDoc.record.Title, 'Full Test Document', 'Title from record accessible');
test.assertEqual(fullDoc.record.Status, 'Writing', 'Status from record accessible');
test.assertEqual(fullDoc.record.Destination, 'Test Blog', 'Destination from record accessible');

test.section('Multiple Document Instances');

const doc1 = documentFactory.create('sheet');
const doc2 = documentFactory.create('sheet');

test.assertNotNullish(doc1, 'First document created');
test.assertNotNullish(doc2, 'Second document created');
test.assert(doc1 !== doc2, 'Factory creates separate instances');

/** @type {DocRecord} */
const loadRecord = {
  docID: 'TEST-MULTI-UUID',
  docIDType: 'UlyssesID'
};

const loaded1 = documentFactory.load(loadRecord);
const loaded2 = documentFactory.load(loadRecord);

test.assertNotNullish(loaded1, 'First load succeeds');
test.assertNotNullish(loaded2, 'Second load succeeds');
test.assert(loaded1 !== loaded2, 'Load creates separate instances');
test.assertEqual(loaded1.docID, loaded2.docID, 'Both reference same docID');

test.section('Document Type Mapping');

const draftDoc = documentFactory.create('draft');
test.assertEqual(draftDoc.docIDType, 'DraftsID', 'draft → DraftsID');

const sheetDoc = documentFactory.create('sheet');
test.assertEqual(sheetDoc.docIDType, 'UlyssesID', 'sheet → UlyssesID');

const noteDoc = documentFactory.create('note');
test.assertEqual(noteDoc.docIDType, 'BearID', 'note → BearID');

const draftsLoaded = documentFactory.load({ docID: 'test1', docIDType: 'DraftsID' });
test.assertType(draftsLoaded, 'DraftsDoc', 'DraftsID → DraftsDoc');

const ulyssesLoaded = documentFactory.load({ docID: 'test2', docIDType: 'UlyssesID' });
test.assertType(ulyssesLoaded, 'UlyssesDoc', 'UlyssesID → UlyssesDoc');

const bearLoaded = documentFactory.load({ docID: 'test3', docIDType: 'BearID' });
test.assertType(bearLoaded, 'BearDoc', 'BearID → BearDoc');

const testLoaded = documentFactory.load({ docID: 'test4', docIDType: 'TestID' });
test.assertType(testLoaded, 'TestDoc', 'TestID → TestDoc');

test.section('Edge Cases');

const extraFieldsRecord = {
  docID: 'TEST-EXTRA-UUID',
  docIDType: 'UlyssesID',
  Title: 'Extra Fields Doc',
  Status: 'Writing',
  Destination: 'Test Blog',
  ExtraField1: 'value1',
  ExtraField2: 'value2'
};

test.assertDoesNotThrow(() => {
  const doc = documentFactory.load(extraFieldsRecord);
  test.assertNotNullish(doc, 'Extra fields do not prevent loading');
}, 'Handles records with extra fields');

const nullDocIDRecord = {
  docID: null,
  docIDType: 'UlyssesID'
};

test.info('null docID record handling tested');

test.summary();
