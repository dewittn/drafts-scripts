# TypeScript Migration Leftovers

Plan, written 2026-12-06. The TypeScript migration is finished: every script under `src/Scripts/` outside `vendor/` is `.ts`, the actions and tests stay `.js` by decision, and the test audit is done. Its plan was harvested into the reference docs and the `drafts-change-workflow` skill, then removed. This file holds what was still open. Bugs and missing tests from it are in [bug-backlog.md](bug-backlog.md), and the roster draft's `teams.yaml` fallback is item 5 of [bvr-season-cleanup.md](bvr-season-cleanup.md).

Remove this file when the last item is done.

## Submit Game Report: main is held (owner)

Submit Game Report was rebuilt on 2026-12-06 in commit `18a7aec`: the message, the form and the shortcut are three steps, each with its own state on the game ([BVR Team File](../reference/bvr-team-file.md)). It is simulator-tested only. It texts and emails parents and coaches on game day, so it needs the owner's run before it reaches main.

The owner cannot run it before the game on Friday 2026-12-11. He tests it at that game, or on Saturday 2026-12-12 in a coding session. Remind him in any session on or after 2026-12-11.

- Until he says it works, do not promote main past `18a7aec`, even when `bun run checkpoint` says commits have settled. Promoting up to the commit before it is fine. `scripts/checkpoint.ts` has no hold switch, so this note is the hold.
- When he confirms it works, promote main and remove this section.
- If he reports a bug, fix it as a 🐛 commit and keep the hold.

He can run the checklist any time with **Submit Game Report Test** (added 2026-12-06), which runs the same steps on a test game kept outside the team file, with messages going only to the head coach. Each run ends with a summary and its test report in the trash and open; "run the action again" below means again from that trashed report, and a run from any other draft starts a fresh test game. If it passes, main can be promoted without waiting for the game; the game is then the first real run.

His checklist, on a recorded game's report (or the test game):

1. A normal run, after Record Attendance the same day: the text goes to the message's staff, the score form opens prefilled, "Google Form Submitted" is answered Yes, and the Complete Game Day Tasks shortcut runs. The game counts as submitted.
2. Cancel the text, then run the action again: only the text comes back, with no prompt first.
3. Answer No at "Google Form Submitted", then run it again: only the form comes back. No must never mark the form done.
4. Run it on a fully submitted game: the "Game Already Submitted" prompt shows three check boxes (message, form, shortcut), none ticked, and only the ticked steps run. Check how the prompt looks.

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
