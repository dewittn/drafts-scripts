require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/drafts-globals.js");

const test = new TestAssertions("The error draft");

const steps = [];
const saved = new Map();

class StoredDraft {
  constructor(uuid) {
    this.uuid = uuid;
    this.content = "";
    this.tags = [];
  }

  static create() {
    return new StoredDraft(`ERROR-${saved.size + 1}`);
  }

  static find(uuid) {
    return saved.get(uuid);
  }

  get displayTitle() {
    return this.content.split("\n")[0].replace(/^#+\s*/, "");
  }

  get permalink() {
    return `drafts://open?uuid=${this.uuid}`;
  }

  addTag(tag) {
    this.tags.push(tag);
  }

  append(text, separator = "\n") {
    this.content = `${this.content}${separator}${text}`;
  }

  update() {
    saved.set(this.uuid, this);
    steps.push(`save ${this.displayTitle}`);
  }
}

class StepApp extends RecordingApp {
  queueAction(queued, target) {
    steps.push(`queue ${queued.name} on ${target.displayTitle}`);
    return super.queueAction(queued, target);
  }
}

const files = {};
const fakeApp = new StepApp();
const runContext = new RecordingContext();
const roster = new StoredDraft("ROSTER");
roster.content = "# Attendance: FU 2026 Fall";
saved.set(roster.uuid, roster);

setDraftsGlobals({
  Draft: StoredDraft,
  app: fakeApp,
  context: runContext,
  action: { name: "Record Attendance" },
  draft: roster,
  Action: { find: (name) => (name == "Open Error Draft" ? { name } : undefined) },
  editor: { load: (target) => steps.push(`open ${target.displayTitle}`), activate: () => steps.push("activate") },
  FileManager: { createCloud: () => ({ readJSON: (path) => files[path] }) },
  strftime: (date, format) => `${format}(${date instanceof Date})`,
});
require("shared/libraries/DraftsUI.js");

const settings = { tag: "errors", heading: "Failed:", unknownAction: "a script", timeFormat: "%H:%M", labels: { when: "At", ranOn: "From", untitled: "no title" } };
const errorDrafts = () => [...saved.values()].filter((stored) => stored.tags.includes(settings.tag));

test.section("when the error draft cannot be made");

const ui = new DraftsUI();
test.assertDoesNotThrow(() => ui.displayErrorMessage("The roster has no date line.", { team: "fixture-us" }), "the error path does not throw");
test.assertDeepEqual(fakeApp.messages("error"), ["The roster has no date line."], "the banner still shows");
test.assertEqual(fakeApp.clipboard, 'The roster has no date line.\n- team: "fixture-us"', "the report is still copied");
test.assertDeepEqual(runContext.cancels, ["The roster has no date line."], "and the run is still cancelled");
test.assertDeepEqual(steps, [], "nothing is saved, queued or opened");

test.section("an error that does not stop the run, after the run was cancelled");

files["/Library/Data/error-draft.json"] = settings;
ui.displayAppMessage("error", "No Drafts action named \"Shortcut: Attendance Taken\", so the shortcut did not run.", { draftID: "ROSTER" });

const [errorDraft] = errorDrafts();
test.assertLines(
  errorDraft.content.split("\n"),
  [
    "# Failed: Record Attendance",
    "",
    "No Drafts action named \"Shortcut: Attendance Taken\", so the shortcut did not run.",
    "",
    "- At: %H:%M(true)",
    "- From: [Attendance: FU 2026 Fall](drafts://open?uuid=ROSTER)",
    '- draftID: "ROSTER"',
  ],
  "the draft is tagged and names the action, and holds the whole message, the time, a link back to the draft the action ran on, and the details",
);
test.assertDeepEqual(
  steps,
  ["save Failed: Record Attendance", "queue Open Error Draft on Failed: Record Attendance"],
  "it is saved in full, then Open Error Draft is queued on it, despite the earlier cancel, and nothing opens it during the run",
);
test.assertDeepEqual(runContext.cancels, ["The roster has no date line."], "and the run is not cancelled");

test.section("a second error in the same run");

steps.length = 0;
setDraftsGlobals({ draft: new StoredDraft("NEVER-SAVED") });
ui.displayErrorMessage("Attendance could not be sent.");

test.assertArrayLength(errorDrafts(), 1, "goes into the same draft");
const second = errorDraft.content.split("\n---\n")[1];
test.assertLines(
  second.split("\n"),
  ["", "Attendance could not be sent.", "", "- At: %H:%M(true)"],
  "after a rule, with no link back when the action's draft was never saved",
);
test.assertDeepEqual(steps, ["save Failed: Record Attendance"], "which is saved, and its opener is not queued again");
test.assertEqual(runContext.cancels.length, 2, "and the run is cancelled");

test.section("an error from an untitled draft");

const untitled = new StoredDraft("UNTITLED");
saved.set(untitled.uuid, untitled);
setDraftsGlobals({ draft: untitled });
ui.displayAppMessage("error", "Nothing to send.");
test.assertIncludes(errorDraft.content.split("\n"), "- From: [no title](drafts://open?uuid=UNTITLED)", "links back under the untitled label");

test.summary();
