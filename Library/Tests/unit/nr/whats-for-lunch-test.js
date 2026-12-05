require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/drafts-globals.js");
require("modules/nr/WhatsForLunch.js");

const test = new TestAssertions("WhatsForLunch");

/** @type {any} */
const menuDraft = {
  content: `# Lunch Menu: Nov 16 to Nov 20, 2026

----
## Monday, November 16

----
## Tuesday, November 17
**Main Entree**
- Roasted Chicken Wings

**Sides**
- Steamed Rice`,
};

let fakeEditor = editorWith();

const settings = loadRepoYAML("nr-settings.yaml").whatsForLunch;

function run(now, button = "ok") {
  fakeEditor = useEditor();
  const ui = createMockUI({ answers: [{ button }] });
  new WhatsForLunch(settings, ui, menuDraft).show(now);
  return ui;
}

test.section("settings");

test.assertEqual(settings.menuTag, "bvr/menu", "shares the menu tag with Lunch Reminders");

test.section("show()");

const tuesday = run(new Date(2026, 10, 17, 8));
test.assertEqual(tuesday.menus[0].menuTitle, "Tuesday's Lunch", "titles the dialog with the weekday");
test.assertEqual(tuesday.menus[0].menuMessage, "Main Entree\n- Roasted Chicken Wings\n\nSides\n- Steamed Rice", "shows the day's menu without bold markers");
test.assertEqual(fakeEditor.loaded.length, 0, "stays put when OK is tapped");

run(new Date(2026, 10, 17, 8), "open");
test.assertEqual(fakeEditor.loaded[0], menuDraft, "opens the menu from the dialog's Open Menu button");

const monday = run(new Date(2026, 10, 16, 8));
test.assertEqual(monday.menus.length, 0, "shows no dialog on a day with no lunch");
test.assertDeepEqual(monday.allMessages, [["info", settings.messages.noLunch]], "says there is no lunch today");

const saturday = run(new Date(2026, 10, 21, 8));
test.assertEqual(saturday.menus.length, 0, "shows no dialog on a weekend");
test.assertEqual(fakeEditor.loaded[0], menuDraft, "opens the menu on a weekend");

run(new Date(2026, 10, 24, 8));
test.assertEqual(fakeEditor.loaded[0], menuDraft, "opens the menu on a weekday it does not cover");

test.summary();
