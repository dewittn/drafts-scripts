# Lint Rules

The full story of each project lint rule: what it catches, the bug or reason behind it, examples, where it is allowed, and what it misses. The lint message carries the short version. `docs/reference/drafts-runtime.md` keeps one line per linted fact, naming the rule.

## How the lint runs

`bun run lint` runs `bun lint` with the project's ESLint config on the `.js` and `.ts` files in `src/Scripts` and `src/Actions`, skipping the third-party files in `src/Scripts/vendor/`. `vendor/nr.js` is the owner's own helpers and is linted like any other script. The build output in `Library/Scripts` and `Library/Actions` is ignored. `.ts` files are parsed with `@typescript-eslint/parser`. `Library/Tests` gets only `drafts/require-path`. Tests stub `app.queueAction()` and other Drafts calls on purpose, so the other rules would only report noise there. The Bun tooling in `scripts/` gets `drafts/no-comments` and `@typescript-eslint/no-floating-promises`, which catches a promise nobody awaits.

There is no recommended rule set and no `no-undef`. `bun run typecheck` already catches undefined names. Only the rules below run, so every message is about Drafts or this repo's conventions.

- **Config.** `eslint.config.ts` joins the two configs in `scripts/lib/lint-config.ts`: the default export for Drafts code and `toolingConfig` for `scripts/`. The restricted-syntax rules are data there (`restrictions`): an id, its selectors, its message and the files where it is allowed. Each one is ESLint's built-in `no-restricted-syntax`, registered under its own `drafts/` name (through `eslint/use-at-your-own-risk`) so it gets its own rule id and its own baseline count. The three custom rules are in `scripts/lib/lint-rules.ts`.
- **Scripts.** Files are parsed as classic scripts (`sourceType: "script"`), as Drafts runs them.
- **Inline directives do nothing.** `linterOptions.noInlineConfig` is on, so `// eslint-disable` comments have no effect. The linter warns about them and `drafts/no-comments` reports them. Fix the code or, for code that broke a rule before the rule existed, use the baseline.
- **Messages.** Each says what is wrong, why (the Drafts fact) and what to use instead, and ends with the rule id.
- **Tests.** `scripts/lib/lint-rules.test.ts` runs the custom rules through ESLint's `RuleTester`, and lints valid and invalid samples for every restricted-syntax rule through the real Drafts config.

### Baseline

Existing violations are suppressed with bulk suppressions, in ESLint's format, in `eslint-suppressions.json`. Only new ones fail.

- Suppressions count violations per file and per rule, not per line. A file with one baselined `drafts/queue-action` fails as soon as it has two, and the linter then lists both, including the old one. Find the new one by what you just changed.
- A baselined violation that no longer occurs makes `bun run lint` fail with "There are suppressions left that do not occur anymore". Run `bun run lint --prune-suppressions` to drop it, then commit the updated file.
- `bun run lint --suppress-all` baselines every current violation. Use it only when a new rule lands and existing code already breaks it. Never use it to get a new violation past the check.

### Hook

`.claude/settings.json` runs `scripts/lint-hook.ts` after every `Edit` or `Write` (a `PostToolUse` hook). It reads the hook's JSON from stdin and takes `tool_input.file_path`. For an existing `.js` or `.ts` file in `src/Scripts`, `src/Actions` or `Library/Tests`, or a `.ts` file in `scripts`, it lints that one file with the project config and the baseline. An edit to a file in `Library/Scripts` or `Library/Actions` gets a message naming the `src/` file to edit instead, since the next build overwrites the edit. On errors it prints them to stderr and exits 2, which shows them to Claude next to the tool result (the edit has already happened). Otherwise it exits 0 silently, including for other files, missing input or bad JSON. It ignores stale suppressions, so fixing a baselined violation does not trip it; `bun run lint` asks for the prune.

## Rules

### `drafts/queue-action`

**Catches:** `app.queueAction(...)` anywhere except `shared/libraries/DraftsRuntime.ts`.

**Why:** `Action.find(name)` returns `undefined` for a name that matches no action, and `app.queueAction(undefined)` does nothing without an error. A renamed action then fails without a word. `DraftsRuntime.queueAction(name, draft)` looks the action up and reports a missing one through `DraftsUI.displayError()`. On 2026-12-02 a Morning Pages edit dropped the `Action.find()` check while tidying, although the rule was already in `drafts-runtime.md`. A direct call also ignores a cancel earlier in the run, which the `DraftsRuntime` methods honor (`drafts/cancel-or-fail`).

```javascript
app.queueAction(Action.find("Things Parser"), draft);
DraftsRuntime.queueAction("Things Parser", draft);
```

The first line is flagged; the second is the fix.

`DraftsRuntime.queueOptionalAction(name, draft)` looks the action up too, but shows a warning when it is missing instead of an error, so no error draft opens. Morning Pages uses it for its webhook.

Code that already holds an `Action` queues it with `DraftsRuntime.queueFoundAction(action, draft)`, which makes the same cancel check without looking the action up again. `ActionMenu` does this for actions from an action group, where a lookup by name could find a different action with the same name. `Attendance` does it too, because it reports a missing action in its own words ("so the practice plan did not load") and in the BVR log draft.

**Allowed in:** `shared/libraries/DraftsRuntime.ts`.

**Baselined:** nothing. The seven callers baselined when the rule landed (`Attendance.js`, `Team.js`, `Template.js`, `ActionMenu.js`, `items-to-pack.js`, `link-tools.js`, `cp/get-url.js`) moved to `DraftsRuntime` on 2026-12-03.

**Limits:** Only the direct `app.queueAction` call is seen. Aliasing `app` or calling through `app["queueAction"]` gets past it. The third-party files in `src/Scripts/vendor/` are not linted.

### `drafts/cancel-or-fail`

**Catches:** `context.cancel` and `context.fail`, called or not, anywhere except `shared/libraries/DraftsRuntime.ts`.

**Why:** Neither call stops the script, and neither stops an action queued with `app.queueAction()`, whether it was queued before or after the call. The script runs to its end, then the action's later steps are skipped; cancel stops silently, adding its message to the action log. `app.queueAction()` still returns `true` after either call. Drafts has no "was cancelled" property and no way to unqueue an action. Eval Draft probes on the Mac showed this on 2026-12-03, when 38 calls in 23 files cancelled or failed directly. A run that cancelled and then reached a queue, in the same function or in a caller, still ran the next action of a chain the cancel was meant to end.

`DraftsRuntime.cancel(message)` and `DraftsRuntime.fail(message)` set a flag for the run, then make the same `context` call and return what it returns (`undefined`). So they replace the direct calls one for one, `return context.cancel();` included. Once the flag is set, `DraftsRuntime.queueAction()`, `DraftsRuntime.queueOptionalAction()` and `DraftsRuntime.queueFoundAction()` queue nothing, note the skipped action in the action log and return `false`. Every run gets a fresh context, so an action that was queued starts with the flag clear.

```javascript
if (menu.show() == false) return context.cancel();
if (menu.show() == false) return DraftsRuntime.cancel();
```

The first line is flagged; the second is the fix. A file that calls `DraftsRuntime` loads it itself with `if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");`, rather than counting on another file having loaded it.

**Allowed in:** `shared/libraries/DraftsRuntime.ts`.

**Limits:**

- The third-party files in `src/Scripts/vendor/` are not linted. `vendor/nr.js` is.
- Only the global named `context` is seen. Aliasing it or reading `context["cancel"]` gets past the rule.
- The flag stops only queues made after the cancel. An action queued before it still runs, and nothing can recall it. The Drafts simulator logs a `warning` event when a run queues an action and then cancels or fails. The fix is to queue after the work that can fail.
- The flag covers only queues made through `DraftsRuntime.queueAction()`, `DraftsRuntime.queueOptionalAction()` and `DraftsRuntime.queueFoundAction()`. A direct `app.queueAction()` ignores it, and `drafts/queue-action` reports one anywhere but `DraftsRuntime`. `DraftsRuntime.queueEvenIfStopped()` ignores it on purpose, for `ErrorDraft` alone: the error draft's opener has to run after the cancel the error makes. It queues nothing and reports nothing when the action is missing, because reporting it would be another error.
- Nothing checks that a file calling `DraftsRuntime` requires it. A missing require is a `ReferenceError` that only shows up in Drafts, or in a test that loads the file on its own.

### `drafts/no-structured-clone`

**Catches:** any identifier named `structuredClone`, called directly or through `globalThis`.

**Why:** `structuredClone` is unreliable in Drafts. Copy plain data with `JSON.parse(JSON.stringify(value))`, or use `DraftsUI.settingsCopy()` for prompt settings.

```javascript
const copy = structuredClone(settings);
const copy = ui.settingsCopy("yesNoPrompt");
```

**Limits:** It also flags an unrelated property or variable of that name. None exists, and none should.

### `drafts/load-workspace`

**Catches:** `.applyWorkspace` on anything, outside `shared/libraries/DraftsRuntime.ts`.

**Why:** `app.currentWindow.applyWorkspace()` keeps about 1 MB of native memory per call. `DraftsRuntime.loadWorkspace(name, shownAs)` skips the call when that workspace is already showing. Native methods cannot be monkeypatched from JS, so a wrapper cannot catch stray calls at runtime; the linter can.

```javascript
app.currentWindow.applyWorkspace(Workspace.find("BVR"));
DraftsRuntime.loadWorkspace("BVR");
```

**Allowed in:** `shared/libraries/DraftsRuntime.ts`.

### `drafts/no-app-current-workspace`

**Catches:** `app.currentWorkspace`.

**Why:** It is deprecated and logs a warning on every read. Read `app.currentWindow.currentWorkspace` instead, and switch with `DraftsRuntime.loadWorkspace()`.

**Limits:** Only the property on the global `app` is checked.

### `drafts/no-process-mustache-template`

**Catches:** `.processMustacheTemplate` on anything.

**Why:** `draft.processMustacheTemplate()` returns `undefined` in Drafts 54. `Template` and `MustachePrompt` render with `MustacheTemplate.createWithTemplate()` instead.

```javascript
const text = draft.processMustacheTemplate("body", template);
const text = MustacheTemplate.createWithTemplate(template).render(data);
```

### `drafts/write-json`

**Catches:** any `.writeJSON(...)` call outside `modules/cp/filesystems/CloudFS.ts`.

**Why:** `FileManager.writeJSON()` can crash Drafts' native JSON serializer on some objects. `CloudFS.write()` round-trips the data through `JSON.parse(JSON.stringify())` before it calls `writeJSON`.

```javascript
FileManager.createCloud().writeJSON("/Library/Data/itj.json", showDict);
new CloudFS("/Library/Data").write("itj.json", showDict);
```

**Allowed in:** `modules/cp/filesystems/CloudFS.ts` (configured as `CloudFS.js`; an exemption follows its file's rename to `.ts`).

**Baselined:** `src/Actions/cabin23/itj-generate-show-links.js`, and `LinkShortener.#saveCache()` in `shared/libraries/kutt.ts`. The `LinkShortener` one is a raw `FileManager`: its constructor defaults `#files` to `FileManager.createCloud()`, and `ShortLinks` constructs it with no arguments. Only the unit test passes a stub.

**Limits:** The rule checks the method name, not the receiver. Telling a `FileManager` apart from anything else would mean following values through constructor defaults and private fields, which is how `kutt.ts` gets its `FileManager`, and a receiver-tracking rule would miss exactly that case. No class in `src/Scripts` or `src/Actions` defines a `writeJSON` method, so the name alone has no false positives today. A new wrapper should name its method `write`, as `CloudFS` does, rather than `writeJSON`.

### `drafts/no-date-only-string`

**Catches:** a date-only string (`YYYY-MM-DD`, nothing else) passed to `new Date(...)`, as a string literal or a template literal with no `${}`.

**Why:** `new Date("2026-09-07")` parses as UTC midnight, which is the day before in US time zones. `BVRUtilities.parseDateYMD()` splits the text into a local date.

```javascript
const start = new Date("2026-09-07");
const start = BVRUtilities.parseDateYMD("2026-09-07");
```

`Date.parse("2026-09-07")` is `drafts/no-date-parse`'s, which flags every `Date.parse`. Until 2026-12-07 this rule also flagged `Date.parse` with date-only text, on the belief that it too read the text as UTC. In Drafts it does not: Date.js's parser returns a `Date` at local midnight.

**Limits:** Only literal text is seen. `new Date(row.startDate)` or `` new Date(`${year}-09-07`) `` can hold a date-only string and is not flagged.

### `drafts/no-date-parse`

**Catches:** `Date.parse`, called or not, with any argument.

**Why:** Drafts loads Date.js, which replaces `Date.parse()` with its own parser (`drafts-runtime.md`, Date.js). It returns a `Date` or `null`, never a number. It returns `null` for a timestamp with milliseconds, the form `toISOString()` writes (`"2026-12-01T15:30:45.123Z"`). It reads a timestamp without milliseconds as local time, ignoring the `Z`, so `"2026-12-01T15:30:45Z"` came back five hours late on a Mac in US Eastern time. Arithmetic hides the `null`: `now.getTime() - null` is the whole timestamp. An Eval Draft probe on the Mac showed all of this on 2026-12-07. Bun's own `Date.parse()` reads these timestamps correctly, so the unit tests passed until the test runner loaded Date.js too, the same day.

The bug: `LinkShortener.needsSync()` in `shared/libraries/kutt.ts` read back the `syncedAt` it stores with `toISOString()` through `Date.parse()`. In Drafts that was `null`, so the link cache always counted as stale, and every Shorten Link, Find Short Link and Edit Short Link run first synced every link from Kutt. It now reads the time with `new Date()`.

```javascript
const age = now.getTime() - Date.parse(syncedAt);
const age = now.getTime() - new Date(syncedAt).getTime();
```

The first line is flagged; the second is the fix. A date-only string is read with `BVRUtilities.parseDateYMD()`, as for `drafts/no-date-only-string`.

**Limits:** Only `Date.parse` on the global `Date` is seen. Aliasing `Date` gets past it. Date.js's other parsers, `Date.parseExact()` and `Date._parse()`, are not flagged; nothing calls them.

### `drafts/no-alert`

**Catches:** a call to the global `alert()`.

**Why:** `alert()` blocks until someone taps OK, which hangs a run driven through the Drafts MCP server. Show debug output with `ui.displayDebugMessage(value, label)`, which does nothing unless `ui.debug` is on, and errors through `DraftsUI`. This is an error, not a warning, by the user's choice (2026-12-03).

```javascript
alert(JSON.stringify(value));
ui.displayDebugMessage(value, "value");
```

**Baselined:** nothing. The one baselined file, `shared/libraries/airtable-v2.js`, was deleted with the legacy Airtable code on 2026-12-04.

**Limits:** `globalThis.alert()` is not flagged.

### `drafts/display-error`

**Catches:** `app.displayErrorMessage(...)` outside `shared/libraries/DraftsUI.ts`.

**Why:** The message banner is gone before anyone can read it. Errors shown through `DraftsUI` are also logged, copied to the clipboard with their details, and written to an error draft that opens once the run ends, so the owner can read the whole error and hand it to a coding agent (see "Prompts and previews" in `drafts-runtime.md`). Use `DraftsUI.displayError()` in libraries, and `ui.displayErrorMessage()` or `ui.displayAppMessage("error", ...)` where a `DraftsUI` instance exists.

```javascript
app.displayErrorMessage("Agent list draft could not be found!");
DraftsUI.displayError("Agent list draft could not be found!");
```

**Allowed in:** `shared/libraries/DraftsUI.ts`.

**Baselined:** nothing. The one baselined file, `shared/libraries/airtable-v2.js`, was deleted with the legacy Airtable code on 2026-12-04.

**Limits:** Only the call on the global `app` is checked. Private helpers named `#displayErrorMessage` (`bear.ts`, `ulysses-v2.ts`) are fine; they call `DraftsUI.displayError()`.

### `drafts/archive-from-trash`

**Catches:** an assignment `isTrashed = false` in a statement that follows an `isArchived = true` assignment in the same block.

**Why:** A draft is in exactly one of inbox, archive or trash, and `isTrashed` and `isArchived` are two views of that one state, so the last setter wins. On a trashed draft, `isArchived = true` alone moves it to the archive, but `isArchived = true` followed by `isTrashed = false` ends in the inbox. The roster restore in `Team.findRosterDraft()` was first written as `isTrashed = false; isArchived = true`, which happens to end in the archive; the probe of 2026-12-07 showed the other order does not (see "Inbox, archive and trash" in `drafts-runtime.md`).

```javascript
roster.isArchived = true;
roster.isTrashed = false;
roster.update();

roster.isArchived = true;
roster.update();
```

**Limits:** The two assignments must be statements in the same block; the rule does not check that they are on the same object. `isTrashed = false` on its own is not flagged: it is the way to move a trashed draft to the inbox, and also moves one that was archived before it was trashed to the inbox, which only the runtime doc can warn about.

### `drafts/wiki-link`

**Catches:** a template literal with `[[` right before an expression, such as `` `[[${title}]]` ``, outside `shared/libraries/DraftsRuntime.ts` and `modules/nr/ShortLinks.ts`.

**Why:** Drafts reads a `/` inside a wiki-link as a section marker, so a slash in a title has to be written as `\/` (`[[Attendance: MSGB 26\/27 Winter]]`). This is the owner's finding of 2026-12-07, not checked by a probe. Create Practice Plan began linking the season's attendance draft by its title the same day, and a roster title such as `Attendance: MSGB 26/27 Winter` would have linked the wrong place. `DraftsRuntime.wikiLink(title)` escapes every slash, and the practice plan roster link, the coaching document's plan links and the error draft's link back all go through it.

```javascript
const link = `[[${roster.displayTitle}]]`;
const link = DraftsRuntime.wikiLink(roster.displayTitle);
```

**Allowed in:** `shared/libraries/DraftsRuntime.ts`, which builds the link, and `modules/nr/ShortLinks.ts`, which fills its own `[[key]]` placeholders in messages, not wiki-links.

**Baselined:** nothing.

**Limits:** A link built with `+` (`"[[" + title + "]]"`) is not flagged. Fixed links typed out in full, such as `"[[BVR Coaching]]"`, and template tags in `.md` templates are not code and are not checked.

### `drafts/no-shadow-drafts-global`

**Catches:** a top-level `const`, `let`, `var`, `function` or `class` named `draft`, `editor`, `app`, `context`, `device`, `action` or `console`, in `src/Scripts` or `src/Actions`.

**Why:** An action and every file it requires run as classic scripts in one global scope, so a top-level name in one is seen by all the others. Drafts puts its globals on the global object, and a top-level declaration of the same name hides them. Every library function the run calls then reads the action's value, and one that runs before the declaration's line throws a ReferenceError, even behind a `typeof draft` guard. Until 2026-12-05 Author Update and Beyond the Book declared `const draft = new AuthorUpdate()` (and `new BeyondTheBook()`), so in those runs `DraftsRuntime.findDraft()` would have compared against the template object, not the open draft. Neither path called it, so nothing broke. The simulator models this: it runs every file in one `vm` context with the globals on the context object.

```javascript
const draft = new AuthorUpdate();
const authorUpdate = new AuthorUpdate();
```

**Limits:** Only plain top-level names are checked. A destructured name (`const { draft } = values`) and a `var` inside a top-level block, which also lands in the global scope, are not flagged. Parameters and declarations inside a function are fine, which is why many functions can take a `draft` parameter. Other Drafts globals (`Draft`, `Prompt`, `HTTP`, ...) are left out: they are classes, so code would rarely redeclare them by accident.

### `drafts/no-comments`

**Catches:** every comment except JSDoc blocks and section headers.

**Why:** Code in this repo has no comments. Small functions with names that say what they do carry the meaning. A comment is loaded into context as fact and nothing keeps it true when the code changes. Drafts quirks go in `docs/reference/drafts-runtime.md`. Section headers stay because they help the owner see how a file is laid out. They name a section and describe no behavior, so they have nothing to drift from.

Allowed:

- A JSDoc block, any block comment that starts with `/**`, including inline casts such as `/** @type {any} */ (value)`.
- A border line: `//` followed by three or more asterisks and nothing else. One on its own is allowed.
- Title lines (`// * Title` or `// Title`) inside a box: a run of whole-line `//` comments on consecutive lines, with a border line above and below them in the same run.

- A one-line header: a title between dashes, three or more on each side (`// --- Title ---`), on a line of its own.

```javascript
// **********************
// Attendance form
// **********************

// ***************
// * Kutt Class
// ***************

// --- season IDs ---
```

Flagged:

- Any other line comment, including one at the end of a line of code (even a border).
- A block comment that does not start with `/**`.
- A title with no border below it, or a box broken by a blank line.
- `// eslint-disable` and other directive comments.

**Baselined:** nothing (`eslint-suppressions.json` holds no `drafts/no-comments` entry).

**Limits:** Anything between two borders passes, so commented-out code inside a box is not caught.

### `drafts/require-path`

**Catches:** `require("...")` whose string, read from `Library/Scripts/`, names no source file. `Scripts/...` and `Actions/...` paths are checked in `src/`, never in the build output, and a required `x.js` is found when only `x.ts` exists. Anything else (`../Tests/...`) is checked in `Library/`. Also checked in `Library/Tests`.

**Why:** Drafts resolves every require path from `Library/Scripts/`, whatever file the call is in. A test in `Library/Tests/unit/cp/` writes `require("../Tests/fixtures/assertions.js")`, never `../../fixtures/assertions.js`. `bun run test` falls back to the requiring file's folder for older tests, so a wrong path can pass locally and fail under Eval Draft in Drafts.

```javascript
require("../utils/TextUtilities.js");
require("modules/cp/utils/TextUtilities.js");
```

**Limits:** Only a string literal, or a template literal with no `${}`, is checked. `require(path)` is skipped. A path is checked for existence only, not whether its case matches the file on disk.

### `drafts/settings-copy`

**Catches:** a variable declared from a `.settings("...")` call, or read from a class's own `this.settings` or `this.#settings` field (`this.settings.updateStatusOfDoc`), destructured or not, that the code then changes: an assignment to one of its properties, or `push`, `unshift`, `splice`, `pop`, `shift`, `sort` or `reverse` called on it or on one of its properties. Not run on `Library/Tests`.

**Why:** `DraftsUI.settings(fnName)` returns the same object on every call, so a change made to it lasts for the rest of the run. A prompt that adds its items to it shows them twice the next time it is built in the same run, as a retried prompt or a loop does. `Team.insertPlayerName()`, `Team.updateRoster()`, `Team.#getTeamIDFromPrompt()` and Archive Notes' `#processNote()` all did this until the bug fix round of 2026-12-06. `settingsCopy()` gives a fresh copy to change.

The Content Pipeline classes hold the settings file the run loaded on a field (`this.settings` in the managers, `this.#settings` in `Statuses` and `DocumentFactory`), and every class in the run reads the same object, so changing a section read from it has the same effect. `StatusManager.updateStatus()` appended the document's title and status to `updateStatusOfDoc.menuSettings.menuMessage` this way until the bug fix round of 2026-12-06, so a second status menu in one run showed the first document's line too. It now builds the menu as a new object. The pipeline's menus have back buttons, so the same menu often shows twice in a run: a probe in Drafts on 2026-12-06 showed the real status picker's second showing reading "Please select a status for: Probe A for: Probe B".

Copy first, then set any `Date` on the copy. `settingsCopy()` copies through JSON, which turns a `Date` into a string, and an untouched date field then comes back from the prompt as that string, not a `Date` (`drafts-runtime.md`). JSON also drops `undefined` values and functions.

```javascript
const { menuSettings } = this.bvr.ui.settings("updateRoster");
menuSettings.menuItems.push(contentLabel);

const { menuSettings } = this.bvr.ui.settingsCopy("updateRoster");
menuSettings.menuItems.push(contentLabel);

const { menuSettings } = this.settings.updateStatusOfDoc;
menuSettings.menuMessage += title;

const { menuSettings } = this.settings.updateStatusOfDoc;
const menu = this.ui.buildMenu({ ...menuSettings, menuMessage: `${menuSettings.menuMessage}${title}`, menuItems });
```

**Baselined:** nothing. The Content Pipeline menus that already changed their section of `this.settings` when the rule learned to follow it (`Statuses.select()`, `DocumentFactory.#promptForDocID()`, `DocumentManager` Modify Active Doc, `MenuOrchestrator` and `NavigationManager`, twelve places) were baselined, then moved to new objects in the next round (2026-12-06). That round also replaced `UIUtilities.addRecordColumnsToMenuPicker()`, which changed the settings it was passed where the rule could not see it, with `menuWithRecordPicker()`, which returns a new menu. `Game.ts` (`recordOpponent`, `recordScore`) and `AuthorUpdate.ts` (`getMonthFromPrompt`) were baselined when the rule was added and moved to `settingsCopy()` in the next round (2026-12-06).

**Limits:** Only a value held in a variable is followed. A section stored on a field (`this.#displayMsgs = ui.settings("displayMsgs")`), passed to a function that changes it, or copied into another variable first is not checked. Any method named `settings` counts, whatever its receiver. A settings field is followed only on `this` itself: `this.bvr.settings.x` is not checked, and neither is a field with another name that holds settings (`this.#config`). A field named `settings` that holds a copy of its own is reported anyway.

## Adding a rule

When a bug fix can be expressed as a pattern in the code (a call, a global, a property), add the rule in the same round as the fix.

1. Add an entry to `restrictions` in `scripts/lib/lint-config.ts`: an id, the selectors, a message (what is wrong, why, what to use instead, with no final period; the rule id is appended), and `allowedIn` for the files that may break it. Write a custom rule in `scripts/lib/lint-rules.ts` only when a selector cannot express the check.
2. Add valid and invalid cases to `scripts/lib/lint-rules.test.ts`. The test fails when a restriction has no cases.
3. If existing code breaks the new rule and the fix is not part of this round, run `bun run lint --suppress-all` and list what was baselined in the rule's entry here.
4. Write the rule's entry in this file.
5. Shrink the fact's entry in `docs/reference/drafts-runtime.md` to one line naming the rule. A fact that cannot be linted keeps its full entry there.
