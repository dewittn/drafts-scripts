require("../Tests/fixtures/assertions.js");

let templatesRead = [];
/** @type {any} */ (globalThis).fetchTemplate = (name) => {
  templatesRead.push(name);
  return name == "missing.md" ? undefined : "TEMPLATE";
};
let shown = { errors: [], cancels: 0 };
/** @type {any} */ (globalThis).app = {
  setClipboard: () => {},
  displayErrorMessage: (message) => shown.errors.push(message),
};
/** @type {any} */ (globalThis).context = { cancel: () => shown.cancels++ };
require("modules/nr/BearSender.js");

const test = new TestAssertions("BearSender");

/** @returns {any} */
function makeBear({ error = false } = {}) {
  return {
    calls: [],
    error,
    create(title, text, tags, options) {
      this.calls.push({ title, text, tags, options });
    },
  };
}

/** @returns {any} */
function makeDraft({ tags = [], content = "Body" } = {}) {
  return {
    tags,
    content,
    isTrashed: false,
    updates: 0,
    templateTags: {},
    setTemplateTag(name, value) {
      this.templateTags[name] = value;
    },
    processTemplate(template) {
      return `${template}|${this.templateTags.bearTags}|${this.content}`;
    },
    update() {
      this.updates++;
    },
  };
}

test.section("sendAndStay");

let bear = makeBear();
let d = makeDraft({ tags: ["work", "big idea"], content: "See [[bear:Other Note]]" });
let result = new BearSender(bear).sendAndStay("bear-note.md", d);

test.assertEqual(result, true, "returns true when the note is created");
test.assertDeepEqual(templatesRead, ["bear-note.md"], "reads the named template");
test.assertEqual(bear.calls.length, 1, "creates exactly one note");
test.assertEqual(
  bear.calls[0].text,
  "TEMPLATE|#Work #Big Idea# #_inbox|See [[Other Note]]",
  "renders the template with Bear tags and plain wiki links",
);
test.assertDeepEqual(bear.calls[0].options, { returnToDrafts: false }, "opens a plain URL, so Bear stays open");
test.assertEqual(d.isTrashed, true, "trashes the draft");

test.section("sendAndReturn");

bear = makeBear();
d = makeDraft();
result = new BearSender(bear).sendAndReturn("bear-note.md", d);

test.assertEqual(result, true, "returns true when the note is created");
test.assertEqual(bear.calls.length, 1, "creates exactly one note");
test.assertDeepEqual(
  bear.calls[0].options,
  { openNote: "no", showWindow: "no" },
  "creates in the background and waits for x-success to return",
);
test.assertEqual(d.isTrashed, true, "trashes the draft");

test.section("Bear error");

bear = makeBear({ error: true });
d = makeDraft();
result = new BearSender(bear).sendAndReturn("bear-note.md", d);

test.assertEqual(result, false, "returns false when Bear reports an error");
test.assertEqual(d.isTrashed, false, "keeps the draft");

test.section("URL does not open");

bear = makeBear();
bear.create = () => false;
d = makeDraft();
result = new BearSender(bear).sendAndStay("bear-note.md", d);

test.assertEqual(result, false, "returns false when the Bear URL does not open");
test.assertEqual(d.isTrashed, false, "keeps the draft");

test.section("Template missing");

bear = makeBear();
d = makeDraft({ content: "See [[bear:Other Note]]" });
result = new BearSender(bear).sendAndStay("missing.md", d);

test.assertEqual(result, false, "returns false when the template cannot be read");
test.assertDeepEqual(shown.errors, ['Bear template "missing.md" could not be read!'], "shows one error naming the template");
test.assertEqual(shown.cancels, 1, "then stops the action quietly");
test.assertEqual(bear.calls.length, 0, "creates no note");
test.assertEqual(d.isTrashed, false, "keeps the draft");
test.assertEqual(d.updates, 0, "and leaves it unchanged");

test.summary();
