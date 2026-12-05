require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("modules/cp/core/Destinations.js");
require("modules/cp/utils/TextUtilities.js");

const test = new TestAssertions("Destinations read from cp/destinations.yaml");

const destinationsFile = loadRepoYAML("cp/destinations.yaml");
const contentKeys = Object.keys(destinationsFile.Content);

function destinationsWith(ui = createMockUI()) {
  return new Destinations(/** @type {DestinationsDependencies} */ ({
    ui,
    fileSystem: { read: () => destinationsFile },
    tableName: "Content",
    textUtilities: new TextUtilities(),
    settings: {
      destinations: {
        destinationsFile: "destinations.json",
        errorMessage2: "No destination was picked.",
        menuPicker: { name: "destination", label: "Destination" },
        menuSettings: { menuTitle: "Chose destination:", menuMessage: "Please select a destination for", menuItems: [] },
      },
    },
  }));
}

const appMessages = (ui) => ui.getInteractionsByType("appMessage").map((entry) => [entry.messageType, entry.message]);

test.section("Converting on a status change");

const destinations = destinationsWith();
const conversions = [
  { destination: "author update", status: "Writing", expected: { covertDoc: true, newDocType: "sheet" }, label: "a capitalized status matches the YAML's lowercase one" },
  { destination: "author update", status: "WRITING", expected: { covertDoc: true, newDocType: "sheet" }, label: "in any case" },
  { destination: "author update", status: "Editing", expected: { covertDoc: false, newDocType: "sheet" }, label: "another status does not convert" },
  { destination: "book review", status: "Writing", expected: { covertDoc: false, newDocType: "note" }, label: "a destination with no conversion status never converts on a status" },
  { destination: "substack", status: "Writing", expected: { covertDoc: false, newDocType: undefined }, label: "an unknown destination does not convert" },
];
for (const { destination, status, expected, label } of conversions) {
  test.assertDeepEqual(destinations.lookupDocConvertionData(destination, status), expected, `${destination}, ${status}: ${label}`);
}

test.section("Destination names");

const names = [
  { destination: "NR.com", expected: "NR.com", label: "a capitalized key finds the lowercase entry and its destinationName" },
  { destination: "Author Update", expected: "Author Update", label: "an entry with no destinationName is title-cased" },
  { destination: "coto.studio", expected: "Coto.Studio", label: "title-casing capitalizes after a dot" },
];
for (const { destination, expected, label } of names) {
  test.assertEqual(destinations.lookupDestinationName(destination), expected, label);
}

const missUI = createMockUI();
test.assertEqual(destinationsWith(missUI).lookupDestinationName("Substack"), undefined, "an unknown destination has no name");
test.assertDeepEqual(appMessages(missUI), [["error", "Destination not found!"]], "and shows one error");

test.section("select()");

const pickUI = createMockUI({ promptResponses: { "Chose destination:": { fieldValues: { destination: [3] } } } });
test.assertEqual(destinationsWith(pickUI).select("Essay"), contentKeys[3], "returns the key at the picked row");
const [{ menuSettings }] = pickUI.getInteractionsByType("buildMenu");
test.assertDeepEqual(menuSettings.menuItems.at(-1).data.columns, [contentKeys], "from a picker listing the YAML's keys in order");
test.assertEqual(menuSettings.menuMessage, "Please select a destination for: Essay", "and names the piece being placed");

test.assertEqual(destinationsWith(createMockUI()).select("Essay"), undefined, "cancelling the picker returns nothing");

const noPickUI = createMockUI({ promptResponses: { "Chose destination:": { fieldValues: {} } } });
test.assertEqual(destinationsWith(noPickUI).select("Essay"), undefined, "a picker with no row picked returns nothing");
test.assertDeepEqual(appMessages(noPickUI), [["error", "No destination was picked."]], "and shows the settings' error");

test.summary();
