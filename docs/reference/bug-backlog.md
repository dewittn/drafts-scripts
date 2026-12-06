# Bug Backlog

Known bugs to fix later. Each was found while reading the code, not reported from use, so none has been reproduced in Drafts yet. Fix one as an ordinary change through the `drafts-change-workflow` skill, test it in Drafts, and delete its entry in the same commit.

Found by the comment drift audit and the docs validation on 2026-12-01 (see [comment-drift-audit.md](comment-drift-audit.md)).

## Could lose work or data

| Where | What goes wrong |
|---|---|

## Wrong result

| Where | What goes wrong |
|---|---|

## Minor

| Where | What |
|---|---|
| `vendor/nr.js` | Skipped by both lint and typecheck because it sits in `vendor/`, though it is the owner's own code. Three of the 2026-12-06 bugs lived there unseen. Taking it out of the ignore lists would surface about 4 `no-comments` lint lines. |

