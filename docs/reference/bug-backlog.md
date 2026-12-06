# Bug Backlog

Known bugs to fix later. Each was found while reading the code, not reported from use, so none has been reproduced in Drafts yet. Fix one as an ordinary change through the `drafts-change-workflow` skill, test it in Drafts, and delete its entry in the same commit.

Found by the comment drift audit and the docs validation on 2026-12-01 (see [comment-drift-audit.md](comment-drift-audit.md)).

## Could lose work or data

| Where | What goes wrong |
|---|---|
| `BearSender` and the callback path in `shared/libraries/bear.ts` | Send to Bear and Return trashes the draft when the Bear callback fails or is cancelled without an `error` parameter. `Bear` ignores whether `cb.open()` succeeded, so `BearSender` only keeps the draft when the plain URL fails to open (Send and Stay) or Bear's reply carries `error`. |
| `Team.updateRoster()` | Edits the roster draft found with plain `Draft.find`, then loads it in the editor. When the roster is the open draft, Drafts writes the global `draft` back at the end of the step and the edit reverts. Use `DraftsRuntime.findDraft()` (see [drafts-runtime.md](drafts-runtime.md)). |
| `Draft.prototype.archive` in `vendor/nr.js` | Sets `this.isAchived`, a misspelling, so the helper never archives the draft. |
| `Game.submitReport()` and `Game.#sendComposed()` | The result of `send()` is ignored. When the Messages or Mail window is cancelled, the form and the shortcut still go and the game is marked submitted, so the report can be recorded as sent when nobody received it. Shown by the cancelled-send run of the `bvr/submit-game-report` flow (2026-12-05). |
| `Game.submitGoogleForm()` | The answer to "Google Form Submitted" is ignored. No does what Yes does, and the game is marked submitted either way. Same flow. |
| `PipelineManager.convertDraft()` | "Get or create" calls `addDocument()` when no record exists, then assigns the stale `undefined` record to `activeDoc.record`. The new record is never used, and the setter shows "Record does not have an id!". |

## Fails with an error

| Where | What goes wrong |
|---|---|
| `TeamConfig.coachTags()` and `Staff.coachName()` | The `hc_coach_name` tag stops the template instead of rendering blank. `Staff.coachName()` throws for unknown initials, or for a head coach with neither `coachName` nor `name`, so the `\|\| ""` fallback never runs. |

## Wrong result

| Where | What goes wrong |
|---|---|
| `NocoTable` in `shared/libraries/nocodb.ts` | Query parameters (filter, limit, fields, sort) are cleared only after a successful request. After a failed one they carry over into the next query on the same table. |
| `setCursorLocation()` in `vendor/nr.js` | `String.search("<\|>")` treats its argument as a regex, so it finds the first `<` or `>` anywhere, not the `<\|>` marker. The `replace()` after it is literal. |
| `actionMenu()` in `vendor/nr.js` | The condition `draftAction == undefined ? draftAction : chooseAction(actions)` looks inverted: it returns the undefined action and prompts only when one was given. |
| `Team.insertPlayerName()` and `Team.updateRoster()` | Push menu items into the shared object from `DraftsUI.settings()` instead of a copy from `settingsCopy()`. Harmless today because neither prompt retries, but a second prompt in the same run would show the items twice. |
| `TextUtilities.convertTitleToSlug()` (Content Pipeline) | Keeps characters that do not belong in a URL. Curly apostrophes and quotes stay ("What’s Next" gives `what’s-next`), and iOS smart punctuation types those. Spaces at either end become hyphens, "Title - Subtitle" gives `title---subtitle`, and `!`, `&`, `/`, `.`, em dashes, tabs and newlines are kept. Accented letters are kept too, which may be intended. The character class contains an accidental range `)-,` that also strips `*` and `+`. Found in test audit round 2 (2026-12-05); the tests cover only the cases that are right. |
| `TextUtilities.scrubTitle()` | Treats the destination's scrub text as a regex, so "NR.com: " also strips "NRxcom: " and a scrub text with parentheses never matches. It strips the text anywhere in the title, not only at the start. No scrub text in `destinations.yaml` has regex characters today. |
| `TextUtilities.titleCase()` | An accented first letter is skipped: "édition spéciale" gives "éDition Spéciale". |
| `RecentRecords.save()` after Convert Draft | Removes duplicates by `docID`, and a converted document's `docID` is now the sheet's. The record's old entry, which points at the trashed draft, stays in the recent list beside the new one. Run in the simulator on 2026-12-05 with a seeded entry; the `cp/convert-draft` recording does not seed one, so it does not pin this. |
| `PipelineManager.convertDraft()` on a draft with a record but no destination tag | Shows " drafts are not converted, so nothing was changed." with the destination blank, because `DraftsDoc` reads its destination from the draft's tags, not the record. A document in the pipeline without a destination should be an error naming it. Seen with `bun run drafts` on 2026-12-05. |
| `UlyssesDoc` status and destination setters | When the sheet has no status or destination yet, `#updateKeywords` sends `remove-keywords` with empty keywords and waits a second before attaching. The `cp/add-sheet-to-pipeline` recording shows it twice. Ulysses accepts the empty removal and removes nothing (verified 2026-12-06, `ulysses-runtime.md`), so the cost is the wasted call and second. |
| `StatusManager.updateStatus()` when Ulysses cannot find the sheet | The user gets Ulysses's "Error 31 - Sheet not found", then a second, misleading "Error! Title of recent record is missing." (`cp/update-status-ulysses-not-found`). |
| `StatusManager.updateStatus()` on a sheet | Choosing a status equal to the destination's `statusWhenToConvert` returns `convertDoc`, which would try to convert a sheet into a new sheet. Read, not run: the picker only offers later statuses. |
| `Game.submitReport()` | `Shortcut.create("Complete Game Day Tasks")` passes no input text (a baselined type error). What Drafts hands the shortcut is not known. |
| `Template` (`shared/libraries/Template.ts`) with a missing template file | Makes a draft whose content and title are "undefined". Seen in the simulator on 2026-12-05, not checked in Drafts. |
| `Team.createWelcomeLetter()` | Does nothing, with no message, when the level has no welcome letter. |
| `Team.archiveNotes()` with Send and Stay | Leaves Bear in front while the loop prompts for the next note. Read, not run. |
| `items-to-pack.js` | "Modify first" saves the packing list but neither opens it nor says so. "Create" queues Things Parser on a draft it never saved (not verified in Drafts). Its date formatting repeats `BVR.formatDateYMD()`, the `templateFile` constant is unused, and the logic sits in the action, not a module. |
| `ulysses-v2.ts` | `attachImage` sends `filename` as undefined when none is given. Leaving out an optional format, position, newline or type shows an "Incorret or missing value!" warning (no caller does today). `getQuickLookUrl` runs `JSON.parse` on a plain URL (nothing calls it). All read, not run. `setSheetTitle` sends the sheet as `id`, where the archived Ulysses documentation says `sheet` (nothing calls it; not verified). |
| `Destinations.select()` | Changes the settings object it reads, so a second call on the same instance would add a second picker and repeat the title in the message (read, not run). `lookupDocConvertionData()` does not lowercase the destination key, though `lookupDestinationName()` does. |
| `itj-generate-show-links.js` (cabin23) | `.trim()` runs after spaces have become hyphens, so leading and trailing hyphens survive in the slug. |

## Minor

| Where | What |
|---|---|
| `ui.yaml` (BVR) | Typos the user sees: "Submit Attendenace?", "Attenhance", "Addendace". The attendance flow answers the first by its title, so fix the test's answers with it. |
| Content Pipeline prompts | Add Sheet to Pipeline says "The current Draft is not in the Pipeline" about a sheet, and the status prompt reads "Please select a status for for:". |
| `record-attendance.js`, `record-attendance-dry-run.js` | `const oneSecond = 10000` is ten seconds. Rename it or change the value. |
| `ThingsProjects` and `things-insert-project.js` | `openCallback` already calls `context.fail()` on failure, then the action calls it a second time. |
| `ui.yaml` `formURLPrompt` | The title says "Score Report Form", but the same prompt also asks for the US attendance form's link. |
| `scripts/build.ts` yaml2json | A YAML file that fails to convert is logged and skipped, and the push still runs. Decide whether it should fail the build instead. |
