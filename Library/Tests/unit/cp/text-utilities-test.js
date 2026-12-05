require("../Tests/fixtures/assertions.js");
require("modules/cp/utils/TextUtilities.js");

const test = new TestAssertions("Titles and slugs");

const text = new TextUtilities();

test.section("convertTitleToSlug()");

const slugs = [
  { title: "Hello World", slug: "hello-world", label: "lowercases and joins words with hyphens" },
  { title: "What's Next?", slug: "whats-next", label: "drops straight apostrophes and question marks" },
  { title: "Title: A Subtitle", slug: "title-a-subtitle", label: "drops colons" },
  { title: "One, Two (and Three)", slug: "one-two-and-three", label: "drops commas and parentheses" },
  { title: 'Say "Hello"', slug: "say-hello", label: "drops straight double quotes" },
  { title: "Too   many spaces", slug: "too-many-spaces", label: "turns a run of spaces into one hyphen" },
  { title: "already-slugged-title", slug: "already-slugged-title", label: "leaves a slug as it is" },
  { title: "10 Tips", slug: "10-tips", label: "keeps digits" },
  { title: undefined, slug: "", label: "a missing title gives an empty slug" },
];
for (const { title, slug, label } of slugs) {
  test.assertEqual(text.convertTitleToSlug(title), slug, `${JSON.stringify(title)}: ${label}`);
}

test.section("scrubTitle()");

const scrubs = [
  { title: "Author Update: December News", scrubText: "Author Update: ", expected: "December News", label: "removes the destination's prefix" },
  { title: "author update: December News", scrubText: "Author Update: ", expected: "December News", label: "in any case" },
  { title: "December News", scrubText: "Author Update: ", expected: "December News", label: "leaves a title without the prefix alone" },
  { title: "December News", scrubText: undefined, expected: "December News", label: "and a title whose destination has no prefix" },
  { title: "December News", scrubText: "", expected: "December News", label: "or an empty one" },
];
for (const { title, scrubText, expected, label } of scrubs) {
  test.assertEqual(text.scrubTitle(title, scrubText), expected, `${JSON.stringify(title)}: ${label}`);
}

test.assertEqual(
  text.convertTitleToSlug(text.scrubTitle("Beyond The Book: What's Left?", "Beyond The Book: ")),
  "whats-left",
  "a scrubbed title makes a slug without the prefix"
);

test.section("titleCase()");

const titles = [
  { name: "author update", expected: "Author Update", label: "capitalizes each word" },
  { name: "BOOK REVIEW", expected: "Book Review", label: "lowercases the rest of each word" },
  { name: "coto.studio", expected: "Coto.Studio", label: "capitalizes after a dot" },
  { name: "writer's notes", expected: "Writer's Notes", label: "not after an apostrophe" },
  { name: "cabin23", expected: "Cabin23", label: "keeps digits" },
  { name: undefined, expected: undefined, label: "returns nothing for nothing" },
];
for (const { name, expected, label } of titles) {
  test.assertEqual(text.titleCase(name), expected, `${JSON.stringify(name)}: ${label}`);
}

test.summary();
