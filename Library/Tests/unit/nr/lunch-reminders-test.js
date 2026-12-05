require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/things-fakes.js");
require("modules/nr/LunchReminders.js");

const test = new TestAssertions("LunchReminders");

const menu = `# Lunch Menu: Nov 16 to Nov 20, 2026

----
## Monday, November 16

----
## Tuesday, November 17
**Main Entree**
- Roasted Chicken Wings

**Sides**
- Steamed Rice

----
## Friday, November 20
**Menu**
- (image only: https://example.com/440684)

**Main Entree**
- Pork Carnitas
- Topping Bar`;

test.section("LunchMenu.parse");

const days = LunchMenu.parse(menu);
test.assertEqual(days.length, 3, "returns every day header");
test.assertEqual(days[0].items.length, 0, "a blank day has no items");
test.assertEqual(days[1].weekday, "Tuesday", "keeps the weekday name");
test.assertEqual(days[1].date.getTime(), new Date(2026, 10, 17).getTime(), "dates the day from its header and the title's year");
test.assertDeepEqual(days[1].items, ["Roasted Chicken Wings", "Steamed Rice"], "lists the items without the dash");
test.assertEqual(days[1].notes, "**Main Entree**\n- Roasted Chicken Wings\n\n**Sides**\n- Steamed Rice", "keeps the day's menu as notes");
test.assertDeepEqual(days[2].items, ["Pork Carnitas", "Topping Bar"], "leaves out image-only items");
test.assertEqual(days[2].notes, "**Main Entree**\n- Pork Carnitas\n- Topping Bar", "drops a heading whose items were all left out");
test.assertDeepEqual(LunchMenu.parse("# Notes\n## Monday, November 16\n- Soup"), [], "returns nothing without a week in the title");

const wrap = LunchMenu.parse("# Lunch Menu: Dec 28 to Jan 1, 2027\n## Monday, December 28\n- Soup\n## Friday, January 1\n- Stew");
test.assertEqual(wrap[0].date.getFullYear(), 2026, "starts a week that crosses New Year in the earlier year");
test.assertEqual(wrap[1].date.getFullYear(), 2027, "moves January days into the next year");

test.section("upcomingDays");

const offered = (now) => LunchReminders.upcomingDays(days, now, "11:00").map((day) => day.weekday);
test.assertDeepEqual(offered(new Date(2026, 10, 15, 9)), ["Tuesday", "Friday"], "on Sunday offers every day with food");
test.assertDeepEqual(offered(new Date(2026, 10, 17, 10, 59)), ["Tuesday", "Friday"], "offers today before the reminder time");
test.assertDeepEqual(offered(new Date(2026, 10, 17, 11, 0)), ["Friday"], "drops today once the reminder time has come");
test.assertDeepEqual(offered(new Date(2026, 10, 21)), [], "offers nothing after the week");
test.assertEqual(LunchReminders.thingsWhen(new Date(2026, 10, 3), "11:00"), "2026-11-03@11:00", "builds Things' when with the reminder");

test.section("create()");

const settings = loadRepoYAML("nr-settings.yaml").lunchReminders;
useThingsFakes();
setDraftsGlobals({ CallbackURL: new FakeCallbacks() });

const sunday = new Date(2026, 10, 15, 9);
const menuDraft = /** @type {any} */ ({ content: menu });
const ui = createMockUI({ answers: [{ fieldValues: { days: ["Friday: Pork Carnitas"] } }] });
new LunchReminders(settings, ui, menuDraft).create(sunday);
const sent = FakeThingsContainer.made.flatMap((container) => container.items).map(thingsTodo);
test.assertDeepEqual(ui.menus[0].menuItems[0].data.values, ["Tuesday: Roasted Chicken Wings", "Friday: Pork Carnitas"], "lists each offered day with its first item");
test.assertEqual(sent.length, 1, "sends only the picked day");
test.assertEqual(sent[0].title, "Pack containers to bring home food", "uses the task title from settings");
test.assertEqual(sent[0].when, "2026-11-20@11:00", "schedules it for the day with an 11:00 reminder");
test.assertEqual(sent[0].notes, days[2].notes, "puts the day's menu in the notes");
test.assertEqual(sent[0].list, settings.area, "files it in the area from settings");
test.assertDeepEqual(ui.allMessages, [["success", "Added 1 lunch reminders to Things."]], "reports how many were added");

const lateUI = createMockUI();
new LunchReminders(settings, lateUI, menuDraft).create(new Date(2026, 10, 21));
test.assertEqual(lateUI.menus.length, 0, "does not show the picker when no days are left");
test.assertDeepEqual(lateUI.allMessages, [["info", settings.messages.noDays]], "says no days are left");

test.summary();
