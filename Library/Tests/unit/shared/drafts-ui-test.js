require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");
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

test.section("yesNoPrompt");

const confirmPrompt = { menuTitle: "Sure?", menuMessage: "Really?" };
presses = ["yes", "no"];
shown = [];
const answers = [new DraftsUI().yesNoPrompt(confirmPrompt), new DraftsUI().yesNoPrompt(confirmPrompt)];
test.assertDeepEqual(answers, ["yes", "no"], "returns the button pressed each time");
test.assertDeepEqual(shown.map(buttonsOf), [["yes", "no"], ["yes", "no"]], "shows Yes and No once each time the same settings are used");
test.assertDeepEqual(confirmPrompt, { menuTitle: "Sure?", menuMessage: "Really?" }, "leaves the settings it was given unchanged");

test.section("insertAtCursor");

let stub = useEditor("- Clean gutters", [15, 0]);
new DraftsUI().insertAtCursor("@area(Sanity)");
test.assertEqual(stub.text, "- Clean gutters @area(Sanity)", "adds a space after other text");
test.assertDeepEqual(stub.range, [29, 0], "leaves the cursor after the insert");
test.assertEqual(stub.activations, 1, "returns focus to the editor");

stub = useEditor("- Clean gutters ", [16, 0]);
new DraftsUI().insertAtCursor("@area(Sanity)");
test.assertEqual(stub.text, "- Clean gutters @area(Sanity)", "adds no space after a space");

stub = useEditor("", [0, 0]);
new DraftsUI().insertAtCursor("@area(Sanity)");
test.assertEqual(stub.text, "@area(Sanity)", "adds no space at the start of the draft");

stub = useEditor("- Task @area(Personal)", [7, 15]);
new DraftsUI().insertAtCursor("@area(Sanity)");
test.assertEqual(stub.text, "- Task @area(Sanity)", "replaces the selection");

test.section("insertAtLineEnd");

stub = useEditor("- Buy milk\n- Call Sam", [4, 0]);
test.assertEqual(new DraftsUI().currentLine(), "- Buy milk", "reads the cursor's line without its line break");
new DraftsUI().insertAtLineEnd("\n\t");
test.assertEqual(stub.text, "- Buy milk\n\t\n- Call Sam", "inserts at the end of the line, not at the cursor");
test.assertDeepEqual(stub.range, [12, 0], "leaves the cursor after the insert");

stub = useEditor("- Buy milk\n\tnote\n- Call Sam", [2, 14]);
test.assertEqual(new DraftsUI().currentLine(), "- Buy milk", "reads the first line of a selection across lines");

stub = useEditor("- Call Sam", [10, 0]);
new DraftsUI().insertAtLineEnd("\n\t");
test.assertEqual(stub.text, "- Call Sam\n\t", "works on the last line");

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

test.section("displayDebugMessage");

const fakeApp = new RecordingApp();
const clipboard = fakeApp.copied;
setDraftsGlobals({ app: fakeApp, context: new RecordingContext() });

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
captureConsole(() => new DraftsUI().displayAppMessage("warning", "Careful"));
test.assertEqual(clipboard.length, 0, "a warning is not copied");

clipboard.length = 0;
captureConsole(() => new DraftsUI().yesNoPrompt(undefined));
test.assertEqual(clipboard[0]?.split("\n")[0], "Menu settings passed to yesNoPrompt() are undefined!", "yesNoPrompt reports missing settings as text");

test.summary();
