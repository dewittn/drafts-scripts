require("../Tests/fixtures/assertions.js");
require("shared/libraries/ulysses-v2.js");

const test = new TestAssertions("Ulysses");

const replies = [];
const opened = [];
/** @type {any} */ (globalThis).CallbackURL = {
  create: () => {
    const cb = { params: {}, waitForResponse: true };
    cb.addParameter = (key, value) => (cb.params[key] = value);
    cb.open = () => {
      opened.push(cb.baseURL);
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
const cancels = [];
/** @type {any} */ (globalThis).context = {
  cancel: (message) => {
    cancels.push(message);
  },
};
/** @type {any} */ (globalThis).device = { model: "Mac" };
/** @type {any} */ (globalThis).Credential = {
  create: () => ({ addPasswordField: () => {}, authorize: () => true, getValue: () => "" }),
};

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

test.section("authorize with no reply");

const unauthorized = Ulysses.create();
errorsShown.length = 0;
opened.length = 0;
cancels.length = 0;
replies.push(undefined);
let sheet;
test.assertDoesNotThrow(() => {
  sheet = unauthorized.readSheet("SHEET-1");
}, "an authorize callback with no reply does not throw");
test.assertEqual(sheet, undefined, "returns no sheet");
test.assertDeepEqual(opened, ["ulysses://x-callback-url/authorize"], "and makes no read-sheet call without a token");
test.assertDeepEqual(errorsShown, ["Ulysses sent no access token for this device (Mac)."], "shows one error");
test.assertEqual(cancels.length, 1, "and cancels the run");
test.assert(unauthorized.error, "so callers see the error and add none of their own");

unauthorized.removeNote("SHEET-1", 0);
test.assertEqual(opened.length, 1, "a later call in the same run does not ask Ulysses again");
test.assertEqual(errorsShown.length, 1, "or show a second error");

test.summary();
