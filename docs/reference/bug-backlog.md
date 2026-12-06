# Bug Backlog

Known bugs to fix later. Each was found while reading the code, not reported from use, so none has been reproduced in Drafts yet. Fix one as an ordinary change through the `drafts-change-workflow` skill, test it in Drafts, and delete its entry in the same commit.

Found by the comment drift audit and the docs validation on 2026-12-01 (see [comment-drift-audit.md](comment-drift-audit.md)).

## Could lose work or data

| Where | What goes wrong |
|---|---|
| `Draft.prototype.archive` in `vendor/nr.js` | Sets `this.isAchived`, a misspelling, so the helper never archives the draft. |

## Wrong result

| Where | What goes wrong |
|---|---|
| `setCursorLocation()` in `vendor/nr.js` | `String.search("<\|>")` treats its argument as a regex, so it finds the first `<` or `>` anywhere, not the `<\|>` marker. The `replace()` after it is literal. |
| `actionMenu()` in `vendor/nr.js` | The condition `draftAction == undefined ? draftAction : chooseAction(actions)` looks inverted: it returns the undefined action and prompts only when one was given. |
| `ItemsToPack.prepare()` (Items to Pack) | "Create" queues Things Parser on the packing list draft without saving it first. Not verified in Drafts whether a queued action can run on an unsaved draft. |
| `itj-generate-show-links.js` (cabin23) | `.trim()` runs after spaces have become hyphens, so leading and trailing hyphens survive in the slug. |
| `UlyssesDoc.save()` when Ulysses fails or cancels `new-sheet` | Convert Draft shows Ulysses's error, then a second "Document could not be created!", because `save()` does not set `errorShown` when Ulysses reported the error. Found 2026-12-06. |
| `Destinations.lookupTemplate()` and `lookupGroupID()` | Use the destination key as given, while the other lookups lowercase it. Today's callers pass lowercase keys. Found 2026-12-06. |
| `StatusManager.updateStatus()` menu | Appends to `this.settings.updateStatusOfDoc.menuSettings.menuMessage` in place, the shared-settings bug `drafts/settings-copy` catches elsewhere; the rule misses it because it does not go through `ui.settings()`. Found 2026-12-06. |
| `Ulysses.attachImage()` | Runs the image through `HTML.escape()`, where the Ulysses documentation asks for base64 that is then URL-encoded. Nothing calls it. Found 2026-12-06. |

## Minor

| Where | What |
|---|---|
| `ThingsProjects` and `things-insert-project.js` | `openCallback` already calls `context.fail()` on failure, then the action calls it a second time. |
