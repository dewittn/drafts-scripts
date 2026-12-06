# Bug Backlog

Known bugs to fix later. Each was found while reading the code, not reported from use, so none has been reproduced in Drafts yet. Fix one as an ordinary change through the `drafts-change-workflow` skill, test it in Drafts, and delete its entry in the same commit.

Found by the comment drift audit and the docs validation on 2026-12-01 (see [comment-drift-audit.md](../reference/comment-drift-audit.md)).

## Could lose work or data

| Where | What goes wrong |
|---|---|

## Wrong result

| Where | What goes wrong |
|---|---|
| `Draft.prototype.insertTemplate` in `vendor/nr.js` | Passes `readString()`'s result straight to `processTemplate`, so a missing template file inserts `undefined`'s output instead of stopping with a message naming the file, as `Template` now does. Read, not run. Found 2026-12-06 when nr.js came under the typecheck. |
| `Draft.prototype.activate` in `vendor/nr.js` | Hands `ActionGroup.find(actionGroup)` to `app.loadActionBarGroup` without checking it, so an action group name that does not exist fails without a message. Read, not run. Found 2026-12-06. |

## Minor

| Where | What |
|---|---|

