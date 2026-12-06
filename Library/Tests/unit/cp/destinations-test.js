require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("modules/cp/core/Destinations.js");
require("modules/cp/utils/TextUtilities.js");

const test = new TestAssertions("Destinations");

/** @type {DestinationsFile} */
const destinationsFile = {
  Content: {
    "essay site": { groupID: "GROUP-ESSAY", statusWhenToConvert: "writing", convertTo: "sheet" },
    "newsletter.com": { groupID: "GROUP-NEWS", destinationName: "Newsletter.com", statusWhenToConvert: "writing", convertTo: "sheet" },
    "book notes": { groupID: "GROUP-NOTES", template: "book-notes.md", convertTo: "note" },
    "fixture.studio": { groupID: "GROUP-STUDIO" },
    "series notes": { groupID: "GROUP-SERIES", scrubText: "Series Notes: " },
    "monthly letter": { groupID: "GROUP-MONTHLY", scrubText: "Monthly Letter: ", keepPrefixInTitle: true },
  },
};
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
        menuSettings: { menuTitle: "Choose destination:", menuMessage: "Please select a destination for", menuItems: [] },
      },
    },
  }));
}

test.section("Converting on a status change");

const destinations = destinationsWith();
const conversions = [
  { destination: "essay site", status: "Writing", expected: { convertDoc: true, newDocType: "sheet" }, label: "a capitalized status matches the settings' lowercase one" },
  { destination: "essay site", status: "WRITING", expected: { convertDoc: true, newDocType: "sheet" }, label: "in any case" },
  { destination: "essay site", status: "Editing", expected: { convertDoc: false, newDocType: "sheet" }, label: "another status does not convert" },
  { destination: "Essay Site", status: "Writing", expected: { convertDoc: true, newDocType: "sheet" }, label: "a capitalized destination, as NocoDB names it, finds the lowercase entry" },
  { destination: "book notes", status: "Writing", expected: { convertDoc: false, newDocType: "note" }, label: "a destination with no conversion status never converts on a status" },
  { destination: "substack", status: "Writing", expected: { convertDoc: false, newDocType: undefined }, label: "an unknown destination does not convert" },
];
for (const { destination, status, expected, label } of conversions) {
  test.assertDeepEqual(destinations.lookupDocConversionData(destination, status), expected, `${destination}, ${status}: ${label}`);
}

test.section("Destination names");

const names = [
  { destination: "Newsletter.com", expected: "Newsletter.com", label: "a capitalized key finds the lowercase entry and its destinationName" },
  { destination: "Essay Site", expected: "Essay Site", label: "an entry with no destinationName is title-cased" },
  { destination: "fixture.studio", expected: "Fixture.Studio", label: "title-casing capitalizes after a dot" },
];
for (const { destination, expected, label } of names) {
  test.assertEqual(destinations.lookupDestinationName(destination), expected, label);
}

const missUI = createMockUI();
test.assertEqual(destinationsWith(missUI).lookupDestinationName("Substack"), undefined, "an unknown destination has no name");
test.assertDeepEqual(missUI.allMessages, [["error", "Destination not found!"]], "and shows one error");

test.section("Group IDs and templates");

test.assertEqual(destinations.lookupGroupID("Essay Site"), "GROUP-ESSAY", "a capitalized destination, as NocoDB names it, finds its Ulysses group");
test.assertEqual(destinations.lookupTemplate("Book Notes"), "book-notes.md", "and its template");
test.assertEqual(destinations.lookupGroupID("substack"), undefined, "an unknown destination has no group");

test.section("Titles and slugs");

const titles = [
  { destination: "series notes", title: "Series Notes: What’s Left?", shown: "What’s Left?", slug: "whats-left", label: "a destination's prefix is hidden from the title and kept out of the slug" },
  { destination: "Series Notes", title: "Series Notes: What’s Left?", shown: "What’s Left?", slug: "whats-left", label: "as NocoDB names the destination, capitalized" },
  { destination: "monthly letter", title: "Monthly Letter: December 2026", shown: "Monthly Letter: December 2026", slug: "december-2026", label: "keepPrefixInTitle keeps the prefix in the title, never in the slug" },
  { destination: "essay site", title: "Series Notes: Essay", shown: "Series Notes: Essay", slug: "series-notes-essay", label: "another destination's prefix stays" },
  { destination: "substack", title: "Series Notes: Essay", shown: "Series Notes: Essay", slug: "series-notes-essay", label: "and so does any prefix on an unknown destination" },
];
for (const { destination, title, shown, slug, label } of titles) {
  test.assertEqual(destinations.shownTitle(destination, title), shown, `${destination}, shown title: ${label}`);
  test.assertEqual(destinations.slugFor(destination, title), slug, `${destination}, slug: ${label}`);
}

test.section("select()");

const pickUI = createMockUI({ answersByTitle: { "Choose destination:": { fieldValues: { destination: [3] } } } });
test.assertEqual(destinationsWith(pickUI).select("Essay"), contentKeys[3], "returns the key at the picked row");
const [menuSettings] = pickUI.menus;
test.assertDeepEqual(menuSettings.menuItems.at(-1).data.columns, [contentKeys], "from a picker listing the destinations in order");
test.assertEqual(menuSettings.menuMessage, "Please select a destination for: Essay", "and names the piece being placed");

const twiceUI = createMockUI();
const asked = destinationsWith(twiceUI);
asked.select("Essay");
asked.select("Essay");
test.assertDeepEqual(
  twiceUI.menus.map((menu) => [menu.menuMessage, menu.menuItems.filter((item) => item.type == "picker").length]),
  [["Please select a destination for: Essay", 1], ["Please select a destination for: Essay", 1]],
  "asking twice shows the same prompt with one picker, so the settings are left unchanged",
);

const presetUI = createMockUI();
destinationsWith(presetUI).select("", { message: "Where does this go?", selected: "Book Notes" });
const [presetMenu] = presetUI.menus;
test.assertEqual(presetMenu.menuMessage, "Where does this go?", "a given message replaces the settings' one");
test.assertDeepEqual(presetMenu.menuItems.at(-1).data.selectedRows, [2], "and a given destination, in any case, starts the picker on its row");

const unknownUI = createMockUI();
destinationsWith(unknownUI).select("", { selected: "Substack" });
test.assertEqual(unknownUI.menus[0].menuItems.at(-1).data.selectedRows, undefined, "an unknown destination leaves the picker on its first row");

test.assertEqual(destinationsWith(createMockUI()).select("Essay"), undefined, "cancelling the picker returns nothing");

const noPickUI = createMockUI({ answersByTitle: { "Choose destination:": { fieldValues: {} } } });
test.assertEqual(destinationsWith(noPickUI).select("Essay"), undefined, "a picker with no row picked returns nothing");
test.assertDeepEqual(noPickUI.allMessages, [["error", "No destination was picked."]], "and shows the settings' error");

test.summary();
