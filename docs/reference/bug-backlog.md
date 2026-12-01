# Bug Backlog

Known bugs to fix later. Each was found while reading the code, not reported from use, so none has been reproduced in Drafts yet. Fix one as an ordinary change through the `drafts-change-workflow` skill, test it in Drafts, and delete its entry in the same commit.

Found by the comment drift audit and the docs validation on 2026-12-01 (see [comment-drift-audit.md](comment-drift-audit.md)).

## Could lose work or data

| Where | What goes wrong |
|---|---|
| `BearSender` and the callback path in `shared/libraries/bear.js` | Send to Bear and Return trashes the draft when the Bear callback fails or is cancelled without an `error` parameter. `Bear` ignores whether `cb.open()` succeeded, so `BearSender` only keeps the draft when the plain URL fails to open (Send and Stay) or Bear's reply carries `error`. |
| `Team.updateRoster()` | Edits the roster draft found with plain `Draft.find`, then loads it in the editor. When the roster is the open draft, Drafts writes the global `draft` back at the end of the step and the edit reverts. Use `DraftsRuntime.findDraft()` (see [drafts-runtime.md](drafts-runtime.md)). |
| `Draft.prototype.archive` in `vendor/nr.js` | Sets `this.isAchived`, a misspelling, so the helper never archives the draft. |
| `PipelineManager.convertDraft()` | "Get or create" calls `addDocument()` when no record exists, then assigns the stale `undefined` record to `activeDoc.record`. The new record is never used, and the setter shows "Record does not have an id!". |

## Fails with an error

| Where | What goes wrong |
|---|---|
| `TeamConfig.coachTags()` and `Staff.coachName()` | The `hc_coach_name` tag stops the template instead of rendering blank. `Staff.coachName()` throws for unknown initials, or for a head coach with neither `coachName` nor `name`, so the `\|\| ""` fallback never runs. |
| `PipelineManager.addDefaultNotes()` | Reads `settings.addSheetToPipeline`, a section `cp/settings.yaml.tpl` does not have, so it throws before doing anything. `ContentPipeline.addDefaultNotesToSheet()` calls it. |
| `errorMessage` getter in `shared/libraries/ulysses-v2.js` | Returns `this.errorMessage`, so it calls itself and overflows the stack. Callers read only `errorCode` today. |

## Wrong result

| Where | What goes wrong |
|---|---|
| `NocoTable` in `shared/libraries/nocodb.js` | Query parameters (filter, limit, fields, sort) are cleared only after a successful request. After a failed one they carry over into the next query on the same table. |
| `setCursorLocation()` in `vendor/nr.js` | `String.search("<\|>")` treats its argument as a regex, so it finds the first `<` or `>` anywhere, not the `<\|>` marker. The `replace()` after it is literal. |
| `actionMenu()` in `vendor/nr.js` | The condition `draftAction == undefined ? draftAction : chooseAction(actions)` looks inverted: it returns the undefined action and prompts only when one was given. |
| `Team.insertPlayerName()` and `Team.updateRoster()` | Push menu items into the shared object from `DraftsUI.settings()` instead of a copy from `settingsCopy()`. Harmless today because neither prompt retries, but a second prompt in the same run would show the items twice. |
| `itj-generate-show-links.js` (cabin23) | `.trim()` runs after spaces have become hyphens, so leading and trailing hyphens survive in the slug. |

## Minor

| Where | What |
|---|---|
| `record-attendance.js`, `record-attendance-dry-run.js` | `const oneSecond = 10000` is ten seconds. Rename it or change the value. |
| `ThingsProjects` and `things-insert-project.js` | `openCallback` already calls `context.fail()` on failure, then the action calls it a second time. |
| `ui.yaml` `formURLPrompt` | The title says "Score Report Form", but the same prompt also asks for the US attendance form's link. |
| `teams.yaml` `recordDraft` (ms-ultimate) | Nothing reads this key. |
| `MockUI` in `Library/Tests/fixtures/mocks.js` | Its `display*Message` methods take a config object, while `DraftsUI` takes `(message, stackTrace)` strings, so tests can pass against calls the real class would get wrong. |
| `scripts/build.ts` yaml2json | A YAML file that fails to convert is logged and skipped, and the push still runs. Decide whether it should fail the build instead. |
