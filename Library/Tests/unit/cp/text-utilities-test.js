require("../Tests/fixtures/assertions.js");
require("modules/cp/utils/TextUtilities.js");

const test = new TestAssertions("Titles and slugs");

const text = new TextUtilities();

test.section("convertTitleToSlug() gives the slug Ghost gives (docs/reference/ghost-slugs.md)");

const ghostSlugs = [
  ["What’s Next", "whats-next"],
  ["What's Next", "whats-next"],
  [" leading and trailing ", "leading-and-trailing"],
  ["Title - Subtitle", "title-subtitle"],
  ["Title — Subtitle", "title-subtitle"],
  ["Title – Subtitle", "title-subtitle"],
  ["Version 2.0", "version-2-0"],
  ["Rock & Roll", "rock-roll"],
  ["A/B Testing", "a-b-testing"],
  ["Hello, World!", "hello-world"],
  ["édition spéciale", "edition-speciale"],
  ["Ünïcödé", "unicode"],
  ["100% Done", "100-done"],
  ["C++ & C#", "c-c"],
  ["tabs\tand\nnewlines", "tabsandnewlines"],
  ["multiple   spaces", "multiple-spaces"],
  ["under_score", "under_score"],
  ["MiXeD CaSe", "mixed-case"],
  ["trailing-hyphen-", "trailing-hyphen"],
  ["(parentheses)", "parentheses"],
  ["question?", "question"],
  ["colon: here", "colon-here"],
  ["emoji 🎉 party", "emoji-party"],
  ['it\'s "quoted"', "its-quoted"],
  ["semi;colon", "semi-colon"],
  ["plus+sign", "plus-sign"],
  ["star*", "star"],
  ["“Curly” quotes", "curly-quotes"],
  ["‘single’ curly", "single-curly"],
  ["It’s the “Best” — Really", "its-the-best-really"],
  ["Ellipsis… here", "ellipsis-here"],
  ["l'été", "lete"],
  ["l’été", "lete"],
  ["don´t", "dont"],
  ["Straße", "strasse"],
  ["naïve café", "naive-cafe"],
  ["Ñandú", "nandu"],
  ["Æon Øre", "aeon-ore"],
  ["über-cool", "uber-cool"],
  ["£5 deal", "5-deal"],
  ["€5 deal", "eur5-deal"],
  ["$100", "100"],
  ["5 × 5", "5-x-5"],
  ["½ price", "1-2-price"],
  ["™ and ©", "tm-and-c"],
  ["a.b.c", "a-b-c"],
  ["non breaking", "non-breaking"],
  ["zero​width", "zerowidth"],
  ["back`tick", "back-tick"],
  ["tilde~x", "tilde-x"],
  ["at@sign", "at-sign"],
  ["eq=uals", "eq-uals"],
  ["x<y>z", "x-y-z"],
  ["a|b", "a-b"],
  ["a^b", "a-b"],
  ["{curly}", "curly"],
  ["[square]", "square"],
  ["dash--double", "dash-double"],
  ["-leading", "leading"],
  ["--leading-two", "leading-two"],
  ["trailing--", "trailing"],
  ["🎉", ""],
  ["", ""],
  ["   ", ""],
  ["---", ""],
];
for (const [title, slug] of ghostSlugs) {
  test.assertEqual(text.convertTitleToSlug(title), slug, `${JSON.stringify(title)} gives ${JSON.stringify(slug)}`);
}

test.assertEqual(text.convertTitleToSlug(undefined), "", "a missing title gives an empty slug");
test.assertEqual(text.convertTitleToSlug("日本語 Привет мир"), "", "letters from other alphabets are dropped, where Ghost would romanise them");
test.assertEqual(text.convertTitleToSlug("soft­hyphen"), "softhyphen", "invisible characters such as the soft hyphen are deleted");

test.section("scrubTitle()");

const scrubs = [
  { title: "Author Update: December News", scrubText: "Author Update: ", expected: "December News", label: "removes the destination's prefix" },
  { title: "author update: December News", scrubText: "Author Update: ", expected: "December News", label: "in any case" },
  { title: "December News", scrubText: "Author Update: ", expected: "December News", label: "leaves a title without the prefix alone" },
  { title: "News: Author Update: December", scrubText: "Author Update: ", expected: "News: Author Update: December", label: "and a prefix that is not at the start" },
  { title: "NRxcom: Essay", scrubText: "NR.com: ", expected: "NRxcom: Essay", label: "matches the prefix as plain text, not a pattern" },
  { title: "Notes (Draft): Essay", scrubText: "Notes (Draft): ", expected: "Essay", label: "so brackets in a prefix match themselves" },
  { title: "December News", scrubText: undefined, expected: "December News", label: "a destination with no prefix changes nothing" },
  { title: "December News", scrubText: "", expected: "December News", label: "nor does an empty one" },
];
for (const { title, scrubText, expected, label } of scrubs) {
  test.assertEqual(text.scrubTitle(title, scrubText), expected, `${JSON.stringify(title)}: ${label}`);
}

test.section("titleCase()");

const titles = [
  { name: "author update", expected: "Author Update", label: "capitalizes each word" },
  { name: "BOOK REVIEW", expected: "Book Review", label: "lowercases the rest of each word" },
  { name: "coto.studio", expected: "Coto.Studio", label: "capitalizes after a dot" },
  { name: "writer's notes", expected: "Writer's Notes", label: "not after an apostrophe" },
  { name: "cabin23", expected: "Cabin23", label: "keeps digits" },
  { name: "édition spéciale", expected: "Édition Spéciale", label: "capitalizes an accented first letter" },
  { name: undefined, expected: undefined, label: "returns nothing for nothing" },
];
for (const { name, expected, label } of titles) {
  test.assertEqual(text.titleCase(name), expected, `${JSON.stringify(name)}: ${label}`);
}

test.summary();
