# TypeScript Migration: Estimates Against What Happened, 2026-12-06

**Report.** A one-time look back. Nothing makes it stale. Remove it once the owner has read it and taken what he wants from it.

This compares the estimates in `docs/reference/typescript-migration.md` with what the migration took. The plan was read from git history only (`dd7d561` for the first version, `b94b948` for the last). Nothing else in the repo was changed to write this page.

## Short answer

**The plan was updated 90 times.** 91 commits touch the file: the one that created it on 2026-03-06 and 90 after it. 84 of the 91 fall between 2026-12-01 and 2026-12-06, and 39 on 2026-12-05 alone. The file grew from 425 lines to 1,601.

**The migration took 9 or 10 sessions.** 8 sessions with a transcript did migration work: 7 that were mainly migration work (2026-12-02 to 2026-12-06) and 1 mixed session on 2026-12-01 that removed Gulp. Phases 1 and 2 ran on 2026-10-16 in 1 or 2 more sessions, which left no transcript. The plan was estimated at 9 to 14 sessions, revised to 12 to 18.

**Verdict.** The hours per session held: the median migration session had 1.37 hours of main-thread activity, inside the plan's 1 to 2 hours per session. What the plan got wrong was how much one session could do. With a team of agents, one session did all of Phase 6 (estimated at 2 to 3 sessions), and one did Phases 4 and 5 (3 to 5). The measured active time for Phases 3 to 7 was 11.17 hours, below the revised 16 to 26. The calendar missed by the most: the plan expected "a few weeks" of paired sessions, and the work took one day in October and five days in a row in December. About half the commits were for work the first version of the plan did not contain.

## Phase by phase

"First" is the estimate in the 2026-03-06 version. "Last" is the 2026-12-06 version. Phase numbers follow the last version: the original Phases 3 to 6 became 4 to 7 when Guardrails was added on 2026-12-03 (`0830f92`). Active hours use the 5-minute rule described under "How it was measured". Commits include merge commits, given in brackets. A session can appear under more than one phase, so the session column does not add up.

| Phase | Estimate, first | Estimate, last | Sessions | Calendar days | Commits | Active hours | Why it differed |
|---|---|---|---|---|---|---|---|
| 1. Foundation | 1 session, ~1 hr | Same | 1 shared with Phase 2, no transcript | 2: 10-16, plus a findings fix on 12-02 | 3 | Not measurable. Plan's own figure: ~2 hrs | Plain `tsc` could not model Drafts' `require()` |
| 2. Bun build | 2-3 sessions, ~4-6 hrs | Same | Same session as Phase 1; Gulp removed inside a mixed session on 12-01 | 3: 10-16, 12-01, 12-02 | 7 | Not measurable. Plan's own figure: ~1.5 hrs | Faster than its "wildcard" label; Gulp waited 46 days, then two sync fixes |
| 3. Guardrails | Not in plan | 3-4 sessions, ~5-8 hrs (added 12-03) | 3 | 1: 12-03 (planned 12-02) | 28 (1) | 3.05 | Close on sessions, under on hours |
| 3a. Linting | Not in plan | ~1-2 hrs | 1 | 1: 12-03 | 4 | 0.40 | Rules were already written up in `drafts-runtime.md` |
| 3b. Simulator | Not in plan | ~2-3 sessions | 3, all on 12-03 | 1: 12-03 | 24 (1) | 2.65 | Scope grew on the day: cancel-aware queue, interactive mode |
| 4. `src/` restructure | 1-2 sessions, ~1.5-3 hrs | Same | Part of 1 | 1: 12-04 | 3 (1) | 0.40 to its last commit, 0.47 to the merge. Plan's own figure: ~1 hr | Files moved as `.js`, so the gate was a byte comparison |
| 5. Core types | 2-3 sessions, ~4-6 hrs | Same | Rest of the same 1 | 1: 12-04 | 10 (1) | 1.34. Plan's own figure: ~4 hrs | Typing was quick; fix rounds from owner questions took the rest |
| LSP plugin step | No time estimate (risk table only) | Same | Checks in 3 sessions | Spread over 12-02 to 12-06 | 2 | Not measurable, interleaved with other work | Waited on Phase 6 types and the owner's install |
| 6. Remaining types | 2-3 sessions, ~4-6 hrs | Same | 1 | 1: 12-05 | 31 (4) | 3.68. Plan's own figure: "~3.5 hrs so far" at 10:38, never updated | 4 PRs in one day; 12 bug-fix commits against 5 typing commits |
| 7. Test infra | 1-2 sessions, ~1.5-3 hrs | Same; scope replaced on 12-05 by the test audit | 3 | 2: 12-05, 12-06 | 20 | 2.63 on 12-05. The 12-06 part is not separable | A 7-round test audit replaced the planned items |
| **Total, planned phases** | 9-14 sessions, ~16-25 hrs | 12-18 sessions, ~21-33 hrs | 9 or 10 | 7 days with commits, 10-16 to 12-06 | 104 (7) | 11.17 for Phases 3-7, plus the plan's own 3.5 for Phases 1-2 | |

Work outside the planned phases, in the same period:

| Work | Commits | Sessions | Active hours |
|---|---|---|---|
| Planning and reframing (10-16, 12-02 evening, 12-03 evening) | 4 | 3, one without a transcript | 0.34 on 12-03 evening; the 12-02 evening window (0.80) also holds the Phase 1 and 2 fixes |
| Owner questions answered and follow-on fixes (12-06) | 26 | 2 | 1.58 in the migration session up to 10:43; the bug-backlog session that followed is not counted |
| Drafts actions audit (12-05 and 12-06) | 6 | 2 | Ran in parallel with Phase 7; adds no measurable time |

## What the estimates got right and wrong

**Hours per session were right. Work per session was not.** The plan assumed 1 to 2 hours per session. Main-thread active time per migration session ranged from 0.43 to 2.68 hours, with a median of 1.37. But the sessions ran teams of agents: 51 subagents across the 7 migration sessions, 44 of them from 2026-12-04 on, against 126 messages typed by the owner. The session on 2026-12-05 ran 14 subagents and finished Phase 6 with 4 pull requests. A "session" stopped measuring an amount of work once agents did the building. It now measures how long the owner was at the keyboard.

**Typing was overestimated. What typing exposed was not planned.** The plan treated Phases 5 and 6 as type annotation, "mechanically safe" because types are stripped. The conversions did stay byte-for-byte equivalent. But in Phases 5 and 6 there were 7 typing commits and 14 bug-fix commits. Strict types turned up real-bug candidates, each became an owner question, and each answer became a fix round with a test. That loop, not the typing, set the pace.

**The "wildcard" was the quickest phase.** The plan called Phase 2 the wildcard. By the plan's own record it took about 1.5 hours against 4 to 6. Its tail was long instead: Gulp stayed until 2026-12-01, 46 days later, and two sync fixes followed on 2026-12-02.

**The calendar estimate was the furthest off.** The plan assumed "paired sessions spread over a few weeks, using scripts normally between phases". Phases 1 and 2 took one day, 2026-10-16. Nothing happened on the migration for the next 46 days. Phases 3 to 7 then took five days in a row, 2026-12-02 to 2026-12-06. The owner still used the scripts between rounds, but between rounds on the same day (syncing to Drafts, testing after attendance) instead of between weeks. The plan itself sat for 224 days between being written and the first phase.

**Much of the work was not in the plan at all.** The first version had six phases. Guardrails (lint and simulator, 28 commits) was added on 2026-12-03, and the LSP plugin step on 2026-12-02. Phase 7's planned items were replaced by a test audit with seven rounds; at the end the plan marked the original boxes as overtaken. The owner-question rounds, the actions audit and the deletion of the legacy Airtable code were never estimated. Of the 140 commits counted here, 74 belong to the six phases of the first version, and much of Phase 7's 20 is the unplanned test audit. The other 66 are Guardrails, the LSP step, planning, the actions audit and the follow-on fixes.

**The estimate was revised once, and only by adding.** The per-phase estimates for the original six phases never changed in 91 commits. The only revision was `0830f92` on 2026-12-03, which added Guardrails (3 to 4 sessions, 5 to 8 hours) and raised the totals to 12 to 18 sessions and 21 to 33 hours. The 2026-09-08 and 2026-10-12 revisions changed research notes, not estimates.

**The plan's own time tracking stopped halfway.** "Actual Time Tracking" was filled in for Phases 1, 2, 4 and 5, and for Phase 6 only partway ("~3.5 hrs so far", written at 10:38 on 2026-12-05, before 2 of its 4 pull requests). Guardrails and Phase 7 were never filled in. Where the figures can be checked, they follow wall-clock time more than active time. Phase 6's "~3.5 hrs so far" was written 3.2 hours after the session started; the measured active time to that point is 1.84 hours. Phase 5's "~4 hrs" compares with 1.13 hours measured to the same commit.

## What was added to the plan after it was written

Added the same day, from the `plan-estimator` collector, which compares the plan's headings and checklist items at two points in its git history. The first version (2026-03-06) had 72 headings and items. The last had 134. Over the plan's life 73 entries were added, 11 removed and 6 edited in place.

The 73 are not all new work. The collector matches by text, so an item that was reworded counts as added. Sorted by hand:

| Kind | Entries | What they were |
|---|---|---|
| Work nobody knew about when the plan was written | 31 | Listed below |
| Original items, reworded as the work got specific | 15 | The Phase 4 move, the Phase 5 and 6 conversion lists |
| Research notes | 11 | The Bun 1.4 verification pass of 2026-09-08 and its findings |
| Status and bookkeeping | 9 | The resume guide, the two "Decided on" logs, "Where things stand", sync and merge notes |
| Detail of work already planned | 7 | "Remove Gulp" became a six-step checklist |

So 31 of the 134 entries at the end, 23%, were work unknown at the start. By commits the share is much larger, 66 of 140 (47%), because the new entries were the big ones: one line, "Flow suite", stood for a day of work.

**The 31, by when they appeared:**

| Added | Work | Entries | Where it came from |
|---|---|---|---|
| 2026-09-08 | A separate `tsc` type check step | 1 | Verifying Bun: it strips types without checking them |
| 2026-12-02 | Decide whether a YAML error fails the build | 1 | A sync fix after Phase 2 |
| 2026-12-02 to 12-06 | The language server (LSP) step: install, gate, what to do with the actions, workflow update | 6 | A tool that became available during the project |
| 2026-12-03 | Phase 3a, linting: config, messages, baseline, hook, how rules get added | 9 | The owner asking what would stop an agent repeating a bug |
| 2026-12-03 | Phase 3b, the Drafts simulator: core, runtime rules, flow suite, interactive mode, cancel-aware queue, its use as Phase 4's gate | 8 | The same question, for behaviour a linter cannot see |
| 2026-12-04 | Fifteen owner questions answered, and type checking the settings sources | 2 | Strict types on the core classes turning up real-bug candidates |
| 2026-12-05 | BVR message types, default fixes for the last 28 scripts, the evening's questions for the owner | 3 | The same, in Phase 6 |
| 2026-12-05 | Audit the tests before converting any | 1 | The owner: the flow suite had overtaken many unit tests |

**The pattern.** Three sources account for all of it. A tool or fact that turned up after the plan was written (the type check step, the language server). A question from the owner that opened a new line of work (lint, the simulator, the test audit): 18 of the 31. And the planned work exposing problems that needed his answer (the question rounds): 5 of the 31, but 14 of the 21 commits in Phases 5 and 6. None of the 31 came from the original phases being larger than expected. The typing itself went faster than planned.

**Where the collector's figures differ from the tables above.** It counts every commit and session inside a time window, where this report assigned commits to phases by subject. So its Phase 6 has 34 commits against 31 here, Phase 7 has 23 against 20, and its 2026-12-06 window has 3.06 active hours against 2.08, because it includes the two other sessions running that morning. Active hours for the other nine windows match exactly. The collector's records for this migration are the first rows of the ledger at `~/Programing/dewittn/agentic-docs/planning/estimates-ledger.jsonl`.

## How it was measured, and the limits

**Sources.** The plan, read through `git show` at `dd7d561` (2026-03-06), `32a9b4f` (2026-09-08), `8131382` (2026-10-12), `5fbaab1` (2026-10-16) and `b94b948` (2026-12-06, the last version); `git log -S` found when each estimate and actual line changed. `git log dev` for commits. The Claude Code transcripts in `~/.claude/projects/-Users-dewittn-Programing-dewittn-Other-drafts-scripts/`, read by scripts that printed only counts and timestamps.

**Missing transcripts.** The oldest transcript starts on 2026-11-06, exactly 30 days before today, which is consistent with Claude Code's default 30-day cleanup. There are no transcripts for Phases 1 and 2 (2026-10-16), for the plan's writing (2026-03-06) or for its revisions on 2026-09-08 and 2026-10-12. For Phases 1 and 2, the session count, days and commits come from git and the plan's own "Actual Time Tracking"; their hours are the plan's figures, not measurements. Whether 2026-10-16 was one session or two is not measurable: the plan says "Agent session" for Phase 1 and "Agent session, same day" for Phase 2.

**What counts as a session.** One top-level transcript file, which holds one session ID. A `/clear` starts a new file in this version of Claude Code. Resuming a session continues its file, so a session can span days: the one that began on 2026-12-02 also ran Phase 3a on the morning of 2026-12-03. Subagent transcripts in a session's `subagents/` folder belong to that session and are not counted as sessions. The folder holds 40 files; 4 contain only a `/clear` and no typed message and are left out. A session is counted as migration work when its first message or its commits are about the migration. The 7 are `d021b60c`, `dab8b980`, `326e86a1`, `3a3ce5bb`, `eba0b723`, `6e0a2096` and `fda79811`. The mixed one is `e39a3b40` (2026-12-01: a comment sweep, docs and the Gulp removal). Not counted: `e3b25862` (2026-12-06, the bug backlog the test audit produced) and `91046797` (2026-12-06, the docs restructure that harvests the plan).

**Typed messages.** Entries of type `user` whose `origin.kind` is `human`. Every transcript here carries that field, so no guessing was needed. Slash commands, tool results, agent reports and system reminders are not counted.

**Active time.** All timestamps from a set of transcripts (the main file and its subagents) are merged into one timeline. The gaps between consecutive events are summed, counting only gaps under 5 minutes. Time the owner spent testing in Drafts, at attendance or away is not counted, because nothing is written then. The rule is sensitive to its threshold: Phases 3 to 7 come to 11.17 hours with a 5-minute rule, 13.75 hours with 15 minutes and 17.47 hours with 30 minutes. Only the 30-minute rule reaches the low end of the revised estimate.

**How phases were assigned.** Each commit from 2026-10-16 and 2026-12-01 to 2026-12-06 was assigned by its subject and the plan's checklists. Phase active time is the active time of the migration sessions inside a time window. Each window ends at the phase's last commit and starts where the previous one ended:

| Window (local time) | Assigned to | Active hours |
|---|---|---|
| 12-02 16:30 to 19:15 | Planning, Phase 1 findings fix, Phase 2 sync fixes | 0.80 |
| 12-03 to 09:04 | 3a | 0.40 |
| 12-03 09:04 to 18:16 | 3b | 2.65 |
| 12-03 18:16 to end of day | Reframing the plan | 0.34 |
| 12-04 to 06:50 | End of a 12-03 session | 0.06 |
| 12-04 06:50 to 09:58 | Phase 4, to its merge | 0.47 |
| 12-04 09:58 to end of day | Phase 5 | 1.34 |
| 12-05 to 16:20 | Phase 6 | 3.68 |
| 12-05 16:20 to end of day | Phase 7 (test audit rounds 1 to 7) | 2.63 |
| 12-06 | Owner answers, follow-on fixes, Phase 7 fixtures to `.ts`, LSP check | 2.08 |

The windows add up to 14.45 hours. All 7 migration sessions together come to 14.92 hours; the difference is non-migration work at the start of the 2026-12-02 session.

**Ambiguous cases.** Phase 4's window includes time waiting for the owner to sync and use the build before the merge. Phase 7's work on 2026-12-06 (converting the fixtures to `.ts`, `922c554`) ran inside a session mostly spent on owner answers, so its time is not separable; the subagent that did it was active for 13 minutes. The actions audit ran beside Phase 7 on 2026-12-05 and does not change that window's total. Commits were assigned by subject, and a few could go either way: `2606013` (deleting legacy code) is counted under Phase 4, and `c46d7b7` (fixing the type checker's findings) under Phase 1.

**Sessions per day, December.** Days before 2026-12-01 had no migration sessions.

| Day | Sessions with activity | Of them migration | Active hours, all sessions | Active hours, migration sessions |
|---|---|---|---|---|
| 12-01 | 3 | 1 mixed | 2.46 | Not separable (the Gulp removal sits inside a 1.53-hour session) |
| 12-02 | 1 | 1 | 1.25 | 1.25 (0.80 of it migration) |
| 12-03 | 3 | 3 | 3.40 | 3.40 |
| 12-04 | 2 | 2 | 1.87 | 1.87 |
| 12-05 | 3 | 3 | 6.31 | 6.31 |
| 12-06 | 3 | 1 | 3.15 | 2.08 |

Two sessions ran at the same time on 2026-12-06 from 10:03 to 12:26. Their overlapping time is counted once in the day totals.
