# Bug Backlog

Known bugs to fix later. Each was found while reading the code, not reported from use, so none has been reproduced in Drafts yet. Fix one as an ordinary change through the `drafts-change-workflow` skill, test it in Drafts, and delete its entry in the same commit.

Found by the comment drift audit and the docs validation on 2026-12-01 (see [comment-drift-audit.md](comment-drift-audit.md)).

## Could lose work or data

| Where | What goes wrong |
|---|---|
| `Draft.prototype.archive` in `vendor/nr.js` | Sets `this.isAchived`, a misspelling, so the helper never archives the draft. |
| `PipelineManager.convertDraft()` | "Get or create" calls `addDocument()` when no record exists, then assigns the stale `undefined` record to `activeDoc.record`. The new record is never used, and the setter shows "Record does not have an id!". |

## Wrong result

| Where | What goes wrong |
|---|---|
| `NocoTable` in `shared/libraries/nocodb.ts` | Query parameters (filter, limit, fields, sort) are cleared only after a successful request. After a failed one they carry over into the next query on the same table. |
| `setCursorLocation()` in `vendor/nr.js` | `String.search("<\|>")` treats its argument as a regex, so it finds the first `<` or `>` anywhere, not the `<\|>` marker. The `replace()` after it is literal. |
| `actionMenu()` in `vendor/nr.js` | The condition `draftAction == undefined ? draftAction : chooseAction(actions)` looks inverted: it returns the undefined action and prompts only when one was given. |
| `StatusManager.updateStatus()` on a sheet | Choosing a status equal to the destination's `statusWhenToConvert` returns `convertDoc`, which would try to convert a sheet into a new sheet. Read, not run: the picker only offers later statuses. |
| `ItemsToPack.prepare()` (Items to Pack) | "Create" queues Things Parser on the packing list draft without saving it first. Not verified in Drafts whether a queued action can run on an unsaved draft. |
| `ulysses-v2.ts` | `#openCallback` ignores whether `cb.open()` succeeded, as Bear's did before 2026-12-06. `attachImage` sends `filename` as undefined when none is given. Leaving out an optional format, position, newline or type shows an "Incorret or missing value!" warning (no caller does today). `getQuickLookUrl` runs `JSON.parse` on a plain URL (nothing calls it). All read, not run. `setSheetTitle` sends the sheet as `id`, where the archived Ulysses documentation says `sheet` (nothing calls it; not verified). |
| `Destinations.lookupDocConvertionData()` | Does not lowercase the destination key, though `lookupDestinationName()` does. |
| `itj-generate-show-links.js` (cabin23) | `.trim()` runs after spaces have become hyphens, so leading and trailing hyphens survive in the slug. |

## Minor

| Where | What |
|---|---|
| `ThingsProjects` and `things-insert-project.js` | `openCallback` already calls `context.fail()` on failure, then the action calls it a second time. |
