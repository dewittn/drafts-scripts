require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");

let templatesRead = [];
/** @type {any} */ (globalThis).fetchTemplate = (name) => {
  templatesRead.push(name);
  return name == "missing.md" ? undefined : "TEMPLATE";
};
const fakeApp = new RecordingApp();
const runContext = new RecordingContext();
setDraftsGlobals({ app: fakeApp, context: runContext });
require("modules/nr/BearSender.js");

const test = new TestAssertions("BearSender");

/** @returns {any} */
function makeBear({ error = false } = {}) {
  return {
    calls: [],
    error,
    create(title, text, tags, options) {
      this.calls.push({ title, text, tags, options });
      return error ? undefined : { identifier: "NOTE-1" };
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
test.assertDeepEqual(fakeApp.messages("error"), ['Bear template "missing.md" could not be read!'], "shows one error naming the template");
test.assertEqual(runContext.cancels.length, 1, "then stops the action quietly");
test.assertEqual(bear.calls.length, 0, "creates no note");
test.assertEqual(d.isTrashed, false, "keeps the draft");
test.assertEqual(d.updates, 0, "and leaves it unchanged");

test.section("Bear does not confirm the note");

/** @param {FakeCallbacksOptions} options */
function sendThroughCallback(options) {
  const callbacks = new FakeCallbacks(options);
  const app = new RecordingApp();
  const context = new RecordingContext();
  setDraftsGlobals({ CallbackURL: callbacks, app, context });
  const sent = makeDraft();
  const sendResult = new BearSender().sendAndReturn("bear-note.md", sent);
  return { sendResult, sent, callbacks, app, context };
}

let callback = sendThroughCallback({ succeeds: false, failsWith: "cancelled", fallback: {} });
test.assertEqual(callback.sendResult, false, "a cancelled callback is a failure");
test.assertEqual(callback.sent.isTrashed, false, "so the draft is kept");
test.assertDeepEqual(callback.app.messages("error"), ["Bear Error - create was not confirmed (cancelled)"], "and the error says Bear did not confirm it");
test.assertEqual(callback.context.cancels.length, 1, "then the action stops");

callback = sendThroughCallback({ succeeds: false, failsWith: "timeout", fallback: {} });
test.assertEqual(callback.sent.isTrashed, false, "a callback that times out keeps the draft too");

callback = sendThroughCallback({ responses: [{ identifier: "NOTE-9", title: "Body" }] });
test.assertEqual(callback.callbacks.opened[0]?.baseURL, "bear://x-callback-url/create", "a confirmed note goes through Bear's create callback");
test.assertEqual(callback.sendResult, true, "and returns true");
test.assertEqual(callback.sent.isTrashed, true, "and trashes the draft");

test.summary();
