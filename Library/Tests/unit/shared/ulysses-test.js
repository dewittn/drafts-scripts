require("../Tests/fixtures/assertions.js");
require("shared/libraries/ulysses-v2.js");

const test = new TestAssertions("Ulysses");

const replies = [];
/** @type {any} */ (globalThis).CallbackURL = {
  create: () => {
    const cb = { params: {}, waitForResponse: true };
    cb.addParameter = (key, value) => (cb.params[key] = value);
    cb.open = () => {
      cb.callbackResponse = replies.shift();
      return true;
    };
    return cb;
  },
};
const errorsShown = [];
const clipboard = [];
/** @type {any} */ (globalThis).app = {
  displayErrorMessage: (message) => errorsShown.push(message),
  setClipboard: (text) => clipboard.push(text),
};
/** @type {any} */ (globalThis).context = { cancel: () => {} };

test.section("error state");
const ulysses = Ulysses.create();
replies.push({ errorCode: "31", errorMessage: "Sheet not found" });
test.assertEqual(ulysses.getVersion(), undefined, "a failed call returns undefined");
test.assert(ulysses.error, "and sets the error");
test.assertEqual(ulysses.errorCode, "31", "with its code");
test.assertEqual(errorsShown[0], "Ulysses Error 31 - Sheet not found", "and shows the error");
test.assertDeepEqual(clipboard, ["Ulysses Error 31 - Sheet not found"], "and copies it");

replies.push({ apiVersion: "2" });
test.assertDeepEqual(ulysses.getVersion(), { apiVersion: "2" }, "the next call returns its reply");
test.assertEqual(ulysses.error, false, "and clears the earlier error");
test.assertEqual(ulysses.errorMessage, undefined, "and its message");

test.summary();
