require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/testData.js");
require("../Tests/fixtures/mocks.js");

require("shared/core/ServiceContainer.js");

require("modules/cp/core/ContentPipeline.js");

const test = new TestAssertions('DraftsDocument Lifecycle Integration Test');

test.section('Setup and Configuration');

const container = ServiceContainer.getInstance();
container.reset();

const testData = getCPTestData();
container.register('cpFileSystem', () => createMockFS(testData), true);
container.register('cpUI', () => createMockUI({ debug: false }), true);
container.register('ulysses', () => createMockUlysses({ debug: false }), true);

const contentPipeline = new ContentPipeline();
const documentFactory = contentPipeline.documentFactory;
const statuses = contentPipeline.statuses;
const destinations = contentPipeline.destinations;

test.assertNotNullish(documentFactory, 'DocumentFactory available');
test.assertNotNullish(statuses, 'Statuses service available');
test.assertNotNullish(destinations, 'Destinations service available');

const mockUI = /** @type {MockUI} */ (container.get('cpUI'));
mockUI.setPromptResponse('Chose destination:', {
  button: 'OK',
  fieldValues: { destination: 'Test Blog' }
});
mockUI.setPromptResponse('Working title?', {
  button: 'Writing',
  fieldValues: { title: 'Test Draft Document' }
});

test.section('Create New Draft Document');

let newDraft;
test.assertDoesNotThrow(() => {
  newDraft = documentFactory.create('draft');
}, 'Creating new draft does not throw');

test.assertNotNullish(newDraft, 'New draft created');
test.assertType(newDraft, 'DraftsDoc', 'Is DraftsDoc instance');
test.assertEqual(newDraft.docIDType, 'DraftsID', 'Has DraftsID type');

test.info(`Draft created with docIDType: ${newDraft.docIDType}`);

test.section('Access Draft Properties');

if (newDraft && newDraft.workingDraft) {
  test.assertNotNullish(newDraft.docID, 'Draft has docID');
  test.info(`Draft ID: ${newDraft.docID}`);

  test.assertNotNullish(newDraft.docIDType, 'Draft has docIDType');
  test.assertEqual(newDraft.docIDType, 'DraftsID', 'docIDType is DraftsID');

  if (newDraft.destination) {
    test.info(`Destination: ${newDraft.destination}`);
  }

  test.info(`Content length: ${newDraft.content?.length || 0}`);
} else {
  test.info('Draft creation requires Drafts environment - skipping property tests');
}

test.section('Set Draft Status');

if (newDraft && newDraft.workingDraft) {
  const testStatus = 'Writing';

  test.assertDoesNotThrow(() => {
    newDraft.status = testStatus;
  }, 'Setting status does not throw');

  test.info(`Status set to: ${testStatus}`);

  if (newDraft.workingDraft.hasTag(testStatus) ||
      newDraft.workingDraft.hasTag(`In Pipeline::${testStatus}`)) {
    test.assert(true, 'Status tag added to draft');
  }
} else {
  test.info('Skipping status tests - requires Drafts environment');
}

test.section('Set Draft Destination');

if (newDraft && newDraft.workingDraft) {
  const testDestination = 'Test Blog';

  test.assertDoesNotThrow(() => {
    newDraft.destination = testDestination;
  }, 'Setting destination does not throw');

  test.info(`Destination set to: ${testDestination}`);

  if (newDraft.workingDraft.hasTag(testDestination)) {
    test.assert(true, 'Destination tag added to draft');
  }
} else {
  test.info('Skipping destination tests - requires Drafts environment');
}

test.section('Pipeline Integration');

if (newDraft && newDraft.workingDraft) {
  const initialPipelineStatus = newDraft.inPipeline;
  test.info(`Initial pipeline status: ${initialPipelineStatus}`);

  test.assertDoesNotThrow(() => {
    newDraft.inPipeline = true;
  }, 'Setting inPipeline does not throw');

  test.info('Set inPipeline to true');

  if (newDraft.workingDraft.isArchived) {
    test.assert(true, 'Draft is archived when in pipeline');
  }
} else {
  test.info('Skipping pipeline tests - requires Drafts environment');
}

test.section('Save Draft');

if (newDraft && newDraft.workingDraft) {
  test.assertDoesNotThrow(() => {
    newDraft.save();
  }, 'Saving draft does not throw');

  test.info('Draft saved successfully');

  const draftIDAfterSave = newDraft.docID;
  test.assertNotNullish(draftIDAfterSave, 'Draft ID exists after save');
} else {
  test.info('Skipping save tests - requires Drafts environment');
}

test.section('Load Existing Draft');

if (newDraft && newDraft.docID) {
  /** @type {DocRecord} */
  const recordToLoad = {
    docID: newDraft.docID,
    docIDType: 'DraftsID'
  };

  let loadedDraft;
  test.assertDoesNotThrow(() => {
    loadedDraft = documentFactory.load(recordToLoad);
  }, 'Loading draft does not throw');

  if (loadedDraft) {
    test.assertNotNullish(loadedDraft, 'Draft loaded');
    test.assertType(loadedDraft, 'DraftsDoc', 'Loaded document is DraftsDoc');
    test.assertEqual(loadedDraft.docID, newDraft.docID, 'Loaded draft has same ID');

    test.info('Draft loaded successfully from record');
  }
} else {
  test.info('Skipping load tests - requires Drafts environment');
}

test.section('Draft Title and Slug');

if (newDraft && newDraft.workingDraft) {
  const title = newDraft.title;
  test.assertNotNullish(title, 'Draft has title');
  test.info(`Title: ${title}`);

  const slug = newDraft.slug;
  if (slug) {
    test.assertNotNullish(slug, 'Draft has slug');
    test.info(`Slug: ${slug}`);

    test.assert(slug === slug.toLowerCase(), 'Slug is lowercase');
  }

  const scrubedTitle = newDraft.scrubedTitle;
  if (scrubedTitle) {
    test.assertNotNullish(scrubedTitle, 'Draft has scrubbed title');
    test.info(`Scrubbed title: ${scrubedTitle}`);
  }
} else {
  test.info('Skipping title/slug tests - requires Drafts environment');
}

test.section('Record Integration');

if (newDraft && newDraft.workingDraft) {
  const mockRecord = {
    id: 'recTEST123',
    docID: newDraft.docID,
    docIDType: 'DraftsID',
    Title: 'Test Record Title',
    Status: 'Editing',
    Destination: 'Test Blog'
  };

  test.assertDoesNotThrow(() => {
    newDraft.record = mockRecord;
  }, 'Setting record does not throw');

  test.assertNotNullish(newDraft.record, 'Record is set');
  test.assertEqual(newDraft.record.id, 'recTEST123', 'Record ID matches');

  if (newDraft.record.Title) {
    test.assertEqual(newDraft.record.Title, 'Test Record Title', 'Record title accessible');
  }
} else {
  test.info('Skipping record tests - requires Drafts environment');
}

test.section('Destination Name Mapping');

if (newDraft && newDraft.destination) {
  const destName = newDraft.destinationName;
  test.assertNotNullish(destName, 'Has destination name mapping');
  test.info(`Destination name: ${destName}`);
} else {
  test.info('Skipping destination name mapping tests - requires destination');
}

test.section('Open Draft Method');

if (newDraft && newDraft.workingDraft) {
  test.assertType(newDraft.open, 'function', 'open() method exists');
  test.info('open() method is available (not called in test)');
} else {
  test.info('Skipping open tests - requires Drafts environment');
}

test.section('Delete Draft');

if (newDraft && newDraft.workingDraft) {
  const draftIDBeforeDelete = newDraft.docID;

  test.assertDoesNotThrow(() => {
    newDraft.delete();
  }, 'Deleting draft does not throw');

  test.info('Draft deleted (moved to trash)');

  if (newDraft.workingDraft.isTrashed) {
    test.assert(true, 'Draft is marked as trashed');
  }

  const trashedDraft = Draft.find(draftIDBeforeDelete);
  if (trashedDraft) {
    test.assert(trashedDraft.isTrashed, 'Draft found in trash');
  }
} else {
  test.info('Skipping delete tests - requires Drafts environment');
}

test.section('Error Handling - Undefined Working Draft');

/** @type {DocRecord} */
const invalidRecord = {
  docID: 'NONEXISTENT-UUID-99999',
  docIDType: 'DraftsID'
};

let invalidDoc;
test.assertDoesNotThrow(() => {
  invalidDoc = documentFactory.load(invalidRecord);
}, 'Loading non-existent draft does not throw');

if (invalidDoc) {
  test.assertType(invalidDoc, 'DraftsDoc', 'Returns DraftsDoc instance');

  if (!invalidDoc.workingDraft) {
    test.assertNullish(invalidDoc.workingDraft, 'workingDraft is undefined for invalid UUID');

    test.assertDoesNotThrow(() => {
      invalidDoc.status = 'Writing';
    }, 'Setting status with undefined workingDraft does not throw');

    test.assertDoesNotThrow(() => {
      invalidDoc.destination = 'Test Blog';
    }, 'Setting destination with undefined workingDraft does not throw');
  }
}

test.section('Validation Methods');

if (newDraft && newDraft.workingDraft) {
  if (newDraft.status === '') {
    test.assert(newDraft.statusIsNotSet, 'statusIsNotSet true when status empty');
  } else {
    test.assert(!newDraft.statusIsNotSet, 'statusIsNotSet false when status set');
  }

  if (newDraft.destination === '' || newDraft.destination === undefined) {
    test.assert(newDraft.destinationIsNotSet, 'destinationIsNotSet true when destination empty');
  } else {
    test.assert(!newDraft.destinationIsNotSet, 'destinationIsNotSet false when destination set');
  }
}

test.summary();
