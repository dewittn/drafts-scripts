require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/things-fakes.js");
require("shared/libraries/MustachePrompt.js");

const test = new TestAssertions("MustachePrompt");

/** @type {any} */
let rendered;
setDraftsGlobals({
  strftime: fakeStrftime,
  MustacheTemplate: {
    createWithTemplate: (template) => ({
      render(data) {
        rendered = { template, data, contentType: this.contentType };
        return "rendered";
      },
    }),
  },
});

const fieldsOf = (ui) => ui.menus[0].menuItems.filter((item) => item.type != "button");

test.section("finding variables");

let variables = MustachePrompt.findVariables("{{name}} {{date:due}} {{due+1d}} {{bool:#urgent}}{{/urgent}} {{^none}}x{{/none}}");
test.assertDeepEqual([...variables.keys()], ["name", "due", "urgent", "none"], "finds each variable once, in order");
test.assertEqual(variables.get("due").type, "date", "a type on any tag sets the variable's type");
test.assertEqual(variables.get("due").tags.length, 2, "keeps every tag of a variable");
test.assertEqual(variables.get("urgent").isSection, true, "marks {{#name}} as a section");
test.assertEqual(variables.get("none").isSection, false, "finds inverted sections without marking them as sections");

test.section("rewriting tags");

const tagged = "{{date:due}} / {{date:due-1d}} / {{due+2w}} / {{date:due}}";
test.assertEqual(
  MustachePrompt.plainTags(tagged, MustachePrompt.findVariables(tagged)),
  "{{due}} / {{due_offset_backwards_1d}} / {{due_offset_forward_2w}} / {{due}}",
  "drops type prefixes and names offset tags after their offset"
);

test.section("date offsets");

const ymd = (date) => strftime(date, "%Y-%m-%d");
const start = new Date(2026, 0, 31);
test.assertEqual(ymd(MustachePrompt.offsetDate(start, "+1d")), "2026-02-01", "adds days");
test.assertEqual(ymd(MustachePrompt.offsetDate(start, "-2w")), "2026-01-17", "subtracts weeks");
test.assertEqual(ymd(MustachePrompt.offsetDate(start, "+1m")), "2026-02-28", "uses the last day of a shorter month");
test.assertEqual(ymd(start), "2026-01-31", "leaves the original date alone");

test.section("rendering");

let ui = createMockUI();
test.assertEqual(new MustachePrompt(ui).render("- plain task {{ }}"), "- plain task {{ }}", "returns text with no variables unchanged");
test.assertEqual(ui.menus.length, 0, "asks nothing when there are no variables");

ui = createMockUI({ answers: [{ shown: false }] });
test.assertEqual(new MustachePrompt(ui).render("{{name}}"), null, "returns null when the prompt is cancelled");

ui = createMockUI({ answers: [{ fieldValues: { trip: "Paris", due: new Date(2026, 10, 10), items: "socks, shirts", urgent: true } }] });
let result = new MustachePrompt(ui).render("{{trip}} {{date:due}} {{due-1d}} {{#items}}{{.}}{{/items}} {{bool:#urgent}}!{{/urgent}}");
test.assertEqual(result, "rendered", "returns the rendered text");
test.assertDeepEqual(
  fieldsOf(ui).map((item) => item.type),
  ["textField", "datePicker", "textField", "switch"],
  "builds a field for each variable's type"
);
test.assertEqual(rendered.template, "{{trip}} {{due}} {{due_offset_backwards_1d}} {{#items}}{{.}}{{/items}} {{#urgent}}!{{/urgent}}", "renders the rewritten tags");
test.assertDeepEqual(
  rendered.data,
  { trip: "Paris", due: "2026-11-10", due_offset_backwards_1d: "2026-11-09", items: ["socks", "shirts"], urgent: true },
  "formats dates, adds offset dates, and splits section lists"
);
test.assertEqual(rendered.contentType, "text", "renders as text so values are not HTML-escaped");

test.section("sections after an inverted section");

ui = createMockUI({ answers: [{ fieldValues: { items: "socks, shirts" } }] });
new MustachePrompt(ui).render("{{^items}}none{{/items}}{{#items}}- {{.}}{{/items}}");
test.assertDeepEqual(rendered.data.items, ["socks", "shirts"], "splits the list when any tag opens a {{#section}}");

test.summary();
