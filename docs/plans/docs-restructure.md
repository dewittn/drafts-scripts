# Docs Restructure Plan

Written 2026-12-06. Started the same day. Remove this file when the last step is done.

## Why

`docs/reference/` became a junk drawer. Anything a coding session produced went there: runtime facts, plans, one-off audits, a to-do list, raw data. A new session cannot tell what to trust, what is finished and what is a snapshot of one afternoon. `docs/README.md` still describes a framework (Diátaxis) the folder does not follow.

The owner's words: "you are using the references folder as a junk drawer". He wants the docs structured by what a file is for and how long it lives.

## The structure

Decided with the owner on 2026-12-06.

| Place | Holds | Lives |
|---|---|---|
| `docs/` (root) | How the repo works, for a person or an agent arriving new: its shape, its patterns, why it is built this way | As long as the code it describes |
| `docs/reference/` | What a coding agent needs to look up while working: runtime behaviour of Drafts and outside services, data formats, tooling rules, coding patterns, the ledger that explains a tool's baseline | As long as it is true. Kept true by the docs review in `drafts-change-workflow` |
| `docs/reports/` | The result of looking at something once: an audit, a survey, a measurement, with its raw data beside it | Short. Committed, dated, and removed once it is no longer valid |
| `docs/plans/` | Work in progress: what is being built, what is decided, what is left. The bug backlog is the one standing file here | Until the work concludes. Then what a new agent needs is moved into reference or a skill, and the plan is removed |

Rules that go with it:

- **A report carries its date in the file name** (`actions-audit-2026-12-06.md`) and one line at the top saying what makes it obsolete. Raw data sits in the same folder under the same stem.
- **A plan is not deleted until it has been harvested.** Decisions and their reasons move to the reference doc or skill they govern. The owner's reasons are the part a future agent most needs, so they move in his words. Research that was useful once and is not reference is dropped; git keeps it.
- **Nothing new lands in `docs/reference/` by default.** A session that produces a document decides which of the four it is. If it is none of them, it probably should not be a file.
- **A ledger stays in reference.** `typecheck-findings.md` explains every entry in `scripts/typecheck-baseline.json` and changes whenever the baseline does.
- **Git history is the archive.** There is no `docs/archive/`.

## Where each file goes

As of 2026-12-06. Check the folder again before starting, since files are still being added.

| File today | Kind | Action |
|---|---|---|
| `docs/README.md` | Index | Rewrite as a short index of the four places and what is in each. Drop the Diátaxis text |
| `docs/ServiceContainer-Pattern.md` | How the repo works | Stays at the root. Rename to match the other files' lower-case style |
| `docs/reference/drafts-runtime.md` | Reference | Stays |
| `docs/reference/ulysses-runtime.md` | Reference | Stays |
| `docs/reference/integrations.md` | Reference | Stays |
| `docs/reference/testing.md` | Reference | Stays |
| `docs/reference/lint-rules.md` | Reference | Stays |
| `docs/reference/build-tooling.md` | Reference, partly how the repo works | Stays. Consider moving its overview of the pipeline to a root doc and keeping the rules here |
| `docs/reference/bvr-settings.md` | Reference | Stays |
| `docs/reference/bvr-team-file.md` | Reference | Stays |
| `docs/reference/ghost-slugs.md` | Reference | Stays. It is the spec the slug converter is tested against |
| `docs/reference/typecheck-findings.md` | Ledger | Stays. Its opening still reads as a Phase 1 status report; rewrite it to say what the file is |
| `docs/reference/actions-audit.md` | Report | Move to `docs/reports/actions-audit-2026-12-06.md`. Obsolete once the owner has finished removing actions and taken a fresh export |
| `docs/reference/actions-usage-2026-12-06.json` | Raw data | Move beside the report |
| `docs/reference/test-audit.md` | Report, finished | Harvest, then remove. All seven rounds are done |
| `docs/reference/comment-drift-audit.md` | Report, finished | Harvest, then remove. `bug-backlog.md` links to it |
| `docs/reference/bug-backlog.md` | Backlog | Move to `docs/plans/bug-backlog.md` |
| `docs/reference/typescript-migration.md` | Plan, 1,570 lines | Move to `docs/plans/` if work is left, otherwise harvest and remove. See below |
| `docs/explanation/conventions-refactor-plan.md` | Plan, merged 2026-10-24 | Harvest, then remove |
| `docs/explanation/season-architecture-plan.md` | Plan, merged 2026-10-20, some work left | Move what is left to a short plan or the backlog, harvest, remove |
| `docs/plans/docs-restructure.md` | Plan | This file. Remove at the end |

`docs/explanation/` is then empty and goes.

## Harvesting the big plan

`typescript-migration.md` holds five kinds of content. Each goes somewhere different.

1. **Decisions and their reasons** ("Decided on 2026-12-04", "Decided on 2026-12-05", the answered questions). Check each against the reference doc or skill it governs and move what is missing. Examples already moved: "Drafts is the notepad" and "a new draft opens once it is made" are in `drafts-change-workflow`. Candidates not yet moved: status and destination are required once a document is in the pipeline; the actions stay `.js` and why; a settings file is always complete; an action stops quietly after its error message; `false` switches a level default off.
2. **How to judge what is worth doing** ("How to judge what is left": the owner no longer writes code, so judge a change by what helps a coding agent). This is project memory already; decide whether it also belongs at the root of `docs/`.
3. **Facts about the build and the type check** (why plain `tsc` cannot check the `.js` files, why sync always runs the full pipeline, the LSP findings). Move what `build-tooling.md` lacks.
4. **Research and history** (Bun verification passes, bundling strategies, time tracking, the Gulp mapping, the phase checklists). Drop. Git keeps it.
5. **Work not done.** Anything still open goes to `docs/plans/bug-backlog.md` or a new short plan.

Do the same, at smaller scale, for the two plans in `explanation/` and the two finished audits. From `test-audit.md`, the rules a new test follows are already in `testing.md`; check that its section 4 leftovers (the paths still untested) are recorded there or in the backlog.

## Things that point at these paths

Find and fix every one in the same change as the move, or links break silently:

- `CLAUDE.md` (names `docs/reference/build-tooling.md` and `docs/reference/drafts-runtime.md`, and says "the rest of `docs/` is the user's reference")
- `.claude/skills/drafts-change-workflow/SKILL.md` and its `references/checkpoints.md` and `references/docs-review.md`
- `docs/README.md` and links between docs
- Lint rule messages in `eslint.config.ts` or `scripts/`, which name `docs/reference/lint-rules.md` and `drafts-runtime.md`
- Scripts and tests that print or read a docs path (`grep -rn "docs/" scripts src Library/Tests .claude`)
- Project memory (`MEMORY.md` names `docs/reference/typescript-migration.md` and `actions-audit.md`): tell the owner which lines to update, or update them
- The global `~/.claude/CLAUDE.md` is not affected

## Steps

Each step is one commit. The moves are `git mv`, so history follows.

1. [x] Re-list `docs/` and correct the table above for anything added since 2026-12-06.
2. [x] Create `docs/reports/`, move the actions audit and its data, add the date and the "obsolete when" line.
3. [x] Move `bug-backlog.md` to `docs/plans/`. Fix every pointer.
4. [x] Harvest and remove the two finished audits (`test-audit.md`, `comment-drift-audit.md`).
5. [x] Harvest and remove the two plans in `docs/explanation/`; remove the folder.
6. [x] Harvest `typescript-migration.md` by the five kinds above. Remove it, or leave a short plan if work remains.
7. [ ] Rewrite `docs/README.md` as the index.
8. [ ] Put the four-place rule where sessions will meet it: a short section in `CLAUDE.md` ("Which sources to trust" already exists and should say which folders are authoritative), and the docs review in `drafts-change-workflow/references/docs-review.md`, which should also say when a report or plan is due for removal. Editing the skill means consulting `skill-creator`; editing `CLAUDE.md` means running the context audit.
9. [ ] Run `bun run test`, `bun run typecheck`, `bun run lint` (a lint message may name a moved doc), then grep once more for old paths.
10. [ ] Remove this plan.

## Questions for the owner

Ask these with the `review-decisions` skill, after checking each against the folder as it then stands.

1. Should "how to judge what is worth doing" (the agent-first quality rule) be a root doc, or stay in project memory only?
2. `build-tooling.md` is 340 lines and mixes an overview with rules. Split it, or leave it whole in reference?
3. Should finished reports be removed the moment they are harvested, or kept for one checkpoint so main still holds them?

## Not in scope

- The skill's own `references/` folder under `.claude/skills/drafts-change-workflow/`. Those are instructions for agents and stay with the skill.
- Stray files at the repo root (`gform-ids.sh`, `exclude-file.txt`). Worth a look, separately.
