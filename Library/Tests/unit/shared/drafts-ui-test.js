require("../Tests/fixtures/assertions.js");
require("shared/libraries/DraftsUI.js");

const test = new TestAssertions("DraftsUI");

let presses = [];
let shown = [];
/** @type {any} */ (globalThis).Prompt = {
  create: () => {
    const prompt = { buttons: [], buttonPressed: undefined };
    prompt.addButton = (name, value, isDefault) => prompt.buttons.push({ name, value, isDefault });
    prompt.show = () => {
      shown.push(prompt);
      prompt.buttonPressed = presses.shift();
      return prompt.buttonPressed != null;
    };
    return prompt;
  },
};

const things = loadRepoYAML("nr-settings.yaml").things;
const pages = [
  { menuTitle: "One", menuMessage: "first" },
  { menuTitle: "Two", menuMessage: "second" },
  { menuTitle: "Three", menuMessage: "third" },
];
const buttonsOf = (prompt) => prompt.buttons.map((button) => button.value);

test.section("showPages");

presses = ["next", "next", "done"];
shown = [];
new DraftsUI().showPages(pages);
test.assertDeepEqual(shown.map((prompt) => prompt.title), ["One", "Two", "Three"], "shows each page in order");
test.assertDeepEqual(buttonsOf(shown[0]), ["next", "done"], "gives a page Next and Done");
test.assertDeepEqual(buttonsOf(shown[2]), ["done"], "gives the last page only Done");
test.assertEqual(shown[2].buttons[0].isDefault, true, "makes Done the default on the last page");

presses = ["done"];
shown = [];
new DraftsUI().showPages(pages);
test.assertEqual(shown.length, 1, "stops at Done");

test.assert(shown.every((prompt) => prompt.isCancellable === false), "shows no Cancel button");

test.assert(
  things.help.length > 1 && things.help.every((page) => page.menuTitle && page.menuMessage),
  "every Things help page has a title and a message"
);
test.assertDeepEqual(
  things.areas,
  ["Sanity", "Personal", "Authoring", "BVR Coaching", "Cabin 23", "Coto.Studio"],
  "lists the Things areas"
);

test.section("insertAtCursor");

function makeEditor(text, start, length = 0) {
  const stub = { text, range: [start, length], activated: false };
  stub.getSelectedRange = () => stub.range;
  stub.getSelectedLineRange = () => {
    const lineStart = stub.text.lastIndexOf("\n", stub.range[0] - 1) + 1;
    const next = stub.text.indexOf("\n", stub.range[0]);
    return [lineStart, (next == -1 ? stub.text.length : next + 1) - lineStart];
  };
  stub.getTextInRange = (location, count) => stub.text.slice(location, location + count);
  stub.setSelectedText = (insert) => {
    const [from, size] = stub.range;
    stub.text = stub.text.slice(0, from) + insert + stub.text.slice(from + size);
  };
  stub.setSelectedRange = (location, count) => (stub.range = [location, count]);
  stub.activate = () => (stub.activated = true);
  /** @type {any} */ (globalThis).editor = stub;
  return stub;
}

let stub = makeEditor("- Clean gutters", 15);
new DraftsUI().insertAtCursor("@area(Sanity)");
test.assertEqual(stub.text, "- Clean gutters @area(Sanity)", "adds a space after other text");
test.assertDeepEqual(stub.range, [29, 0], "leaves the cursor after the insert");
test.assertEqual(stub.activated, true, "returns focus to the editor");

stub = makeEditor("- Clean gutters ", 16);
new DraftsUI().insertAtCursor("@area(Sanity)");
test.assertEqual(stub.text, "- Clean gutters @area(Sanity)", "adds no space after a space");

stub = makeEditor("", 0);
new DraftsUI().insertAtCursor("@area(Sanity)");
test.assertEqual(stub.text, "@area(Sanity)", "adds no space at the start of the draft");

stub = makeEditor("- Task @area(Personal)", 7, 15);
new DraftsUI().insertAtCursor("@area(Sanity)");
test.assertEqual(stub.text, "- Task @area(Sanity)", "replaces the selection");

test.section("insertAtLineEnd");

stub = makeEditor("- Buy milk\n- Call Sam", 4);
test.assertEqual(new DraftsUI().currentLine(), "- Buy milk", "reads the cursor's line without its line break");
new DraftsUI().insertAtLineEnd("\n\t");
test.assertEqual(stub.text, "- Buy milk\n\t\n- Call Sam", "inserts at the end of the line, not at the cursor");
test.assertDeepEqual(stub.range, [12, 0], "leaves the cursor after the insert");

stub = makeEditor("- Buy milk\n\tnote\n- Call Sam", 2, 14);
test.assertEqual(new DraftsUI().currentLine(), "- Buy milk", "reads the first line of a selection across lines");

stub = makeEditor("- Call Sam", 10);
new DraftsUI().insertAtLineEnd("\n\t");
test.assertEqual(stub.text, "- Call Sam\n\t", "works on the last line");

test.section("debugLog and logError");

const captureConsole = (fn) => {
  const consoleLog = console.log;
  const lines = [];
  console.log = (...args) => lines.push(args.join(" "));
  try {
    fn();
  } finally {
    console.log = consoleLog;
  }
  return lines;
};

const debugUI = new DraftsUI();
test.assertEqual(captureConsole(() => debugUI.debugLog("routing")).length, 0, "debugLog is silent while debug is off");

debugUI.debug = true;
test.assertDeepEqual(captureConsole(() => debugUI.debugLog("routing")), ["routing"], "debugLog writes to the console once debug is on");

test.assertDeepEqual(
  captureConsole(() => new DraftsUI().logError("Cannot save", { action: "save" })),
  ['Cannot save {"action":"save"}'],
  "logError records the error even with debug off"
);

test.section("displayDebugMessage");

const clipboard = [];
const errorsShown = [];
let cancelled;
/** @type {any} */ (globalThis).app = {
  setClipboard: (text) => clipboard.push(text),
  displayErrorMessage: (message) => errorsShown.push(message),
  displayWarningMessage: () => {},
};
/** @type {any} */ (globalThis).context = { cancel: (message) => (cancelled = message) };

shown = [];
presses = ["ok"];
const quietUI = new DraftsUI();
captureConsole(() => quietUI.displayDebugMessage({ id: 7 }));
test.assertDeepEqual([shown.length, clipboard.length], [0, 0], "shows and copies nothing while debug is off");

const loudUI = new DraftsUI();
loudUI.debug = true;
const logged = captureConsole(() => loudUI.displayDebugMessage({ id: 7 }, "Record: "));
const expected = 'Record: {\n  "id": 7\n}';
test.assertEqual(shown[0]?.title, "Debug", "shows a Debug prompt once debug is on");
test.assertEqual(shown[0]?.message, expected, "with the labelled value as its message");
test.assertDeepEqual(buttonsOf(shown[0]), ["ok"], "and an OK button");
test.assertDeepEqual(clipboard, [expected], "copies the message to the clipboard");
test.assertDeepEqual(logged, [expected], "and logs it");

clipboard.length = 0;
shown = [];
captureConsole(() => loudUI.displayDebugMessage("plain text"));
test.assertEqual(shown[0]?.message, "plain text", "shows a string as is");

test.section("error messages copy to the clipboard");

clipboard.length = 0;
let errorResult;
captureConsole(() => (errorResult = new DraftsUI().displayErrorMessage("Cannot save", { class: "Season", function: "save()" })));
test.assertDeepEqual(errorsShown, ["Cannot save"], "displayErrorMessage shows the message");
test.assertDeepEqual(clipboard, ['Cannot save\n- class: "Season"\n- function: "save()"'], "and copies it with its details");
test.assertEqual(cancelled, "Cannot save", "and cancels the action");
test.assertEqual(errorResult, false, "and returns false");

clipboard.length = 0;
captureConsole(() => new DraftsUI().displayAppMessage("error", "No link"));
test.assertDeepEqual(clipboard, ["No link"], 'displayAppMessage("error") copies the message');

clipboard.length = 0;
captureConsole(() => new DraftsUI().displayAppMessage("warning", "Careful"));
test.assertEqual(clipboard.length, 0, "a warning is not copied");

clipboard.length = 0;
captureConsole(() => new DraftsUI().yesNoPrompt(undefined));
test.assertEqual(clipboard[0]?.split("\n")[0], "Menu settings passed to yesNoPrompt() are undefined!", "yesNoPrompt reports missing settings as text");

test.summary();
