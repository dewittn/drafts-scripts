# Checkpoints

`main` is the stable fallback for `dev`. If something on dev breaks while the user needs a working script, they switch to main, sync, and keep going. A checkpoint moves main forward to the newest dev commit that has settled and tags it.

## The settle rule

A commit has settled when:

1. it is at least 3 days old (committer date), and
2. every later fix (a 🐛 or 🚑 commit) that changed one of the same Drafts files within 3 days of it has settled too.

Drafts files are everything under `src/`, which the build turns into the scripts and actions Drafts runs, and everything under `Library/` except `Library/Tests/`. Later work that isn't a fix never holds a commit back, and neither do tooling files such as `scripts/typecheck-baseline.json`, because they can't repair anything in Drafts. This relies on fixes carrying the right gitmoji.

Main can only move to the end of an unbroken run of settled commits, because it fast-forwards along dev's history. Docs-only commits (`docs/`, `.claude/`, `types/`, top-level `.md`) settle at once. A merged PR counts as one commit, dated when it landed on dev.

`bun run checkpoint` applies the rule and prints what has settled, what is holding the rest back (the chain of commits and the shared file), and when more will settle if nothing else changes. `bun run checkpoint promote` pushes the settled commit to `origin/main`, fast-forwards local `main`, and creates and pushes a CalVer tag (`YYYY.MM.NNN`) whose message lists the included commits. It never checks out a branch, so iCloud is untouched. `promote <sha>` promotes a commit the user picked by hand and warns if it has not settled. `--days N` changes the settle window for either task.

## Why 3 days, and why only fixes hold commits back

Analysis of all 298 non-merge commits (2021-08 to 2026-10). Claude-assisted work starts 2025-09-17.

| Fix landed within | Before Claude | With Claude |
|---|---|---|
| 1 day of the last change to the same file | 22% | 60% |
| 3 days | 25% | 78% |
| 14 days | 48% | 84% |

With Claude, bugs surface fast, while the user is still revising the script. Moving from 3 to 14 days catches only about 6% more. The remaining fixes came 5 to 12 months later, when a seasonal BVR script (attendance, practice plan, Team settings) ran again. No settle window catches those. CalVer tags keep older checkpoints reachable for that case.

Up to October 2026, Claude-era work came in sprints of about 12 days and 37 to 68 commits, separated by 4 to 5 months of quiet. Since 2026-10-06 the gaps have gone: no stretch between commits was longer than 6 days through 2026-12-07. The rule does not depend on the gaps. With age alone, the 2026-10-13 query-letter commits would have reached main on 10-16 without their 10-15 fixes, including the duplicate-text bug. That is why a commit waits for its fixes.

The first version of this rule held a commit back for any later change to a shared file. Main sat at the end of the previous sprint while a sprint was active, but unrelated commits linked through shared files such as the typecheck baseline, and a merged PR could hold back work older than itself. Replaying 59 commits and 9 fixes from 2026-09-25 to 2026-10-31:

| Rule | Median wait | Longest wait | Fixes landing after main had the bug |
|---|---|---|---|
| Any later change to a shared file | 6.7 days | 11.4 days | 2 |
| Only fixes link commits (current) | 3.0 days | 6.0 days | 3 |
| Age alone | 3.0 days | 3.0 days | 3 |

The sample is small, and fixes were matched to bugs by shared file within 14 days. The trade is deliberate: during a sprint main now trails dev by about 3 days instead of staying at the end of the last sprint. Bugs get fixed the evening they are found, so a few days of real use is enough.

## The fallback layers

- **dev** runs in Drafts day to day and can have rough edges.
- **main** is the near fallback, about 3 days behind.
- **Checkpoint tags** are the emergency fallback, for when main itself is broken. `git switch --detach <tag>` and `bun run sync` go back to one (see "Working on main" below).

## When to run it

- **When starting work**, before the first edit. Commits settle while nobody is working, so the start of a session is when they are first eligible. Promote before new edits pile on top.
- **After each commit.**
- **Before merging a feature branch into dev**, so main holds the newest settled dev work right before the riskiest change lands. Don't delay a merge for this: promote what has settled and merge. The merge then settles 3 days later as one commit.

Whenever commits have settled, run `bun run checkpoint promote` without asking and report it in one line. The point of the buffer is that a production workflow (recording attendance at school, a game report on the bus) never breaks because of an edit that had not proved itself yet. The settle rule already makes that call, and every promotion is a fast-forward with a tag, so an older stable state is always one command away.

## When to hold main

A hold stops one thing: a mission-critical workflow (the list is under "What must not break" in SKILL.md; attendance at school and a game report on the bus are two) failing completely when the user is away from the computer and needs it. It is not there to keep small bugs off main. Those are fixed as 🐛 commits when they show up. So hold main in two cases.

The first is a feature still in testing: the user is mid-test on a change to a production workflow and has to leave before finishing, so they fall back to main for the day (see "Working on main" below). Don't promote again until they say the feature works.

The second is a committed round to a mission-critical workflow whose test left a Drafts fact open ("Test in Drafts" in SKILL.md) that could stop the workflow from running. Rounds are committed as soon as their checks pass, so this is the one case where unproven code could reach main. Promote once a probe or his run has settled the fact. A round whose flows pass on verified behavior is not held, however much the workflow matters.

Don't hold main for an action run rarely and not for months (Start New Season, end-of-season tasks): a hold that long would keep every other round off main, and a break that shows up next season is fixed then, with the CalVer tags as the fallback.

<!-- 2026-12-06, user: "I don't think we need to hold main for an action that is run infrequently months from now. If it breaks we fix it then." -->

Also skip promotion while the checkout is on `main`. `promote` runs `git fetch origin main:main` right after pushing `origin/main`, and git refuses that fetch for the checked-out branch. `origin/main` moves, but local `main` and the tag do not. Promote after switching back to `dev`.

## Working on main

Main is where the user goes when dev is broken and they need a working script. They also go there before work when a change to a production workflow, such as recording attendance at school, is still in testing and they need the stable version in their pocket. The whole buffer exists for that moment.

1. Stop `bun run watch` if it is running.
2. If dev has uncommitted work, stash it (`git stash push -u -m "<what it is>"`) so it survives the switch, and say so.
3. `git clean -fdX -- Library/Scripts Library/Actions`, then `git switch main`, then `bun run sync`. The clean deletes only the build output. Main may still track those folders, and the switch would leave built files for scripts main lacks behind as untracked files that sync sends to Drafts.
4. Commit a fix on main the same way as on dev, push it, then merge main into dev right away (`git switch dev && git merge main`). This keeps main an ancestor of dev. Otherwise checkpoints can't fast-forward and the fix gets lost.
5. Run `bun run sync` again after switching back to dev (and `git stash pop` if you stashed), so iCloud matches the checkout. It also rebuilds `Library/Scripts` and `Library/Actions`, which the switch back leaves incomplete.

If main itself turns out to be broken, for example a seasonal script that settled months ago but had not run since, fall back further to an earlier checkpoint tag: the same clean, then `git switch --detach <tag>`, then `bun run sync`. `git tag --list '20*' --sort=-creatordate` lists them, newest first. Tags before 2026.10.003 build with Gulp, which was removed on 2026-12-01, so `bun run sync` fails there. Reinstalling it would bring back a pipeline that leaves rendered secrets on disk and pushes stale local team files over iCloud's, so don't fall back past 2026.10.003.
