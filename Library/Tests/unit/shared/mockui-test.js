require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");

const test = new TestAssertions('MockUI Comprehensive Tests');

test.section('MockUI Creation and Initialization');

/** @type {MockUI} */
let mockUI;
test.assertDoesNotThrow(() => {
  mockUI = createMockUI({ debug: false });
}, 'Creating MockUI does not throw');

test.assertNotNullish(mockUI, 'MockUI instance created');
test.assertType(mockUI, 'MockUI', 'Is MockUI instance');

test.assert(mockUI.debug === false, 'Debug mode set correctly');
test.assertArrayLength(mockUI.interactions, 0, 'No interactions initially');

test.section('Display Prompt');

const promptConfig = {
  title: 'Test Prompt',
  message: 'Please enter a value',
  defaultValue: 'default text'
};

let promptResult;
test.assertDoesNotThrow(() => {
  promptResult = mockUI.displayPrompt(promptConfig);
}, 'displayPrompt does not throw');

test.assertEqual(promptResult, 'default text', 'Returns default value');

test.assertArrayLength(mockUI.interactions, 1, 'Interaction tracked');
test.assertEqual(mockUI.interactions[0].type, 'prompt', 'Interaction type is prompt');
test.assertEqual(mockUI.interactions[0].config.title, 'Test Prompt', 'Config captured');

test.section('Display Prompt - No Default Value');

mockUI.clearInteractions();

const promptNoDefault = {
  title: 'No Default',
  message: 'Enter something'
};

const noDefaultResult = mockUI.displayPrompt(promptNoDefault);

test.assertNullish(noDefaultResult, 'Returns null when no default value');
test.assertArrayLength(mockUI.interactions, 1, 'Interaction tracked');

test.section('Display Error Message');

mockUI.clearInteractions();

const errorConfig = {
  errorMessage: 'This is an error!'
};

test.assertDoesNotThrow(() => {
  mockUI.displayErrorMessage(errorConfig);
}, 'displayErrorMessage does not throw');

test.assertArrayLength(mockUI.interactions, 1, 'Error interaction tracked');
test.assertEqual(mockUI.interactions[0].type, 'error', 'Interaction type is error');
test.assertEqual(mockUI.interactions[0].config.errorMessage, 'This is an error!', 'Error message captured');

test.section('Display Success Message');

mockUI.clearInteractions();

const successConfig = {
  successMessage: 'Operation successful!'
};

test.assertDoesNotThrow(() => {
  mockUI.displaySuccessMessage(successConfig);
}, 'displaySuccessMessage does not throw');

test.assertArrayLength(mockUI.interactions, 1, 'Success interaction tracked');
test.assertEqual(mockUI.interactions[0].type, 'success', 'Interaction type is success');
test.assertEqual(mockUI.interactions[0].config.successMessage, 'Operation successful!', 'Success message captured');

test.section('Build Menu - Configured Response');

mockUI.clearInteractions();
mockUI.setPromptResponse('Select Option', { button: 'Option 2', fieldValues: { size: 'Medium' } });

const menuSettings = {
  menuTitle: 'Select Option',
  menuItems: [
    { type: 'button', data: { name: 'Option 1', value: 'Option 1' } },
    { type: 'button', data: { name: 'Option 2', value: 'Option 2' } },
  ]
};

/** @type {Object} */
let menu;
test.assertDoesNotThrow(() => {
  menu = mockUI.buildMenu(menuSettings);
}, 'buildMenu does not throw');

test.assert(menu.show() === true, 'show() returns true when a response is configured');
test.assertEqual(menu.buttonPressed, 'Option 2', 'Returns configured button');
test.assertEqual(menu.fieldValues.size, 'Medium', 'Returns configured field value');

test.assertArrayLength(mockUI.interactions, 1, 'Menu interaction tracked');
test.assertEqual(mockUI.interactions[0].type, 'buildMenu', 'Interaction type is buildMenu');
test.assertEqual(mockUI.interactions[0].menuSettings.menuTitle, 'Select Option', 'Menu title captured');

test.section('Build Menu - No Response (Cancelled)');

mockUI.clearInteractions();

const unansweredMenu = mockUI.buildMenu({ menuTitle: 'Choose One', menuItems: [] });

test.assert(unansweredMenu.show() === false, 'show() returns false when no response is configured');
test.assertNullish(unansweredMenu.buttonPressed, 'No button pressed when cancelled');

test.section('Get Interactions by Type');

mockUI.clearInteractions();

mockUI.displayPrompt({ title: 'Prompt 1' });
mockUI.displayErrorMessage({ errorMessage: 'Error 1' });
mockUI.displayPrompt({ title: 'Prompt 2' });
mockUI.displaySuccessMessage({ successMessage: 'Success 1' });
mockUI.buildMenu({ menuTitle: 'Menu 1', menuItems: [] });
mockUI.displayErrorMessage({ errorMessage: 'Error 2' });

test.assertArrayLength(mockUI.interactions, 6, 'All interactions tracked');

const promptInteractions = mockUI.getInteractionsByType('prompt');
test.assertArrayLength(promptInteractions, 2, 'Two prompt interactions');

const errorInteractions = mockUI.getInteractionsByType('error');
test.assertArrayLength(errorInteractions, 2, 'Two error interactions');

const successInteractions = mockUI.getInteractionsByType('success');
test.assertArrayLength(successInteractions, 1, 'One success interaction');

const menuInteractions = mockUI.getInteractionsByType('buildMenu');
test.assertArrayLength(menuInteractions, 1, 'One menu interaction');

test.section('Clear Interactions');

test.assert(mockUI.interactions.length > 0, 'Has interactions before clear');

mockUI.clearInteractions();

test.assertArrayLength(mockUI.interactions, 0, 'Interactions cleared');

mockUI.displayPrompt({ title: 'After Clear' });
test.assertArrayLength(mockUI.interactions, 1, 'New interactions tracked after clear');

test.section('Debug Mode');

const debugUI = createMockUI({ debug: true });

test.assert(debugUI.debug === true, 'Debug mode enabled');

test.assertDoesNotThrow(() => {
  debugUI.displayPrompt({ title: 'Debug Prompt' });
  debugUI.displayErrorMessage({ errorMessage: 'Debug Error' });
  debugUI.displaySuccessMessage({ successMessage: 'Debug Success' });
  debugUI.buildMenu({ menuTitle: 'Debug Menu', menuItems: [] });
}, 'Debug mode does not break functionality');

test.assertArrayLength(debugUI.interactions, 4, 'Debug mode tracks interactions');

test.section('Multiple MockUI Instances');

const ui1 = createMockUI({ debug: false });
const ui2 = createMockUI({ debug: true });

ui1.displayPrompt({ title: 'UI1 Prompt' });
ui2.displayPrompt({ title: 'UI2 Prompt' });

test.assertArrayLength(ui1.interactions, 1, 'UI1 has 1 interaction');
test.assertArrayLength(ui2.interactions, 1, 'UI2 has 1 interaction');

test.assertEqual(ui1.interactions[0].config.title, 'UI1 Prompt', 'UI1 interaction is separate');
test.assertEqual(ui2.interactions[0].config.title, 'UI2 Prompt', 'UI2 interaction is separate');

test.section('Complex Menu Configuration');

mockUI.clearInteractions();
mockUI.setPromptResponse('Complex', { button: 'Save', fieldValues: { destination: 'Drafts' } });

const complexMenu = {
  menuTitle: 'Complex Menu',
  menuMessage: 'Choose wisely',
  isCancellable: true,
  menuItems: [
    { type: 'picker', data: { name: 'destination', label: 'Destination', columns: [['Drafts', 'Ulysses']] } },
    { type: 'button', data: { name: 'Save', value: 'Save' } },
  ]
};

const complexResult = mockUI.buildMenu(complexMenu);

test.assertEqual(complexResult.buttonPressed, 'Save', 'Partial title match finds configured response');
test.assertEqual(complexResult.fieldValues.anyPickerKey, 'Drafts', 'Unknown field keys fall back to destination');

const menuInteraction = mockUI.interactions[0];
test.assertEqual(menuInteraction.menuSettings.menuTitle, 'Complex Menu', 'Title preserved');
test.assertEqual(menuInteraction.menuSettings.menuMessage, 'Choose wisely', 'Message preserved');
test.assert(menuInteraction.menuSettings.isCancellable === true, 'isCancellable preserved');
test.assertArrayLength(menuInteraction.menuSettings.menuItems, 2, 'All menu items preserved');

test.section('Edge Cases - Empty Configurations');

mockUI.clearInteractions();

test.assertDoesNotThrow(() => {
  const emptyPrompt = mockUI.displayPrompt({});
  test.assertNullish(emptyPrompt, 'Empty prompt config returns null');
}, 'Empty prompt config handled');

test.assertDoesNotThrow(() => {
  mockUI.displayErrorMessage({});
}, 'Empty error config handled');

test.assertDoesNotThrow(() => {
  mockUI.displaySuccessMessage({});
}, 'Empty success config handled');

test.assertDoesNotThrow(() => {
  const emptyMenu = mockUI.buildMenu({ menuItems: [] });
  test.assert(emptyMenu.show() === false, 'Empty menu shows as cancelled');
}, 'Empty menu settings handled');

test.section('Interaction Data Integrity');

mockUI.clearInteractions();

const testConfig = {
  title: 'Data Test',
  extra: { key: 'value' }
};

mockUI.displayPrompt(testConfig);

const capturedConfig = mockUI.interactions[0].config;
test.assertEqual(capturedConfig.title, 'Data Test', 'Title captured');
test.assertNotNullish(capturedConfig.extra, 'Extra data captured');
test.assertEqual(capturedConfig.extra.key, 'value', 'Nested data captured');

test.section('Verify No Side Effects');

const originalConfig = {
  menuTitle: 'Original',
  menuItems: [{ type: 'button', data: { name: 'A', value: 'A' } }]
};

const configCopy = JSON.parse(JSON.stringify(originalConfig));

mockUI.buildMenu(originalConfig);

test.assertEqual(JSON.stringify(originalConfig), JSON.stringify(configCopy), 'Config not modified');

test.section('Interaction Order');

mockUI.clearInteractions();

mockUI.displayPrompt({ title: 'First' });
mockUI.displayErrorMessage({ errorMessage: 'Second' });
mockUI.displaySuccessMessage({ successMessage: 'Third' });

test.assertEqual(mockUI.interactions[0].type, 'prompt', 'First interaction is prompt');
test.assertEqual(mockUI.interactions[1].type, 'error', 'Second interaction is error');
test.assertEqual(mockUI.interactions[2].type, 'success', 'Third interaction is success');

test.assertEqual(mockUI.interactions[0].config.title, 'First', 'Order preserved');
test.assertEqual(mockUI.interactions[1].config.errorMessage, 'Second', 'Order preserved');
test.assertEqual(mockUI.interactions[2].config.successMessage, 'Third', 'Order preserved');

test.summary();
