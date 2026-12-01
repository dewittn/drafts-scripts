require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/testData.js");
require("../Tests/fixtures/mocks.js");

require("shared/core/ServiceContainer.js");
require("modules/cp/core/ContentPipeline.js");

if (typeof Destinations == "undefined") require("modules/cp/core/Destinations.js");

const test = new TestAssertions('Destinations Comprehensive Unit Tests');

test.section('Setup and Configuration');

const container = ServiceContainer.getInstance();
container.reset();

const testData = getCPTestData();
const testSettings = testData.settings;
const destinationsData = testData.destinations;

const mockUI = createMockUI({ debug: false });
const mockFS = createMockFS(testData);
container.register('cpUI', () => mockUI, true);
container.register('cpFileSystem', () => mockFS, true);

const contentPipeline = new ContentPipeline();
const destinations = contentPipeline.destinations;

test.assertNotNullish(destinations, 'Destinations instance created');

test.section('Initialization');

test.assertNotNullish(destinations.data, 'Destinations data initialized');
test.assertType(destinations.data, 'Object', 'Destinations data is an object');

test.assertNotNullish(destinations.keys, 'Destinations keys initialized');
test.assertType(destinations.keys, 'Array', 'Destinations keys is an array');

test.section('Destinations Keys Contents');

const keys = destinations.keys;

test.assert(keys.length > 0, 'Has destination keys');
test.info(`Found ${keys.length} destinations`);
test.info(`Destinations: ${keys.join(', ')}`);

const expectedDests = Object.keys(destinationsData.table1).filter(key => key !== 'inbox');

test.assert(keys.length >= expectedDests.length, 'Has all expected destinations');

expectedDests.forEach((destName) => {
  test.assertContains(keys, destName, `Destinations contains "${destName}"`);
});

test.assertContains(keys, 'Test Newsletter', 'Contains "Test Newsletter"');
test.assertContains(keys, 'Test Blog', 'Contains "Test Blog"');
test.assertContains(keys, 'Test Studio', 'Contains "Test Studio"');

test.section('Key Validation');

test.assert(destinations.isValidKey('Test Blog'), '"Test Blog" is valid');
test.assert(destinations.isValidKey('Test Newsletter'), '"Test Newsletter" is valid');
test.assert(destinations.isValidKey('Test Studio'), '"Test Studio" is valid');

test.assert(!destinations.isValidKey('InvalidDestination'), 'Rejects invalid destination');
test.assert(!destinations.isValidKey(''), 'Rejects empty string');
test.assert(!destinations.isValidKey(null), 'Rejects null');
test.assert(!destinations.isValidKey(undefined), 'Rejects undefined');

test.section('Get Current Destination');

const findBlog = (dest) => dest === 'Test Blog';
const currentDest = destinations.getCurrentDestination(findBlog);

test.assertEqual(currentDest, 'Test Blog', 'getCurrentDestination finds "Test Blog"');

const findTest = (dest) => dest.includes('Test');
const multipleFirst = destinations.getCurrentDestination(findTest);

test.assertNotNullish(multipleFirst, 'getCurrentDestination returns result for multiple matches');
test.info(`Destinations containing "Test": ${multipleFirst}`);

const findNone = (dest) => dest === 'NonexistentDest';
const noDest = destinations.getCurrentDestination(findNone);

test.assertEqual(noDest, '', 'getCurrentDestination returns empty string when no match');

test.section('Lookup Group ID');

const blogGroupID = destinations.lookupGroupID('Test Blog');
test.assertNotNullish(blogGroupID, '"Test Blog" has groupID');
test.assertEqual(blogGroupID, 'TEST-BLOG-ID-001', 'Correct groupID returned');

const newsletterGroupID = destinations.lookupGroupID('Test Newsletter');
test.assertNotNullish(newsletterGroupID, '"Test Newsletter" has groupID');
test.assertEqual(newsletterGroupID, 'TEST-NEWSLETTER-ID-001', 'Correct newsletter groupID');

const invalidGroupID = destinations.lookupGroupID('InvalidDest');
test.assertNullish(invalidGroupID, 'Invalid destination returns undefined for groupID');

test.section('Lookup Template');

const blogTemplate = destinations.lookupTemplate('Test Blog');
test.assertNotNullish(blogTemplate, '"Test Blog" has template');
test.assertEqual(blogTemplate, 'blogPost', 'Correct template returned');

const newsletterTemplate = destinations.lookupTemplate('Test Newsletter');
test.assertNotNullish(newsletterTemplate, '"Test Newsletter" has template');
test.assertEqual(newsletterTemplate, 'newsletter', 'Correct newsletter template');

const studioTemplate = destinations.lookupTemplate('Test Studio');
test.assertNullish(studioTemplate, '"Test Studio" has no template (returns undefined)');

const invalidTemplate = destinations.lookupTemplate('InvalidDest');
test.assertNullish(invalidTemplate, 'Invalid destination returns undefined for template');

test.section('Lookup Draft Action');

const newsletterAction = destinations.lookupAction('Test Newsletter');
test.assertNotNullish(newsletterAction, '"Test Newsletter" has action');
test.assertEqual(newsletterAction, 'Show Alert', 'Correct action returned');

const blogAction = destinations.lookupAction('Test Blog');
test.assertNullish(blogAction, '"Test Blog" has no action (returns undefined)');

const invalidAction = destinations.lookupAction('InvalidDest');
test.assertNullish(invalidAction, 'Invalid destination returns undefined for action');

test.section('Lookup Airtable Destination Name');

const blogAirtable = destinations.lookupAirTableDestinationName('Test Blog');
test.assertNotNullish(blogAirtable, '"Test Blog" has Airtable name');
test.assertEqual(blogAirtable, 'Blog.Posts', 'Correct Airtable name returned');

const newsletterAirtable = destinations.lookupAirTableDestinationName('Test Newsletter');
test.assertNotNullish(newsletterAirtable, '"Test Newsletter" has Airtable name');
test.assertEqual(newsletterAirtable, 'Newsletter', 'Correct newsletter Airtable name');

const studioAirtable = destinations.lookupAirTableDestinationName('Test Studio');
test.assertNotNullish(studioAirtable, '"Test Studio" returns title-cased name');
test.assertEqual(studioAirtable, 'Coto.Studio', 'Uses airtableName from test data');

test.section('Get Scrub Text');

const blogScrubText = destinations.getScrubText('Test Blog');
test.assertNotNullish(blogScrubText, '"Test Blog" has scrub text');
test.assertEqual(blogScrubText, 'Blog: ', 'Correct scrub text returned');

const newsletterScrubText = destinations.getScrubText('Test Newsletter');
test.assertNullish(newsletterScrubText, '"Test Newsletter" has no scrub text (returns undefined)');

const invalidScrubText = destinations.getScrubText('InvalidDest');
test.assertNullish(invalidScrubText, 'Invalid destination returns undefined for scrub text');

test.section('Get Info From Key');

const blogInfo = destinations.getInfoFromKey('Test Blog');
test.assertNotNullish(blogInfo, '"Test Blog" returns info');
test.assertType(blogInfo, 'Object', 'Info is an object');
test.assertNotNullish(blogInfo.groupID, 'Info contains groupID');
test.assertEqual(blogInfo.groupID, 'TEST-BLOG-ID-001', 'Correct groupID in info');

const invalidInfo = destinations.getInfoFromKey('InvalidDest');
test.assertNotNullish(invalidInfo, 'Invalid destination returns default info');
test.assertNullish(invalidInfo.groupID, 'Invalid destination info has null groupID');

test.section('Lookup Document Conversion Data');

const conversionData = destinations.lookupDocConvertionData('Test Blog', 'Publishing');
test.assertNotNullish(conversionData, 'Returns conversion data');
test.assertType(conversionData, 'Object', 'Conversion data is an object');

test.assert('covertDoc' in conversionData, 'Has covertDoc property');
test.assert('newDocType' in conversionData, 'Has newDocType property');

test.info('Conversion data structure verified');

test.section('Data Access');

const data = destinations.data;
test.assertNotNullish(data, 'Can access data');
test.assertType(data, 'Object', 'Data is an object');

test.assertNotNullish(data['Test Blog'], 'Test Blog in data');
test.assertNotNullish(data['Test Newsletter'], 'Test Newsletter in data');
test.assertNotNullish(data['Test Studio'], 'Test Studio in data');

test.assertNotNullish(data['inbox'], 'Inbox exists in data');
test.assertNotNullish(data['inbox'].groupID, 'Inbox has groupID');

test.section('Keys Array Verification');

const keysArray = destinations.keys;

test.assertType(keysArray, 'Array', 'Keys is an array');
test.assert(keysArray.length > 0, 'Keys array not empty');

keysArray.forEach((key) => {
  test.assert(destinations.isValidKey(key), `Key "${key}" is valid`);
});

test.section('Edge Cases');

const lowerCaseLookup = destinations.lookupAirTableDestinationName('test blog');
test.info(`Lowercase "test blog" lookup: ${lowerCaseLookup || 'undefined'}`);

const alwaysTrue = () => true;
const allDests = destinations.getCurrentDestination(alwaysTrue);
test.assert(allDests.includes('Test Blog'), 'Can match all destinations');

const alwaysFalse = () => false;
const noneDests = destinations.getCurrentDestination(alwaysFalse);
test.assertEqual(noneDests, '', 'Returns empty string when no match');

test.section('Selection Method');

test.assertType(destinations.select, 'function', 'select() method exists');
test.info('Note: Full select() testing requires Drafts environment');

test.summary();
