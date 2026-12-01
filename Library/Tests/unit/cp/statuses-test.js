require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/testData.js");
require("../Tests/fixtures/mocks.js");

require("shared/core/ServiceContainer.js");

require("modules/cp/core/Statuses.js");

const test = new TestAssertions('Statuses Comprehensive Unit Tests');

test.section('Setup and Configuration');

const container = ServiceContainer.getInstance();
container.reset();

const testData = getCPTestData();
const testSettings = testData.settings;

const mockUI = createMockUI({ debug: false });
container.register('cpUI', () => mockUI, true);

const dependencies = {
  ui: mockUI,
  settings: testSettings,
  tableName: 'table1',
};

const statuses = new Statuses(dependencies);

test.assertNotNullish(statuses, 'Statuses instance created');

test.section('Initialization');

test.assertNotNullish(statuses.statusList, 'Status list initialized');
test.assertType(statuses.statusList, 'Array', 'Status list is an array');

test.section('Status List Contents');

const expectedStatuses = testSettings.statuses.statusList;
test.assertEqual(
  statuses.statusList.length,
  expectedStatuses.length,
  'Status list has correct length'
);

test.info(`Expected statuses: ${expectedStatuses.join(', ')}`);

expectedStatuses.forEach((status) => {
  test.assertContains(statuses.statusList, status, `Status list contains "${status}"`);
});

test.assertContains(statuses.statusList, 'Developing', 'Contains "Developing" status');
test.assertContains(statuses.statusList, 'Drafting', 'Contains "Drafting" status');
test.assertContains(statuses.statusList, 'Writing', 'Contains "Writing" status');
test.assertContains(statuses.statusList, 'Editing', 'Contains "Editing" status');
test.assertContains(statuses.statusList, 'Polishing', 'Contains "Polishing" status');
test.assertContains(statuses.statusList, 'On Deck', 'Contains "On Deck" status');

test.section('Get Current Status');

const findWriting = (status) => status === 'Writing';
const currentStatus = statuses.getCurrentStatus(findWriting);

test.assertEqual(currentStatus, 'Writing', 'getCurrentStatus finds "Writing"');

const findDrafting = (status) => status.includes('Draft');
const multipleStatuses = statuses.getCurrentStatus(findDrafting);

test.assertNotNullish(multipleStatuses, 'getCurrentStatus returns result for multiple matches');
test.info(`Statuses containing "Draft": ${multipleStatuses}`);

const findNone = (status) => status === 'NonexistentStatus';
const noStatus = statuses.getCurrentStatus(findNone);

test.assertEqual(noStatus, '', 'getCurrentStatus returns empty string when no match');

test.section('Status Selection UI');

test.assertType(statuses.select, 'function', 'select() method exists');
test.info('Note: Full select() testing requires Drafts environment');

test.section('Generate Status Menu Items');

const menuItems = statuses.generateStatusMenuItems('Writing');

test.assertNotNullish(menuItems, 'generateStatusMenuItems returns result');
test.assertType(menuItems, 'Array', 'Returns an array');

test.info(`Menu items generated: ${menuItems.length} items`);

test.assertEqual(menuItems[0].type, 'button', 'First item is a button');
test.assertEqual(menuItems[0].data.name, '<< Back', 'First item is Back button');
test.assertEqual(menuItems[0].data.value, 'back', 'Back button value is "back"');
test.assert(menuItems[0].data.isDefault === true, 'Back button is default');

if (menuItems.length > 1) {
  test.assertEqual(menuItems[1].type, 'button', 'Second item is a button');
  test.assertEqual(menuItems[1].data.name, 'Editing', 'Second item is "Editing"');
  test.assertEqual(menuItems[1].data.value, 'Editing', 'Editing button value is "Editing"');
}

if (menuItems.length > 2) {
  test.assertEqual(menuItems[2].data.name, 'Polishing', 'Third item is "Polishing"');
  test.assertEqual(menuItems[3].data.name, 'On Deck', 'Fourth item is "On Deck"');
}

test.section('Generate Menu Items - Different Starting Points');

const fromFirst = statuses.generateStatusMenuItems('Developing');
test.assert(fromFirst.length > 1, 'Items generated from first status');
test.info(`From "Developing": ${fromFirst.length} items (including Back button)`);

const fromLast = statuses.generateStatusMenuItems('On Deck');
test.assertEqual(fromLast.length, 1, 'Only Back button when starting from last status');

const fromMiddle = statuses.generateStatusMenuItems('Drafting');
test.assert(fromMiddle.length > 1, 'Items generated from middle status');
test.info(`From "Drafting": ${fromMiddle.length} items`);

test.section('Edge Cases');

const fromNonexistent = statuses.generateStatusMenuItems('NonexistentStatus');
test.assertNotNullish(fromNonexistent, 'Handles nonexistent status gracefully');
test.info(`From nonexistent status: ${fromNonexistent.length} items`);

const alwaysTrue = () => true;
const allStatuses = statuses.getCurrentStatus(alwaysTrue);
test.assert(allStatuses.includes('Writing'), 'Can match all statuses');

const alwaysFalse = () => false;
const noneStatuses = statuses.getCurrentStatus(alwaysFalse);
test.assertEqual(noneStatuses, '', 'Returns empty string when no match');

test.section('Dependency Injection Verification');

test.info('Dependencies injected via constructor');
test.info('UI and settings are private fields');

test.section('Status List Immutability');

const originalLength = statuses.statusList.length;
const originalFirst = statuses.statusList[0];

statuses.generateStatusMenuItems('Writing');

test.assertEqual(statuses.statusList.length, originalLength, 'Status list length unchanged');
test.assertEqual(statuses.statusList[0], originalFirst, 'First status unchanged');

test.summary();
