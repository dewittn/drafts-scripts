# TypeScript Migration Leftovers

Plan, written 2026-12-06. The TypeScript migration is finished: every script under `src/Scripts/` outside `vendor/` is `.ts`, the actions and tests stay `.js` by decision, and the test audit is done. Its plan was harvested into the reference docs and the `drafts-change-workflow` skill, then removed. This file holds what was still open. Bugs and missing tests from it are in [bug-backlog.md](bug-backlog.md), and the roster draft's `teams.yaml` fallback is item 5 of [bvr-season-cleanup.md](bvr-season-cleanup.md).

Remove this file when the last item is done.

## To try in Drafts (owner)

Each is simulator-tested. What is left is how the prompts look and how the real services answer.

- The "destination is missing" prompt in Convert Draft, Update Status and Add to Pipeline, on a draft in NocoDB that has lost its destination tag.
- One real conversion of a draft to a Ulysses sheet. Afterwards the recent list shows one entry for it, not two.
- Add Sheet to Pipeline on a new Ulysses sheet.
- The reworded prompts: "Choose destination:", "Choose Status:" and "This document is not in the Content Pipeline. Add it now?".
- Edit Season and Start New Season on an existing season.
- One Send to Bear.

## By hand (owner)

- In Drafts, remove the Content Pipeline group's Unit and Integration test actions (nine), if they are still there. Their files are gone or now run under `bun run test`.
- In the iCloud Drafts folder, delete `Library/Data/tests/`. Nothing builds `cp-test-data.json` there any more, and sync keeps copying it back. Nothing references `hash-probe.json` beside it either.

## Code

- **`cp/ui.yaml` repeats the menus in `cp/settings.yaml.tpl`.** It exists so tests and the simulator can load the Content Pipeline settings without secrets, which makes it a second place for the menus to drift. Both are checked against their types, but nothing checks that they agree. Decide whether to build one from the other or add a check that they match.
