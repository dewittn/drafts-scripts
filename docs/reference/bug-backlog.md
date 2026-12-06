# Bug Backlog

Known bugs to fix later. Each was found while reading the code, not reported from use, so none has been reproduced in Drafts yet. Fix one as an ordinary change through the `drafts-change-workflow` skill, test it in Drafts, and delete its entry in the same commit.

Found by the comment drift audit and the docs validation on 2026-12-01 (see [comment-drift-audit.md](comment-drift-audit.md)).

## Could lose work or data

| Where | What goes wrong |
|---|---|

## Wrong result

| Where | What goes wrong |
|---|---|
| `ItemsToPack.prepare()` (Items to Pack) and `Team.#queueThingsProject()` | Both queue Things Parser on a `Template` draft that was never saved. Neither the Drafts types nor `drafts-runtime.md` say whether a queued action can run on an unsaved draft. Settle it with an Eval Draft probe: `Draft.create()` with some text, no `update()`, `app.queueAction()` a simple action on it, and check that the action ran and saw the text. |
| Content Pipeline settings changed in place | `drafts/settings-copy` now follows `this.settings`, and found 12 places that change the settings object the run shares: `Statuses.select` (3), `DocumentFactory.#promptForDocID` (1), `DocumentManager` Modify Active Doc (2), `MenuOrchestrator` (3), `NavigationManager` (3). Baselined in `eslint-suppressions.json` on 2026-12-06. A second prompt in the same run would show doubled items or text. |

## Minor

| Where | What |
|---|---|
| `vendor/nr.js` | Skipped by both lint and typecheck because it sits in `vendor/`, though it is the owner's own code. Three of the 2026-12-06 bugs lived there unseen. Taking it out of the ignore lists would surface about 4 `no-comments` lint lines. |

