# Drafts Runtime Behavior

Facts about how Drafts runs these scripts that are not obvious from the code and have caused real bugs. Each was verified in the app; dates and Drafts versions are noted where known.

## Every action run starts from scratch

Each action run gets a fresh JavaScriptCore context. Globals and class static fields reset on every run, and the JS heap is freed when the run ends. Verified 2026-10-12 on Drafts 54.1: a `globalThis` counter and a `static` counter both read 1 on four consecutive runs.

Caching or singletons that rely on state surviving between runs cannot work. Within one run, plain object reuse or the per-run `ServiceContainer` registry is all that applies. Anything that must persist goes in a file, a draft, or Drafts' own storage.

The October 2025 singleton work (`getInstance()` on BVR, Team, ContentPipeline) assumed otherwise and was removed in PR #7.

## Drafts writes the global `draft` back when a script step ends

When an action runs on a draft that is open in the editor, Drafts writes the global `draft` object back to the editor when the script step finishes. Changes made to the same draft through a separate `Draft.find()` copy appear briefly and then revert, even after `editor.setText()`.

Mutate the global `draft` when it is the target. `DraftsRuntime.findDraft()` in `shared/libraries/DraftsRuntime.js` does this:

```javascript
const target = DraftsRuntime.findDraft(targetID); // draft when draft.uuid == targetID, else Draft.find(targetID)
```

Found on the Record Attendance action (PR #5, 2026-10-10).

The same applies wherever a script changes the draft it was run on: Record Attendance, Clean Up Coaching Document, Send To-do's to things, QueryLetter when the agent list is the open draft, the season record draft in `Season` (Record Score, Edit Game), the game report in `GameEditor`, Delete Practice Plan and the unflagging of last week's plan in `PracticePlan`, and `DraftsDocument` in the Content Pipeline. When the draft is also loaded in the editor (Record Attendance pins it), keep the editor buffer and the draft object in agreement.

A draft that a script opens in the editor gets the same treatment. Create Practice Plan flags, tags and saves the new draft before it opens it. If the draft were marked after opening, the editor would write its unmarked copy back over the flag.

## Drafts API return values

- `Action.find(name)` returns `undefined` for a name that matches no action, and `app.queueAction(undefined)` does nothing without an error. Check the result and report a missing action.
- `app.queueAction()` runs the queued action only after the current script ends, never inline. So any prompt or message the same script shows after queuing appears before the queued action runs. To run something after a queued action, queue it too: queued actions run in order, and an action with a callback step (such as `Shortcut: Attendance Taken`) should finish before the next one starts (not yet verified in the app, 2026-12-02). Record Attendance queues Load Practice Plan behind the shortcut for this reason.
- `Draft.query()` returns an empty array, not `undefined`, when nothing matches.
- `context.fail(message)` shows the message itself and stops the action's later steps. No separate error dialog is needed. Send to Fastmail and Send to Gmail fail on error so a later step, such as trashing the draft, does not run.
- `draft.setTemplateTag()` takes strings only. Anything else logs "Invalid tag name and value strings". `Template` skips unset tags, turns numbers and booleans into text, and leaves lists and objects to Mustache. BVR messages skip list tags such as `assistants` for the same reason.
- `draft.processMustacheTemplate()` returns `undefined` in Drafts 54, so `Template` and `MustachePrompt` render with `MustacheTemplate.createWithTemplate()` instead. `MustacheTemplate` keeps the newline after a section tag that sits on its own line, so put section tags inline.
- Mustache templates cannot use Drafts tags such as `[[date|%Y]]`. That is why BVR sets a `current_year` tag.
- Drafts' flag colors, in the order of their `flagType` numbers 0 to 6, are orange, red, purple, blue, yellow, green, gray (`Template.flagColors`). Setting `flagType` also flags the draft. An unknown color name leaves it unflagged.
- `FileManager.writeJSON()` can crash Drafts' native JSON serializer on some objects. `CloudFS` round-trips data through `JSON.parse(JSON.stringify())` first.
- `structuredClone` is unreliable in Drafts. Copy plain data with JSON instead, as `DraftsUI.settingsCopy()` does.

## Prompts and previews

- A picker prompt's `fieldValues[name]` is an array of selected row indexes, one per column (`{ score: [4, 8] }`), not the values. Map them back through the column arrays, as `Game` does.
- A date picker field cannot be left empty. Edit Season uses a "Has a last day" switch so a season can have no last day.
- Prompts show Markdown as typed, so strip markers such as `**` before showing text in one (What's for Lunch does this).
- In an HTML preview, `Drafts.send("link", value)` reaches the script in `context.previewValues` only after the preview closes.
- The message banner is gone before anyone can read it. `DraftsUI` therefore always logs errors and warnings too, to the action log or the log draft when one is set. Every error shown through `DraftsUI` (`displayErrorMessage`, `displayAppMessage("error")`, or the static `DraftsUI.displayError()` that libraries use) is also copied to the clipboard with its details, so it can be pasted straight into a bug report or a coding session.
- `alert()` blocks until someone taps OK, which hangs a run driven through the MCP server. Show debug output with `ui.displayDebugMessage(value, label)` instead: it does nothing unless `ui.debug` is on, and when on it logs the value, copies it to the clipboard and shows it in an OK prompt.
- `DraftsUI.settings(fnName)` returns the same object on every call. Code that adds fields or buttons must work on a copy (`settingsCopy()`), or a retried prompt repeats them. `yesNoPrompt` adds its buttons to the object it is given, so callers pass a copy.

## Workspaces

- `app.currentWindow.applyWorkspace()` keeps about 1 MB of native memory per call. `DraftsRuntime.loadWorkspace()` skips the call when `app.currentWindow.currentWorkspace.name` already matches; every call site goes through it. (`app.currentWorkspace` is deprecated and logs a warning on every read.)
- `applyWorkspace(undefined)` resets the window to the built-in "Default" workspace. No saved workspace is named "default". It shows as "Default", so `loadWorkspace("default")` always resets; `loadWorkspace("default", "Default")` skips while it is showing (DraftsDocument does this).
- Native methods such as `applyWorkspace` cannot be monkeypatched from JS, so a wrapper never sees the calls.
- `Draft.prototype.activate()` in `vendor/nr.js` defaults to the workspace "default", so it always resets the window to the built-in workspace.
- Morning Pages calls `loadWorkspace("default")` on purpose, so it always applies, even when Default is showing. The reset may also change the drafts list. Starting morning pages applies "default" twice (directly and through `activate()`), and both reset the window.

## iCloud files

- A half-synced iCloud copy of a JSON file reads as empty or null. Code that reads runtime JSON (team files, `formLinks.json`) throws on a file that exists but is not usable, so it is never overwritten or replaced by a fallback. `DataFile.loadValidated()` and `DataFile.saveValidated()` in `modules/cp/filesystems/CloudFS.js` do this, called from `TeamFileStore.load()` and `FormLinkStore.load()`. A missing file is different. A missing `formLinks.json` starts empty and is created, with its folder, on first save. A missing team file makes `Season` fall back to `records.json`, and only Start New Season creates one (`TeamFileStore.create()`).

## Dates and calendars

- `new Date("2026-09-07")` parses as UTC midnight, which is the day before in US time zones. Parse `YYYY-MM-DD` by splitting it into a local date (`BVRUtilities`).
- A multi-day all-day calendar event's `endDate` comes back either as the last day at 23:59:59 or as the next day at midnight. Code must handle both. Weekly Schedule shows an event on every day it covers, and an event ending exactly at midnight stops the day before.

## Names that must match something outside the repo

Scripts find these by name. Renaming one in Drafts, Shortcuts or Things breaks the caller without an error unless the caller checks.

| Name | Kind | Used by |
|---|---|---|
| `Things Parser` | Drafts action | BVR `Team` (game-day and end-of-season projects), Items to Pack |
| `Send To-do’s to things` (curly apostrophe) | Drafts action | Morning Pages |
| `New from selection`, `DayOne` | Drafts actions | Morning Pages |
| `Shortcut: Attendance Taken` | Drafts action | Record Attendance, after the attendance is sent |
| `Load Practice Plan` | Drafts action | Record Attendance queues it after `Shortcut: Attendance Taken`, on a scratch draft tagged with the team's tag, so the todos pop-up comes last |
| `Clear Clipboard` | Drafts action | Link Tools |
| `Markdown Link` | Drafts action | Get URL (CP), Link Tools |
| `Insert Website Title` | Drafts action | Link Tools |
| `Link Actions`, `Template Actions`, `File As Actions`, `NextCloud Actions`, `Bear Actions`, `Send To Actions` | Drafts action groups | Link Tools, Insert Template, File As, Send to NextCloud, Send to Bear, Send To (`ActionMenu.createFromGroup()`) |
| `workspace` in BVR settings, `defaultWorkspace` in CP settings, `workspaceName` in a CP template's settings | Drafts workspaces | `BVR`, `ContentPipeline`, `Template` (through `DraftsRuntime.loadWorkspace()`) |
| `Complete Game Day Tasks` | Apple Shortcut | Submit Game Report, the first time a game is submitted |
| `Get Things Projects` | Apple Shortcut | Insert Things Project (`things.projectsShortcut` in `nr-settings.yaml`) |
| `nextAction` in a CP template's settings | Drafts action | `Template` queues it after creating the draft |

Menu actions such as the BVR Action Menu and Insert MD Characters read `actionList`, the action names in menu order. It is not in the repo: it is defined in the action's Script step in Drafts, before the `require` line. `ActionMenu` leaves out a name with no matching action and warns, so one renamed action does not break the menu.

## Testing inside Drafts with the Eval Draft action

The Drafts MCP server's `drafts_run_action` only returns "Ran action", never output. To see results:

1. Create a scratch draft whose content is JavaScript.
2. Run the native **Eval Draft** action on it.
3. Read the draft back. Eval Draft appends `//-//` and the value of the script's **last expression**. It overwrites any `draft.content = ...` you set yourself, so make the report string the final expression.
4. Trash the scratch draft.

To run a unit test file this way, capture `console.log` into an array, `require("../Tests/unit/...-test.js")` inside try/catch, restore `console.log`, and end with the joined output. Run one test file per Eval run: test files declare a top-level `const test`, so a second file in the same context throws a redeclaration error.

`Library/Tests/fixtures/bvr-stubs.js` reads `Library/Data/bvr/ui.yaml` through the test runner's loader. Under Eval Draft that loader is missing, so it reads the built `ui.json` instead.

Avoid actions that call `alert()` (such as "Singleton Simple") when driving Drafts through the MCP server. An alert blocks until someone dismisses it.

- Each iCloud `FileManager` call is slow: one `listContents` plus two `isDirectory` calls took about 20 seconds on 2026-10-21. A probe run through Eval Draft should not list folders or read many files.

## Build environment

Commits are SSH-signed through `op-ssh-sign`, and `bun run sync` runs `op inject` for `.yaml.tpl` secrets. Both fail with "1Password: Could not connect to socket. Is the agent running?" when the 1Password **desktop app** is not running (the Safari extension alone does not count). Check `pgrep -x 1Password`. If it is absent, `open -a 1Password`, wait a few seconds, and retry. If it is running and Claude Code's sandbox is on, the sandbox is blocking the socket.

A failed `op inject` leaves the BVR and CP JSON untouched, because `sync` stops at the inject step, before the YAML conversion and the push. The clean step still runs, so any `.yaml` rendered before the failure is deleted. Re-run `bun run sync` once 1Password is up.
