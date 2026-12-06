# Docs review

Keeping the docs true to the code is routine maintenance, the same as running the tests. Every change still updates the docs it touches. This review catches what slipped through. It runs whenever commits settle, alongside the checkpoint, because that is a natural pause between sprints. It is not tied to main: it covers everything on `dev` since the last review.

## Find the range

The last review is the newest commit whose subject starts with `📝 Docs updated through`:

```bash
git log --format='%h %s' --grep='^📝 Docs updated through' -1
```

Its subject names the last commit it covered. Review from that commit to `HEAD`. If there is no such commit yet, start from `1d800f0` (the comment sweep, when the docs were last brought in line by hand). If the range holds only docs commits, there is nothing to review.

## Run the reviewer

Spawn one agent with this brief, filling in the range:

> Docs review for /Users/dewittn/Programing/dewittn/Other/drafts-scripts, range `<from>..<to>` on `dev`. Read `git log --stat <from>..<to>` and the diff of every non-docs file in it. Then check each doc that covers what changed: `docs/**`, the commands and architecture sections of `CLAUDE.md`, and `.claude/skills/drafts-change-workflow/` (SKILL.md and references). Fix anything the code now contradicts, add commands, settings, actions and runtime behaviour the range introduced, and remove what no longer exists. Check the lint rules too, as they stand in the ESLint config at `<to>`. Every rule needs a full entry in `docs/reference/lint-rules.md`, and the fact it enforces gets exactly one line in `docs/reference/drafts-runtime.md` naming the rule. A runtime-doc entry that is now enforced by a rule but still written out in full should shrink to that line. A rule removed from the config loses both entries. Verify every statement against the code as it is at `<to>`. Code has no comments in this repo, so the docs are the only written explanation: write what a reader needs that names and structure can't carry, and nothing that only restates the code. Refer to code by file and function name, never line numbers. Plain declarative sentences, short paragraphs, no em dashes. Never read rendered `.json` under `Library/Data/` or a `.yaml` with a `.yaml.tpl` sibling. Edit docs only, never code, and do not commit. Report each file changed with one line on why, and anything you could not verify from the code.

## Reports and plans

The reviewer checks docs against code, so it cannot tell that a report or a plan has outlived its use. Check those yourself in the same pass, because a stale one reads as fact to the next session. `docs/README.md` has the rule for each of the four places.

- **`docs/reports/`:** each report says at its top what makes it obsolete. If that has happened, remove the report and its data. Git history is the archive.
- **`docs/plans/`:** remove an item once the code or the owner has done it. When a phase or section of a plan finishes, record what it took with the `plan-estimator` skill before starting the next, and again before a finished plan is removed: transcripts are deleted after 30 days, so a phase measured late cannot be measured. When a plan has nothing left, harvest it, then remove it: move the decisions and their reasons into the reference doc or skill they govern, in the owner's words where the plan quotes him, since his reasons are what a later agent most needs. Drop the research and history. `bug-backlog.md` is the one file that stays.
- **`docs/reference/`:** if a session left a report or a plan here, move it.

Update the index in `docs/README.md` for anything added, moved or removed.

## Commit

Read the agent's diff, then commit it on `dev`:

```
📝 Docs updated through <short hash of <to>>
```

Commit it even when the agent changed nothing, as an empty commit (`git commit --allow-empty`), so the next review starts from the right place. Docs-only commits settle at once, but the commit sits after newer code, so it reaches main with the next promotion.

Report it in one line with the checkpoint, for example: "Docs updated through 1d800f0: bvr-settings.md, CLAUDE.md."
