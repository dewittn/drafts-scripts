# Drafts Runtime Behavior

Facts about how Drafts runs these scripts that are not obvious from the code and have caused real bugs. Each was verified in the app; dates and Drafts versions are noted where known.

How Ulysses answers the calls these scripts make is in [Ulysses Runtime Behavior](ulysses-runtime.md); read it before editing code that talks to Ulysses.

A fact that `bun run lint` enforces is one line here naming its rule. The rule's message gives the fix, and [Lint Rules](lint-rules.md) has the full story.

Code has no comments, so a Drafts quirk the code works around is written down here, not beside the code (`drafts/no-comments`).

## Every action run starts from scratch

Each action run gets a fresh JavaScriptCore context. Globals and class static fields reset on every run, and the JS heap is freed when the run ends. Verified 2026-10-12 on Drafts 54.1: a `globalThis` counter and a `static` counter both read 1 on four consecutive runs.

Caching or singletons that rely on state surviving between runs cannot work. Within one run, plain object reuse or the per-run `ServiceContainer` registry is all that applies. Anything that must persist goes in a file, a draft, or Drafts' own storage.

The October 2025 singleton work (`getInstance()` on BVR, Team, ContentPipeline) assumed otherwise and was removed in PR #7.

Within one run, an action and every file it requires share one global scope, so a top-level `draft`, `editor` or other Drafts global name hides that global from all of them (`drafts/no-shadow-drafts-global`). Shown in the simulator on 2026-12-05; in Drafts it is inferred from required classes being visible to the action and from two test files clashing on `const test` in one Eval run, not probed directly.

Drafts resolves every `require()` path from `Library/Scripts/`, whatever file the call is in (`drafts/require-path`).

## Drafts writes the global `draft` back when a script step ends

When an action runs on a draft that is open in the editor, Drafts writes the global `draft` object back to the editor when the script step finishes. Changes made to the same draft through a separate `Draft.find()` copy appear briefly and then revert, even after `editor.setText()`.

Mutate the global `draft` when it is the target. `DraftsRuntime.findDraft()` in `shared/libraries/DraftsRuntime.ts` does this:

```javascript
const target = DraftsRuntime.findDraft(targetID); // draft when draft.uuid == targetID, else Draft.find(targetID)
```

Found on the Record Attendance action (PR #5, 2026-10-10).

The same applies wherever a script changes the draft it was run on: Record Attendance, Clean Up Coaching Document, Send To-do's to things, Clean Up Query Tracker, QueryLetter when the agent list is the open draft, the roster in `Team.findRosterDraft()`, which moves a trashed roster back to the archive before Record Attendance, Bus Home, Clear Attendance, Copy Player Names, Update Roster or Insert Player Name uses it, the season record draft in `Season` (Record Score, Edit Game), the game report in `GameEditor`, Submit Game Report Test trashing its report when run from it, Delete Practice Plan and the unflagging of last week's plan in `PracticePlan`, and `DraftsDocument` in the Content Pipeline. When the draft is also loaded in the editor (Record Attendance pins it), keep the editor buffer and the draft object in agreement.

A draft that a script opens in the editor gets the same treatment. Create Practice Plan flags, tags and saves the new draft before it opens it. If the draft were marked after opening, the editor would write its unmarked copy back over the flag. Submit Game Report Test likewise trashes a new test report before it opens it. Loading a trashed draft into the editor leaves it in the trash, and running an action from it works as from any draft (verified in Drafts 2026-12-06 with Submit Game Report Test).

## Drafts API return values

- Check `Action.find()` before queueing: queue through `DraftsRuntime.queueAction()`, `DraftsRuntime.queueOptionalAction()` when a missing action should only warn, or `DraftsRuntime.queueFoundAction()` for an `Action` already found (`drafts/queue-action`).
- `app.queueAction()` runs the queued action only after the current script ends, never inline. So any prompt or message the same script shows after queuing appears before the queued action runs. To run something after a queued action, queue it too: queued actions run in order, and an action with a callback step (such as `Shortcut: Attendance Taken`) finishes before the next one starts (see the next entry). Record Attendance queues Load Practice Plan behind the shortcut for this reason.
- `app.queueAction()` works on a draft that was never saved. The queued action runs and sees the draft's content, and the draft is still not in the store when it runs (`Draft.find(draft.uuid)` is `undefined`); it is saved only if the queued action saves it. So a draft made just to hand to another action, such as Items to Pack's packing list for Things Parser, needs no `update()` first. Verified 2026-12-06 on the Mac with an Eval Draft probe that queued Eval Draft on an unsaved draft.
- Template tags set with `draft.setTemplateTag()` carry over to an action queued on that draft, whether or not the draft was saved. In the queued run, `draft.getTemplateTag()` and `draft.processTemplate()` see them, and `draft.uuid` is the same. So Things Parser, queued by Game Day Tasks, fills a game-day project's `[[game_date]]` with `draft.processTemplate()`. Verified 2026-12-07 on the Mac with an Eval Draft probe that set a tag, then queued Eval Draft on an unsaved draft and on a draft saved after the tag was set.
- An action queued on a saved draft sees the draft as last saved when it runs, including text saved after it was queued: the global `draft`, `Draft.find(draft.uuid)` and, for Eval Draft, the script itself. Loading that draft into the editor from the queued run and activating the editor, as Open Error Draft does, leaves the saved text as it is, with nothing written back from an older copy. So a second error added to the error draft after its opener was queued is shown. Verified 2026-12-07 on the Mac with an Eval Draft probe.
- An x-callback step (Shortcuts, Bear and other apps) opens the called app in the foreground, then returns to Drafts. Callbacks never run in the background, so the action waits for the return. Verified by the user on iOS, 2026-12-03; not checked on the Mac.
- `CallbackURL.open()` returns `true` only when the app answers x-success. A cancel, an x-error, a timeout or an invalid URL returns `false` with the reason in `status`, and the reply need not carry an `error` field, so judge a callback by what `open()` returns, not by the reply alone. `Bear` and `Ulysses` count any callback they wait on that is not confirmed as an error, so `BearSender` keeps the draft (bug fix rounds, 2026-12-06). From the Drafts documentation (`types/drafts.d.ts`), not probed in the app.
- `context.cancel()` and `context.fail()` do not stop the script or an action it queues, so cancel and fail through `DraftsRuntime`, and queue after the work that can fail (`drafts/cancel-or-fail`).
- What happens to a draft after an action succeeds (nothing, archive or trash) is the user's After Success setting: a global default, overridden per action. Code can't see it, so nothing in the repo may rely on it. Only code that trashes or archives a draft moves it.
- `Draft.query()` returns an empty array, not `undefined`, when nothing matches.
- Inbox, archive and trash: a draft is in exactly one of them, and `isTrashed` and `isArchived` are two views of that one state. Trashing an archived draft forgets the archive, so `isTrashed = false` on it later moves it to the inbox. `Draft.find()` finds a trashed draft, with `isTrashed` true and `isArchived` false. Not probed: `isArchived = false` on a trashed draft, `isTrashed = false` on a draft that is not in the trash, and flags or tags. Verified 2026-12-07 on the Mac with an Eval Draft probe.
- To restore a trashed draft to the archive, set `isArchived = true` alone, then `update()`; the last setter wins, so `isTrashed = false` after it sends the draft to the inbox (`drafts/archive-from-trash`).
- Drafts loads Date.js: the original Datejs 1.0 Alpha-1 build from 2008 with its extras file, not the later fork published on npm as `datejs` 1.0.0-rc3. `Date.prototype` carries `format()`, `addDays()`, `addMonths()`, `clearTime()`, `isToday()` and the rest, and `Date` gets `today()`, `compare()`, `parseExact()`, `strftime()` and the rest. The fork's additions do not exist: `getDayName()`, `getMonthName()`, `addQuarters()`, `addWeekdays()`, `getQuarter()`, `Date.i18n`, `TimeSpan` and `TimePeriod` are undefined, so a call to one throws a TypeError. `format()` takes strftime and PHP letters, not Unicode patterns: `new Date(2026, 11, 6).format("%B Y")` gives "December 2026" and `format("MMMM yyyy")` gives `DecDecDecDec 26262626`. `toString("MMMM yyyy")` takes the Unicode pattern and gives "December 2026". Author Update passes `"%B Y"` from `templates.yaml`. `types/drafts.d.ts` declares none of them. Verified 2026-12-07 on the Mac with an Eval Draft probe. The simulator loads the same build, from the `datejs-coolite` package, and a tooling test compares its members with the probe's lists.
- `Draft.find(undefined)` and `Calendar.find(undefined)` return `undefined` and do not throw. Verified 2026-12-05 on the Mac with an Eval Draft probe.
- `context.fail(message)` shows the message itself and stops the action's later steps. No separate error dialog is needed. Send to Fastmail and Send to Gmail fail on error so a later step, such as trashing the draft, does not run.
- `draft.setTemplateTag()` takes strings only. Anything else logs "Invalid tag name and value strings". `Template` skips unset tags, turns numbers and booleans into text, and leaves lists and objects to Mustache. BVR messages skip list tags such as `assistants` for the same reason.
- `draft.processMustacheTemplate()` returns `undefined` in Drafts 54 (`drafts/no-process-mustache-template`).
- `MustacheTemplate` keeps the newline after a section tag that sits on its own line, so put section tags inline.
- Mustache templates cannot use Drafts tags such as `[[date|%Y]]`. That is why BVR sets a `current_year` tag.
- Drafts' flag colors, in the order of their `flagType` numbers 0 to 6, are orange, red, purple, blue, yellow, green, gray (`Template.flagColors`). Setting `flagType` also flags the draft. An unknown color name leaves it unflagged.
- `FileManager.writeJSON()` can crash Drafts; write JSON through `CloudFS` (`drafts/write-json`).
- `structuredClone` is unreliable in Drafts (`drafts/no-structured-clone`).

## HTTP and vendor scripts

Verified 2026-12-30 on the Mac with Eval Draft probes against a server on `127.0.0.1`.

- `HTTP.request()` with method `POST` and no `data` sends an empty body (`Content-Length: 0`), with `Content-Type: application/json`. With `data: {}` and JSON encoding it sends `{}`, so leave `data` out when the body must be empty.
- A request that gets no answer does not throw. `success` is `false`, `statusCode` is `-1` and `error` says why ("The request timed out.", "Could not connect to the server.", "unsupported URL").
- When the server does answer, `error` is "Unknown error", on a 202 as well as a 404. Judge a request by `success`, never by `error`.
- `http.timeout` is in seconds and is honored. With `http.followRedirects = false`, a 302 comes back as a failure with `statusCode` 302.
- `require("vendor/crypto-js.js")` defines the `CryptoJS` global: `exports`, `module` and `define` are all undefined in a Drafts script. `CryptoJS.HmacSHA256(message, key)` reads text as UTF-8 and matches `node:crypto`.

## Prompts and previews

- A picker prompt's `fieldValues[name]` is an array of selected row indexes, one per column (`{ score: [4, 8] }`), not the values. Map them back through the column arrays, as `Game` does.
- A date picker field cannot be left empty. Edit Season uses a "Has a last day" switch so a season can have no last day.
- A date picker in `date` mode does not return midnight. It returns the picked day at the time of day of its initial date, or of the moment the prompt was built when it has none. Left untouched, it returns the initial date, or that moment. So the date `Game` gets from Another Day carries the time the action was run. Verified 2026-12-07 on the Mac with an Eval Draft probe. Code that looks up a picked day must use the whole day, not a window around that time: `Game` finds the day's game with `GameCalendar.firstGameOn()`, which searches from midnight to midnight.
- A button added with `addButton(title)` and no value reports its title in `buttonPressed`. Verified 2026-12-07 on the Mac with an Eval Draft probe.
- Prompts show Markdown as typed, so strip markers such as `**` before showing text in one (What's for Lunch does this).
- In an HTML preview, `Drafts.send("link", value)` reaches the script in `context.previewValues` only after the preview closes.
- The message banner is gone before anyone can read it, and a prompt with an OK button would block the run, so errors never use one. `DraftsUI` logs errors and warnings to the action log, or to the log draft when one is set. Every error shown through `DraftsUI` (`displayErrorMessage`, `displayAppMessage("error")`, or the static `DraftsUI.displayError()` that libraries use) is copied to the clipboard with its details and goes into an error draft (`ErrorDraft` in `shared/libraries/ErrorDraft.ts`). The draft's first line is `# Error: <action>`, naming the action that was running (the `action` global). Each error adds the whole message, the time, a wiki-link back to the draft the action ran on (`[[<its title>]]`, built with `DraftsRuntime.wikiLink()`, or `[[u:<uuid>]]` when it has no title; left out when that draft was never saved) and the details from the clipboard report. That Drafts links a draft by these two forms is the owner's statement, 2026-12-07, not checked by a probe. The tag, the wording and the time format are in `Library/Data/error-draft.yaml`. The draft is saved as soon as the error fires, but it is not loaded during the run: the first error queues the Open Error Draft action on it, which opens it after the run ends, so nothing the run does afterwards sees a different draft in the editor. Open Error Draft runs on the error draft and loads the global `draft` itself, not a `Draft.find()` copy, so the write-back when its step ends writes back the same draft and it stays open. The queue goes through `DraftsRuntime.queueEvenIfStopped()`, because the error usually cancels the run and a cancel stops every other queue made through `DraftsRuntime`; Drafts still runs an action queued before or after a cancel. A missing Open Error Draft action queues nothing and raises no second error, so the draft is only saved. A run makes at most one error draft and queues its opener once: a later error in the same run is added below a rule and saved. An action the run queues after the error runs after the opener and can leave another draft open: Record Attendance with Attendance Taken missing queues Load Practice Plan, which opens the practice plan last. If the draft cannot be made, the banner, the clipboard, the log and the cancel still happen, and the reason goes to the action log. The whole path was checked in Drafts: two errors raised in one Eval Draft run made one draft tagged `error` holding both, and Open Error Draft left it in the editor once the run had ended. Verified 2026-12-07 on the Mac by raising two errors with an Eval Draft probe, when the link back was still a Markdown link to the draft's `permalink`.
- Show errors through `DraftsUI`, not `app.displayErrorMessage()` (`drafts/display-error`).
- A `/` in a wiki-link title is a section marker; build links with `DraftsRuntime.wikiLink()`, which escapes it (`drafts/wiki-link`).
- `alert()` blocks until someone taps OK and hangs MCP-driven runs (`drafts/no-alert`).
- `DraftsUI.settings(fnName)` returns the same object on every call, and so does a class's `this.settings` for the whole run; change a copy from `settingsCopy()` or build a new object (`drafts/settings-copy`).
- `Prompt.addPicker()` keeps a reference to its columns array: a row pushed after the picker is added still shows. One `Prompt` can be shown twice, and a message or button changed between showings takes effect. Verified 2026-12-06 on the Mac with an Eval Draft probe, which also showed the shared settings carrying over: the Content Pipeline's status picker, shown twice in one run, read "Please select a status for: Probe A for: Probe B".
- `settingsCopy()` copies through JSON, which turns a `Date` into an ISO string. Drafts still draws a date picker from the string, but an untouched date field then comes back in `fieldValues` as that string, not a `Date`. Copy first, then set dates on the copy. Verified 2026-12-06 on the Mac with an Eval Draft probe.

## Workspaces

- `applyWorkspace()` keeps about 1 MB of native memory per call; switch with `DraftsRuntime.loadWorkspace()` (`drafts/load-workspace`).
- `app.currentWorkspace` is deprecated and logs a warning on every read (`drafts/no-app-current-workspace`).
- `applyWorkspace(undefined)` resets the window to the built-in "Default" workspace. No saved workspace is named "default". It shows as "Default", so `loadWorkspace("default")` always resets; `loadWorkspace("default", "Default")` skips while it is showing (DraftsDocument does this).
- Native methods such as `applyWorkspace` cannot be monkeypatched from JS, so a wrapper never sees the calls.
- `Draft.prototype.activate()` in `vendor/nr.js` defaults to the workspace "default", so it always resets the window to the built-in workspace.
- Morning Pages calls `loadWorkspace("default")` on purpose, so it always applies, even when Default is showing. The reset may also change the drafts list. Starting morning pages applies "default" twice (directly and through `activate()`), and both reset the window.

## iCloud files

- A half-synced iCloud copy of a JSON file reads as empty or null. Code that reads runtime JSON (team files, `formLinks.json`) throws on a file that exists but is not usable, so it is never overwritten or replaced by a fallback. `DataFile.loadValidated()` and `DataFile.saveValidated()` in `modules/cp/filesystems/CloudFS.ts` do this, called from `TeamFileStore.load()`, `FormLinkStore.load()` and `TestGameStore.load()`. A missing file is different. A missing `formLinks.json` or test game file starts empty and is created, with its folder, on first save. A missing team file is treated as a new, empty one that only Start New Season saves (`TeamFileStore.create()`).

## Dates and calendars

- `new Date("2026-09-07")` parses as UTC midnight, the day before in US time zones (`drafts/no-date-only-string`).
- `Date.parse()` is Date.js's parser and returns null for the timestamp `toISOString()` writes; read a timestamp with `new Date(text)` (`drafts/no-date-parse`).
- A multi-day all-day calendar event's `endDate` comes back either as the last day at 23:59:59 or as the next day at midnight. Code must handle both. Weekly Schedule shows an event on every day it covers, and an event ending exactly at midnight stops the day before.

## Names that must match something outside the repo

Scripts find these by name. Renaming one in Drafts, Shortcuts or Things breaks the caller without an error unless the caller checks.

| Name | Kind | Used by |
|---|---|---|
| `Things Parser` | Drafts action | BVR `Team` (game-day and end-of-season projects), Items to Pack |
| `Send To-do’s to things` (curly apostrophe) | Drafts action | Morning Pages |
| `New from selection`, `DayOne` | Drafts actions | Morning Pages |
| `Morning Pages Webhook` | Drafts action | Morning Pages queues it last; without it the pages are saved as usual and one warning shows |
| `Morning Pages Webhook`, with the fields `url` and `secret` | Drafts credential | `MorningPagesWebhook`; under another name Drafts asks for the address and secret again |
| `Shortcut: Attendance Taken` | Drafts action | Record Attendance, after the attendance is sent |
| `Load Practice Plan` | Drafts action | Record Attendance queues it after `Shortcut: Attendance Taken`, on a scratch draft tagged with the team's tag, so the todos pop-up comes last |
| `Clear Clipboard` | Drafts action | Link Tools |
| `Markdown Link` | Drafts action | Get URL (CP), Link Tools |
| `Insert Website Title` | Drafts action | Link Tools |
| `Link Actions`, `Template Actions`, `File As Actions`, `NextCloud Actions`, `Bear Actions`, `Send To Actions` | Drafts action groups | Link Tools, Insert Template, File As, Send to NextCloud, Send to Bear, Send To (`ActionMenu.createFromGroup()`) |
| `workspace` in BVR settings, `defaultWorkspace` in CP settings, `workspaceName` in a CP template's settings | Drafts workspaces | `BVR`, `ContentPipeline`, `Template` (through `DraftsRuntime.loadWorkspace()`) |
| `Complete Game Day Tasks` | Apple Shortcut | Submit Game Report, as its last step, until a run returns `true` |
| `Get Things Projects` | Apple Shortcut | Insert Things Project (`things.projectsShortcut` in `nr-settings.yaml`) |
| `nextAction` in a CP template's settings | Drafts action | `Template` queues it after creating the draft |
| `Open Error Draft` | Drafts action | `ErrorDraft` queues it on the run's error draft; without it the error draft is saved but not opened |

Menu actions such as the BVR Action Menu and Insert MD Characters read `actionList`, the action names in menu order. It is not in the repo: it is defined in the action's Script step in Drafts, before the `require` line. `ActionMenu` leaves out a name with no matching action and warns, so one renamed action does not break the menu. List tools works the same way with older code: its Script step lists `Markdown List`, `Markdown Numbered`, `Markdown Task` and `Sort List`, then calls `actionMenu()` in `vendor/nr.js`, which nothing in the repo calls.

## Action logs

Verified 2026-12-06 on the Mac with Eval Draft probes over every draft (131 kept, 140 in the trash, 2,233 log entries).

- `draft.actionLogs` holds one entry for each action run on that draft, with the action, the outcome (`completed`, `failed`, `cancelled`), the day and the device. An entry whose action has been deleted has `action` undefined.
- Logs sync between devices. Runs made on the iPhone and iPad appear on the Mac.
- A log goes when its draft is emptied from the trash, so counts from the logs are a floor. A run in the log shows an action is used; none does not show it is unused.
- Reading entries is slow enough to plan for. With each entry's `log` text read, ten busy drafts (620 entries) took 21 seconds. Without it, all 2,233 entries took 14 seconds. `Draft.query()` over every draft took half a second.
- `Action.recent()` returned nine actions.
- While a long Eval Draft run is going, the Drafts MCP server can answer "Draft not found" for a draft that exists, and a second Eval Draft waits behind the first. Wait for the first to finish before reading or running anything else.

## Shortcuts

Verified 2026-12-06 on the Mac with an Eval Draft probe that ran the owner's "Complete Game Day Tasks" shortcut twice.

- `Shortcut.create(name)` and `Shortcut.create(name, "")` behave the same. A new shortcut has `waitForResponse` set to `true` and `status` `"created"`.
- `run()` blocks the script until the shortcut returns. When it does, `run()` returns `true`, `status` is `"success"`, and `response.result` (also `result`) holds the shortcut's output as text, even when the shortcut was not written to return anything: it hands back the output of its last step.
- If the shortcut has not returned after 120 seconds, `run()` returns `false`, `status` is `"timeout"` and `response` is an empty object. A shortcut that stops to ask a question nobody answers ends this way.
- "Complete Game Day Tasks" asks two yes/no questions (mark the report score task complete, then mark the project complete) every time, including on a day with no game. So Submit Game Report waits on those answers, and an unanswered one holds the script for two minutes, then leaves the game's shortcut step unfinished for the next run.

## Testing inside Drafts with the Eval Draft action

How to write, run and clean up a probe is in the `test-in-drafts` skill (`.claude/skills/test-in-drafts/SKILL.md`). The facts it relies on stay here:

- `drafts_run_action` only returns "Ran action", never output. Eval Draft appends `//-//` and the value of the script's last expression to the draft, overwriting any `draft.content = ...` the script set.
- Unit tests no longer run under Eval Draft. Their fixtures in `Library/Tests/fixtures/` are TypeScript, and sync copies `Library/Tests` without building it, so a test's `require("../Tests/fixtures/<name>.js")` finds nothing in Drafts.
- Each iCloud `FileManager` call is slow: one `listContents` plus two `isDirectory` calls took about 20 seconds on 2026-10-21.

## Build environment

Commits are SSH-signed through `op-ssh-sign`, and `bun run sync` runs `op inject` for `.yaml.tpl` secrets. Both fail with "1Password: Could not connect to socket. Is the agent running?" when the 1Password **desktop app** is not running (the Safari extension alone does not count). Check `pgrep -x 1Password`. If it is absent, `open -a 1Password`, wait a few seconds, and retry. If it is running and Claude Code's sandbox is on, the sandbox is blocking the socket.

A failed `op inject` leaves the BVR and CP JSON untouched, because `sync` stops at the inject step, before the YAML conversion and the push. The clean step still runs, so any `.yaml` rendered before the failure is deleted. Re-run `bun run sync` once 1Password is up.
