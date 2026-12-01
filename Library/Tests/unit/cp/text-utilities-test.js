require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/testData.js");

require("modules/cp/utils/TextUtilities.js");

const test = new TestAssertions('TextUtilities Unit Test');

const testData = createCPTestData();
const scenario = testData.getScenario('simpleTextUtilities');

test.section('Initialization');

let textUtils;
test.assertDoesNotThrow(() => {
  textUtils = new TextUtilities();
}, 'TextUtilities instantiates without error');

test.assertNotNullish(textUtils, 'TextUtilities instance is not null');
test.assertType(textUtils, 'TextUtilities', 'Instance is of type TextUtilities');

test.section('capitalizeTags Method');

const inputTags = scenario.inputTags;
const expectedTags = scenario.expectedTags;

let capitalizedTags;
test.assertDoesNotThrow(() => {
  capitalizedTags = textUtils.capitalizeTags(inputTags);
}, 'capitalizeTags executes without error');

test.assertType(capitalizedTags, 'Array', 'capitalizeTags returns an array');
test.assertEqual(capitalizedTags.length, expectedTags.length, 'Output array has correct length');

test.section('Tag Capitalization Verification');

expectedTags.forEach((expectedTag, index) => {
  test.assertEqual(
    capitalizedTags[index],
    expectedTag,
    `Tag ${index}: "${inputTags[index]}" → "${expectedTag}"`
  );
});

test.section('Edge Cases');

test.assertDoesNotThrow(() => {
  const emptyResult = textUtils.capitalizeTags([]);
}, 'capitalizeTags handles empty array');

const emptyResult = textUtils.capitalizeTags([]);
test.assertEqual(emptyResult.length, 0, 'Empty array returns empty array');

test.section('Additional Tag Formats');

const additionalTests = [
  { input: ['lowercase'], expected: ['Lowercase'] },
  { input: ['UPPERCASE'], expected: ['UPPERCASE'] },
  { input: ['Mixed Case'], expected: ['Mixed Case'] },
  { input: ['multi word tag'], expected: ['Multi Word Tag'] },
];

additionalTests.forEach(({ input, expected }) => {
  const result = textUtils.capitalizeTags(input);
  test.assertEqual(
    result[0],
    expected[0],
    `"${input[0]}" → "${expected[0]}"`
  );
});

test.section('Input Validation');

test.assertDoesNotThrow(() => {
  textUtils.capitalizeTags(['test']);
}, 'Accepts valid string array');

test.summary();
