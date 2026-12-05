require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/things-fakes.js");
require("modules/nr/ThingsParser.js");

const test = new TestAssertions("Things Parser");

useThingsFakes();

test.section("parsing outlines");

const outline = [
  "Trip: @area(Personal) @when(today) @tags(travel, summer)",
  "\tPack the night before",
  "\t- Book hotel @due(2026-11-01) @done",
  "\t\tAsk for a late checkout",
  "\t\t- Compare prices @cancelled",
  "",
  "\tDay of: @done",
  "\t\t- Water plants",
  "\t\tLeave a key with Sam",
  "\tCall the airline",
  "",
  "- Renew passport @list(Errands) @listid(abc123) @tag(admin)",
  "Not a task",
].join("\n");

const items = new ThingsParser().parse(outline);
test.assertDeepEqual(items.map(thingsKind), ["project", "todo"], "keeps top-level projects and to-dos, skips notes");

const project = thingsProject(items[0]);
const passport = thingsTodo(items[1]);
test.assertEqual(project.title, "Trip", "sets the project title");
test.assertEqual(project.area, "Personal", "sets the area");
test.assertEqual(project.when, "today", "sets when");
test.assertDeepEqual(project.tags, ["travel", "summer"], "splits @tags");
test.assertEqual(project.completed, false, "leaves the project open");
test.assertEqual(project.notes, "Pack the night before\n\nLeave a key with Sam\nCall the airline", "keeps notes in order, including notes under a heading");

test.assertDeepEqual(project.headings.map((heading) => heading.title), ["Day of"], "adds headings");
test.assertDeepEqual(project.todos.map((todo) => todo.title), ["Book hotel", "Water plants"], "adds to-dos from the project and its headings");
test.assertEqual(project.todos[1].heading, "Day of", "files a heading's to-dos under it");

const hotel = project.todos[0];
test.assertEqual(hotel.deadline, "2026-11-01", "reads @due as the deadline");
test.assertEqual(hotel.completed, true, "reads @done as completed");
test.assertEqual(hotel.notes, "Ask for a late checkout", "adds the to-do's notes");
test.assertEqual(hotel.checklist[0].title, "Compare prices", "adds checklist items");
test.assertEqual(hotel.checklist[0].canceled, true, "reads @cancelled as canceled");

test.assertEqual(passport.list, "Errands", "sets the list");
test.assertEqual(passport.listID, "abc123", "reads @listid as listID");
test.assertDeepEqual(passport.tags, ["admin"], "reads a single @tag");

const sanity = thingsTodo(new ThingsParser().parse("- Clean the gutters @area(Sanity)")[0]);
test.assertEqual(sanity.list, "Sanity", "files a to-do with @area in that area, through its list");
test.assertEqual(thingsTodo(new ThingsParser().parse("- Plan @area(Personal) @list(Move)")[0]).list, "Move", "prefers @list over @area on a to-do");
test.assertEqual(passport.notes, undefined, "leaves notes unset when there are none");
test.assertEqual(project.headings[0].archived, true, "reads @done on a heading as archived");

const [spaced, chores] = new ThingsParser().parse(
  ["Spaced:", "", "\t- a", "", "", "\t- b", "", "- Chores @defer(tomorrow) @deadline(friday) @tag(home, errands)"].join("\n")
);
test.assertEqual(spaced.notes, undefined, "leaves notes unset when a project has only blank lines");
test.assertEqual(chores.when, "tomorrow", "reads @defer as when");
test.assertEqual(chores.deadline, "friday", "reads @deadline as the deadline");
test.assertDeepEqual(chores.tags, ["home", "errands"], "splits a comma list in @tag");

test.section("Morning Pages to-dos");

require("shared/libraries/MarkdownSections.js");
const page = [
  "## Today's Agenda",
  "",
  "### Bonus Goal",
  "",
  "### To-Dos",
  "",
  "- Buy milk @tags(errands, home) @when(today)",
  "\tGet the oat milk",
  "\tFrom the corner store",
  "- ",
  "- Call Sam @area(Sanity)",
  "\t- Find the number",
  "",
  "## Thoughts",
  "Slept well.",
].join("\n").split("\n");

const todoHeading = loadRepoYAML("nr-settings.yaml").things.todoHeading;
const section = MarkdownSections.body(page, todoHeading);
const [milk, sam, ...extra] = new ThingsParser().parse(section.join("\n")).map(thingsTodo);
test.assertEqual(todoHeading, "### To-Dos", "reads the To-Dos heading from settings");
test.assertEqual(extra.length, 0, "skips the blank \"- \" line the template leaves");
test.assertEqual(milk.title, "Buy milk", "sends each to-do in the section");
test.assertEqual(milk.notes, "Get the oat milk\nFrom the corner store", "sends the indented lines as the to-do's notes");
test.assertEqual(milk.list, undefined, "sets no list without @area, so the to-do lands in the Inbox");
test.assertEqual(sam.list, "Sanity", "files a to-do with @area in that area");
test.assertEqual(sam.checklist[0].title, "Find the number", "sends indented \"- \" lines as checklist items");
test.assertEqual(
  MarkdownSections.removeSection(page, todoHeading).join("\n"),
  "## Today's Agenda\n\n### Bonus Goal\n\n## Thoughts\nSlept well.",
  "removes the whole section, heading and all, and keeps the rest of the page"
);
test.assertDeepEqual(new ThingsParser().parse(""), [], "parses no items from an empty section");
test.assertDeepEqual(new ThingsParser().unsent(section.join("\n")), [], "finds nothing left over in a normal To-Dos section");

const blankPage = ["## Today's Agenda", "", "### To-Dos", "", "- ", "", "## Thoughts", "Slept well."];
const blankSection = MarkdownSections.body(blankPage, todoHeading).join("\n");
test.assertDeepEqual(new ThingsParser().parse(blankSection), [], "sends nothing from the template's blank To-Dos section");
test.assertDeepEqual(new ThingsParser().unsent(blankSection), [], "finds nothing left over in a blank section, so it is removed");
test.assertDeepEqual([...new ThingsParser().parse("-"), ...new ThingsParser().unsent("-")], [], "treats a lone \"-\" with its space trimmed the same way");
test.assertEqual(
  MarkdownSections.removeSection(blankPage, todoHeading).join("\n"),
  "## Today's Agenda\n\n## Thoughts\nSlept well.",
  "removes a blank section before DayOne"
);

const messy = ["Buy milk", "- @tags(home)", "- ", "\tNote under a blank line", "- Real to-do", "", "- "].join("\n");
test.assertDeepEqual(
  new ThingsParser().unsent(messy),
  ["Buy milk", "- @tags(home)", "Note under a blank line"],
  "lists the lines Things has no place for, as typed"
);
test.assertDeepEqual(new ThingsParser().parse(messy).map((item) => item.title), ["Real to-do"], "still parses the to-dos among them");

const [remember] = new ThingsParser().parse("- Pack\n\tRemember:\n\t\tthe charger\n\tAnd snacks");
test.assertEqual(remember.notes, "Remember:\nthe charger\nAnd snacks", "keeps a note line ending in \":\" under a to-do as a note");

test.section("sending");

const callbacks = new FakeCallbacks();
setDraftsGlobals({ CallbackURL: callbacks });

test.assertEqual(new ThingsParser().send([milk, sam]), true, "reports when Things added the items");
const [sent] = callbacks.opened;
test.assertEqual(sent?.baseURL, "things:///json?count=2", "sends every item in one Things link");
test.assertDeepEqual(FakeThingsContainer.made[0]?.items, [milk, sam], "with the parsed items");
test.assertEqual(callbacks.opened.length, 1, "waits for Things through the callback");
test.assertDeepEqual(sent?.parameters, {}, "does not ask Things to reveal, so it returns to Drafts");

callbacks.succeeds = false;
test.assertEqual(new ThingsParser().send([milk]), false, "reports when Things did not add the items");

test.summary();
