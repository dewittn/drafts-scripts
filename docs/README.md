# Documentation

The code is the authority. These docs hold what the code can't show. Each file sits in one of four places, by what it is for and how long it lives.

How changes are made (sizing, testing, commits, checkpoints) is not here. It is in the `drafts-change-workflow` skill under `.claude/skills/`.

## `docs/`: how the repo works

For a person or an agent arriving new. Lives as long as the code it describes.

- [ServiceContainer pattern](service-container-pattern.md) - How services are shared within one action run and swapped for fakes in tests

## `reference/`: what to look up while working

Runtime behaviour, data formats and tooling rules. A file stays as long as it is true, and the docs review in `drafts-change-workflow` keeps it true.

- [Drafts runtime](reference/drafts-runtime.md) - Drafts behaviour the code can't show. Read it before editing
- [Ulysses runtime](reference/ulysses-runtime.md) - How Ulysses answers its callback URLs
- [External services](reference/integrations.md) - Bear, Ulysses, Things, NocoDB, Kutt, Fastmail, Gmail, language models and Google Forms, with workarounds
- [Build and tooling](reference/build-tooling.md) - Every `bun run` command and the rules behind sync, watch, the type check, the test runner and the Drafts simulator
- [Testing](reference/testing.md) - Kinds of test, the shared fakes, and the rules a new test follows
- [Lint rules](reference/lint-rules.md) - Each project lint rule, with the bug behind it
- [Type check findings](reference/typecheck-findings.md) - The ledger for `scripts/typecheck-baseline.json`: what every baselined error means
- [BVR settings](reference/bvr-settings.md) - What each key in the BVR settings files means
- [BVR team file](reference/bvr-team-file.md) - The per-team runtime file, form links and the migration commands
- [Ghost slugs](reference/ghost-slugs.md) - The spec the slug converter is tested against

## `reports/`: the result of looking at something once

An audit, a survey or a measurement, with its raw data beside it under the same name. The date is in the file name, and the top of each says what makes it obsolete. Remove a report once it is.

- [Actions audit, 2026-12-06](reports/actions-audit-2026-12-06.md) - Which Drafts actions the owner does not really run
- [TypeScript migration estimates, 2026-12-06](reports/typescript-migration-estimates-2026-12-06.md) - What the migration plan estimated against the sessions, days and commits it took

## `plans/`: work in progress

What is being built, what is decided and what is left. A plan is removed when its work is done, after what a later session needs has moved into reference or the skill. The bug backlog is the one standing file.

- [Bug backlog](plans/bug-backlog.md) - Known bugs and test gaps, found by reading the code
- [TypeScript migration leftovers](plans/typescript-migration-leftovers.md) - The owner's checks in Drafts, the hold on main for Submit Game Report, one code follow-up
- [BVR season cleanup](plans/bvr-season-cleanup.md) - Old files and settings to retire after the season rebuild

## Adding a document

Decide which of the four it is before writing it. If it is none of them, it probably should not be a file. Nothing goes in `reference/` by default, and there is no archive folder: git history is the archive.
