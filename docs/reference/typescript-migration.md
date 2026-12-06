# TypeScript Migration Reference

Status: Phases 1 to 4 and the core of Phase 5 are complete and merged into `dev` (2026-12-04).
The in-between BVR classes are typed and merged into `dev` (2026-12-05, PR #18), and a stock
language service now finds every caller in `src/` (see "Add the LSP plugin"). Next are the
plugin install, which the user does per machine, and the rest of Phase 6. The Content Pipeline
documents, `NocoController` and `CloudFS` are typed and merged into `dev` (2026-12-05, PR #19).
The shared libraries, the rest of `modules/bvr/` and the last 28 scripts are typed and merged
into `dev` (2026-12-05, PR #20), so every file under `src/Scripts/` outside `vendor/` is `.ts`.
The BVR message types, the fixes for the last 28 scripts and the decision to keep the actions as
`.js` are merged into `dev` (2026-12-05, PR #21). Phase 6 is done. Of the two small real-bug
candidates left in `typecheck-findings.md`, `UlyssesDoc.save()` was fixed on 2026-12-05 and the
`NocoRecord` default is left on purpose. Phase 7 has started: the test audit is done (`test-audit.md`), its rounds 1 to 6 are done on `dev` and its round 7, the coverage gaps, is next (see
"Next steps", items 4 to 6, for everything left open). Decisions are under "Decided on 2026-12-04" and "Decided on 2026-12-05".
Date: 2026-03-06
Last verified: 2026-09-08 against Bun 1.4.2

## Resuming This Work

Read this section, then the phase you are picking up. Everything else in this document is
background and research.

The phases were renumbered on 2026-12-03 when Guardrails became Phase 3. The old Phases 3 to 6
are now 4 to 7. Commit messages and other docs from before that date use the old numbers.

### Decided on 2026-12-04

The user answered the five questions left open on 2026-12-03.

1. **Legacy code: deleted.** `airtable-v2.js`, `AirTableDB.js`, `vendor/draftstable.js`, the old
   `ulysses.js`, `vendor/audibleScrapper.js` and the four tracked JSON files under `Library/Data`
   (`bases.json`, `destinations.json`, two Audible fixtures) are gone. Git keeps the history. The
   Audible scraper belongs in its own project if it comes back. The official `declare class
   Airtable` is back in `types/drafts.d.ts`, since nothing shadows it now. The `airtableName`
   setting and its lookups became `destinationName`: `tableName` already means the NocoDB table
   in the Content Pipeline.
2. **Phase 4 and the core of Phase 5 are one commitment.** See "How to judge what is left".
3. **`Library/Data` stays as it is.** Git ignores only `Library/Scripts/` and
   `Library/Actions/` once they are build output. No tracked JSON is left under `Library/Data`.
4. **Layout: a separate `src/` tree** (Option B).
5. **When and where:** Phase 4 on a short feature branch, built on 2026-12-04, a day the user
   needs attendance. It is synced to Drafts only when there is time to test before attendance,
   or after it. Phases 5 and 6 then go on `dev`, one module at a time.

**Files move as `.js` and become `.ts` when they are typed** (found 2026-12-04). Renaming the 94
script files to `.ts` with no other change produced 541 new errors in a scratch copy, 403 of
them class properties TypeScript wants declared, and TypeScript ignores JSDoc types in `.ts`
files, so the existing tags would stop counting. Phase 4 therefore moves the files into `src/`
unchanged and makes the build accept both extensions. Each file is renamed in Phase 5 or 6, in
the round that gives it types. Until a file is `.ts`, `scripts/typecheck.ts` still has to
rewrite its `require` calls.

Drafts actions the user removes by hand, all already broken: "Auible Scrapper" (Beta Scripts),
"AirTable Connect", "AirTable Extend ATRecord" and "New Document (Ulysses)" (Content Pipeline).
The last three require files under `cp/tests/` that are not in the repo.

### Decided on 2026-12-05

The user answered the four BVR line questions.

1. **The `records.json` fallback is deleted.** Every team has a team file. A team without one
   gets an empty one that only Start New Season saves; other actions say the team has no team
   file and stop. `bvr:migrate` keeps reading and writing the old files.
2. **A recorded game always has a date.** A stored game without one is reported by name and
   the action stops.
3. **Record Attendance puts today's date back** on a roster `_For:` line that has none.
4. **Cancelling the date prompt stops Record Game Score.** Nothing is recorded.

The user also answered the two Content Pipeline questions the same day:

5. **Status and destination are required once a document is in the pipeline.** A NocoDB record
   without one stops the run with an error naming it. A document being added gets them on add.
   Title stays optional; a missing one is empty text, never "undefined".
6. **Nothing converts back into a draft.** Drafts is where writing starts; it always ends up
   somewhere else. Destinations convert only to a sheet or a note.

### How to judge what is left

Decided with the user on 2026-12-03. The question for every remaining phase is whether it
benefits a coding agent. The user no longer writes code day to day. Agents do the editing,
and the user's job is to keep a wide code base at a high level of quality. Phases 1 to 3 made
the code more stable and cut the errors reaching production, which is why the user wants to
continue.

What types give an agent:

- **Checked contracts.** A call with the wrong arguments, a renamed method, or a value that
  may be missing fails the check when it is written. Today dependencies such as `this.bvr` and
  `this.team` are `any`, so most of this is invisible. On 2026-12-03 a wrapper returned `false`
  where its callers expected `undefined`. Review caught it. The checker could not.
- **A reliable "who calls this".** Find-references and call hierarchy through the LSP, in place
  of text search. The change workflow already asks every agent to list callers before changing
  shared code, and a missed caller put the todos pop-up ahead of the Attendance Taken shortcut.
- **Types in place of reading.** An agent learns what a dependency offers from its type, not
  from opening several files.

The cost that weighed against Phase 4, a build step between an edit and Drafts, falls on
whoever edits the files. That is now an agent, so it counts for little.

Three limits to keep in view:

- **The payoff arrives with Phase 5, not Phase 4.** The rename gives an agent nothing by
  itself. Until the shared dependencies are typed, find-references comes back incomplete, and
  an empty answer reads as "no callers", which is worse than text search. Do not stop between
  Phase 4 and the core of Phase 5 (the service container and BVR's dependencies).
- **Types do not check Drafts behavior.** Queue order, the draft write-back and cancels stay
  with the linter and the simulator. Lint catches known bad patterns, types catch broken
  contracts, and the simulator catches broken flows.
- **Types help only as far as they are strict.** A dependency typed `any` checks nothing. While
  the baseline holds hundreds of errors, diagnostics after each edit are noise, so the baseline
  has to shrink as files convert before the LSP's live feedback is switched on.

### Where things stand (2026-12-05)

- Phases 1 to 4 and the core of Phase 5 are done and on `dev`. The first round of Phase 6, the
  BVR line, is synced, tested by the user in Drafts and merged into `dev` (PR #18). The second
  round, the Content Pipeline documents, `NocoController` and `CloudFS`, is synced,
  tested by the user in Drafts (the Ulysses conversion and cancelling the pickers) and merged
  into `dev` (PR #19). The third round is merged into `dev` (PR #20): the shared
  libraries, the rest of `modules/bvr/` (24 files) and the last 28 scripts (`modules/nr/`, ten
  shared libraries, `AuthorUpdate`, `BeyondTheBook`, `TestRecentRecords`), with fix rounds for
  the first two. The user ran Update Status against NocoDB in Drafts. Nothing is open on a
  branch.
- Source is in `src/Scripts` and `src/Actions`. `Library/Scripts` and `Library/Actions` are
  gitignored build output (`bun run build`, and inside every sync). `Library/Tests` and
  `Library/Data` are still source.
- 87 files are `.ts`: every file under `src/Scripts/` except the four in `vendor/`, which stay
  `.js`. `TestRecentRecords.ts`, which nothing used, was deleted on 2026-12-05. The 83 actions in `src/Actions/` stay `.js` (decided 2026-12-05, see Phase 6).
- `bun run typecheck` checks `.ts` with `strict` on, `.js` loosely, and the 15 settings sources
  against their types (`nr-settings.yaml` joined them on 2026-12-05). The baseline is 26 errors
  on `dev` after test audit round 6 (`typecheck-findings.md` groups them): 2 in tests, 16
  checker limitations, 1 real-bug candidate left on purpose and 7 that depend on Drafts
  behaviour. It was 31 after test audit round 4, 90 after its BVR builder, 108 after its UI fake, 166 after test audit round 3, 200 after round 2, 215 after round 1, 321 after the Ulysses save round, 322 after the shadowed `draft` round (PR #21), 326 after the fix round for the last 28 scripts, 368 after the BVR message types round, 372 after the remaining scripts round, 228 after the BVR module fix round, 290 after the BVR module round, 216 after
  the shared libraries fix round and 233 after their conversion. The 226 recorded on 2026-12-04 split as 169, 50, 0,
  6 and 1; it was written as 53 checker limitations, which did not add up.
- The four broken Drafts actions that loaded deleted files were removed by the user.

### Next steps, in order

1. [x] **Convert the in-between BVR classes first:** `Season`, `PracticePlan`, `Game`,
   `Attendance` (2026-12-05, PR #18). The findings that needed no owner
   answer were fixed the same day, and the rest after the owner's answers (see "Decided on
   2026-12-05").
2. [x] **Re-test the LSP gate** with a stock language server (2026-12-05, passed; see "Add
   the LSP plugin"). Give the user the two install commands, since the plugin is per machine.
3. **The rest of Phase 6**, in the order under "Phase 6", then Phase 7. The Content Pipeline
   documents, `NocoController` and `CloudFS` are typed (2026-12-05, PR #19);
   the findings that needed no owner answer were fixed the same day, and the rest after the
   owner's answers (see "Decided on 2026-12-05"). Everything else under `src/Scripts/` followed
   the same day (PR #20). Open from it, in order:
   - [x] **BVR message types** (owner, 2026-12-05; done the same day, PR #21):
     delete the `system` type and `SystemMessage`, which was a way to test attendance before the
     dry run existed, and name an unknown type in the error; make email work for game reports as
     text does; require a subject on every email. A message preview inside the Attendance Dry Run
     was offered and not taken up. A message's type is now `"text" | "email"`, and an email
     requires `subjectLine`, so the settings check rejects either mistake. At run time the same
     mistakes give one error naming the team and the message, and nothing is sent.
   - [x] **Default fixes and neutral rewrites for the last 28 scripts** (2026-12-05, on
     PR #21), listed in `typecheck-findings.md`. The owner confirmed that
     `save()` in `AuthorUpdate` and `BeyondTheBook` only saves, so their actions now load the
     draft once. The owner set `workspaceName: Query Letters` for `QueryLetter` in
     `nr-settings.yaml` (`601bc2b`), so that setting is now used. It stays optional, because
     `Template`, where it goes, treats it so.
   - [x] **The actions** (`src/Actions/`, 83 files): they stay `.js` (2026-12-05, see Phase 6).
4. **Phase 7, from `test-audit.md` section 5.** Round 1 is done (2026-12-05): 5 test files,
   `TestFS.ts` and 19 sections deleted, about 1,650 lines, test errors 294 to 188. Round 2 is done
   too (2026-12-05): the Content Pipeline tests run under Bun from tracked YAML and fixtures, and
   `TestDoc` and the other test-only production code are deleted (about 830 lines, test errors
   to 176). Round 3 is done as well (2026-12-05): the Ulysses lifecycle test is a Bun unit test,
   `Library/Tests/integration/`, `MockUlysses`, `MockFileSystem`, `testData.js` and
   `cp-test-data.yaml` are gone, and the testing docs were rewritten (test errors to 142). No
   test needs Drafts or rendered data now, and a fresh clone passes `bun run test`. Round 4 is
   half done (2026-12-05): one typed `MockUI` that implements `UIService` replaced the old
   Proxy-based one and the eight `makeUI()` copies (test errors to 84), and `--all` is gone from
   the test runner. The BVR team builder (`bvrTeam()`, a real `Team` and `Season` over a
   fixture team file) and one `RecordingTemplate` followed the same day (test errors to 66).
   Round 4 finished the same day with typed fakes for the editor, the Drafts service globals,
   Things and calendars (test errors to 7). Rounds 5 and 6 followed (2026-12-05): the shared
   tests are trimmed and moved to where their subject lives, `ServiceContainer` is down to the
   four methods production calls, the hollow tests can fail, and the tests that pinned the
   owner's settings are deleted or moved into the settings check (test errors to 2).
   **Round 7, the gaps in section 4 of the audit, is under way and needs no owner input.** The
   Convert Draft flow (`flows/cp/convert-draft-flow-test.js`) and the Delete Practice Plan flow
   (`flows/bvr/practice-plan-delete-flow-test.js`, five branch runs) are done (2026-12-05); each
   fails when the code it covers is broken on purpose. The simulator work followed the same day:
   `Mail`, `Message` and `Shortcut` globals (`scripts/lib/simulator/outside-apps.ts`), and a
   clock that recognises a busy-wait, so `DraftsRuntime.sleep()` (moved there unchanged from
   `UlyssesDoc`) returns at once and shows as `sleep: 1s` in a recording. On them stand the
   Submit Game Report flow (`flows/bvr/submit-game-report-flow-test.js`) and the Ulysses-ID
   flows (`flows/cp/update-status-ulysses-flow-test.js`: Update Status, Sync Status, Add Sheet
   to Pipeline). What the flows found is in `bug-backlog.md`. The rest of section 4
   followed the same day: runs for attendance not marked as taken and for Create Practice Plan
   when the plan exists or the season has no start date, flows for Welcome Letter, Clean Up
   Coaching Document and Items to Pack, a unit test for Archive Notes, and a table of what
   every `ulysses-v2.ts` call sends. **Round 7 is done, and with it the test audit.** Two
   paths stay untested, both for want of a fake: a successful Ulysses authorize (needs a
   `Prompt` fake in the unit tests) and Record Attendance on a roster from an earlier day in
   the simulator (it has no `draft.tasks`; `team-actions-test.js` covers it as a unit). Archive
   Notes cannot be a flow until the simulator fills Drafts' own template tags in
   `bear-note.md`. What is left of Phase 7 is "Convert test files to TypeScript" (see Phase 7)
   and the owner's questions below.
   Use a fresh builder per flow. The live LSP diagnostics the
   plan held back until the baseline shrank can be reconsidered now: 26 errors are left. The
   `ManagerContext` builder waits on the owner: the type names concrete classes with
   `#private` fields, so a fake needs either a types-only change to `cp.d.ts` or one cast.
   Round 2 also found slug and title behaviour that looks wrong; it is in `bug-backlog.md`. The owner still removes the Drafts test actions for the three deleted integration
   files and Statuses Test by hand (or all nine after round 3). Use a fresh builder
   for each round: on 2026-12-05 a builder ran out of context in its fifth round and left a
   half-edited tree.
5. **Small things left open on 2026-12-05:**
   - Not yet run by the user in Drafts after 2026-12-05's changes: Record Attendance then
     Submit Game Report on a normal day (message types), Edit Season and Start New Season on an
     existing season, and one Send to Bear. All are simulator-tested.
   - `bun run community` rewrites `community/bold-list-items/bold-list-items.js` (formatting
     only, since the bundle is built from transpiled TypeScript). Commit the rebuilt bundle or
     leave it, the user's call.
   - `DraftsUI.yesNoPrompt` writes its buttons into the settings object it is given. Harmless
     today; tidy it with a test in a Phase 7 round.
   - "Add from Ulysses Sheet ID" in the pipeline menu calls `addDocToPipeline()` with no
     arguments. It predates the migration and is not fixed.
6. **The Drafts actions audit is written (2026-12-05): `actions-audit.md`.** It covers the
   static half: 341 actions in 27 groups, 81 running repo code, 105 with inline script, 33 with a
   broken `require`, and seven repo action files no action uses. The export holds no usage
   data, so "which are used" still needs the action-log probe the audit describes (its
   section 7). Nothing in Drafts was changed. On 2026-12-06 the action-log probe was run and the audit became
   a list of candidates for the owner to review himself (see question 4 below). The
   original proposal, for the record: an audit of the Drafts actions in the
   most recent action backup file. The aim is to know which actions are in use and which are
   rarely used. One key: actions whose script step requires a file from this repo, against
   actions with the script inline, which mostly came from the internet and may be little used.
   The backup is a folder of 27 `.draftsActionGroup` files, one per action group, exported on
   2026-12-03: `~/Downloads/2026-12-03-16-41-30/`. It sits in Downloads, so copy it somewhere
   durable before relying on it, and ask for a fresh export if actions have changed since. To
   settle first with the user: what counts as "in use" (Drafts keeps an action log; check what
   it records and for how long before promising usage counts).

### Questions waiting on the owner (written 2026-12-05, evening)

None of these blocks test audit round 7. Each has a default; the owner can say "defaults" to take
them all.

**To the session that resumes this work:** do not stop to ask these first. Carry on with work
that needs no input, and when you finish or run out of it, go through what is open with the
`review-decisions` skill: say how many decisions are waiting and take them one at a time. Do
not end a report with the list. Add new questions here as they come up, and replace each with
its answer once the owner has given one, until it is built.
Also check `git status -sb` at the start: commits from 2026-12-05 may still be waiting to be
pushed.

1. **The `ManagerContext` test builder: built 2026-12-06** with the types-only change, taken
   without asking since nothing about behaviour changes. The tests hold no type errors now. As first written:
   (the 2 test errors left). The type names concrete
   classes with `#private` fields, so no fake can match it. Default: a types-only change in
   `cp.d.ts` that declares `ManagerContext` over what the managers read, so tests pass a
   checked fake. The other way is one cast in a fixture.
2. **Slugs: answered and built 2026-12-06.** The slug is meant to mirror how Ghost makes
   one from a title. The owner wrote the converter by hand without reading Ghost's code, so the
   differences are bugs, not taste. Ghost's steps and a table of 55 titles run through its real
   package are in `ghost-slugs.md`: make `convertTitleToSlug` match and use the table as its
   tests. Only new slugs change. Ghost turns Unicode into ASCII with the `unidecode`
   package; the owner chose a short table of our own (accented Latin letters, curly quotes and
   apostrophes, dashes, the ellipsis, common symbols) over vendoring it. Titles are in English
   and Spanish, and the same coverage as Ghost is not needed.
3. **`scrubTitle` and `titleCase`: answered and built 2026-12-06.** Capitalize accented
   first letters. Match a destination's prefix as plain text, at the start of the title only.
   The slug is always built from the title without the prefix, because Ghost collections give
   each series its own path (`beyond-the-book/<post title>/`, `author-update/<month>-<year>/`)
   and the prefix must not repeat in the slug. What changes is the title shown in Drafts: Author
   Update keeps its prefix there, since a bare "<month> <year>" is hard to recognise, while
   Beyond The Book goes on hiding it. So one setting can no longer drive both: the prefix stays
   per destination for the slug, and whether the shown title keeps it becomes its own optional
   setting. Assumed, not asked: the Title saved in NocoDB follows the shown title, as it does
   today.
4. **The actions audit: answered 2026-12-06.** The owner does not want anything in Drafts
   removed, moved or changed for him. The audit's job is to show which actions and groups he
   does not really run, from the action-log counts (probe run 2026-12-06, raw data in
   `actions-usage-2026-12-06.json`), so he can review those himself and decide what to delete.
   `actions-audit.md` is being reshaped into that list of candidates. Nothing here waits on him.
7. **A blank override in `teams.yaml`: answered 2026-12-06.** The change stays: a blank keeps
   the level's default. The owner used blanks for convenience, so a team with no welcome letter
   or practice plan would not break, and now that settings are type checked a blank should not
   override. In YAML a blank and `null` are the same value, so neither can mean "off". If a
   team needs a level default switched off, it writes `false`. The owner asked for this to be
   built now (built 2026-12-06): `false` is allowed in the settings types wherever a team may
   switch a level default off, and the settings check rejects it anywhere else. An empty string
   was considered and turned down, because it has the same type as a real value, so the check
   could not tell "off" from a value someone forgot to fill in.
9. **Convert Draft findings: answered and built 2026-12-06.** Recent records must never
   hold two entries for one record, so converting replaces the draft's entry with the sheet's;
   the owner believes the duplicate is a bug introduced along the way, so look for where it came
   in. When a draft has a NocoDB record but no destination tag, NocoDB is assumed right, and the
   owner is asked: a prompt saying the destination is missing, with a picker pre-set to the
   record's destination. Confirming carries on with the conversion. Cancelling stops it and
   changes neither the draft nor NocoDB. The reason: a tag is easier to lose from a draft than a
   NocoDB entry is to change.
10. **Submit Game Report: answered and built 2026-12-06.** Submitting is three steps, each
   with its own state: the message, the form and the shortcut. The game remembers which have
   finished and counts as submitted only when all three have. A cancelled message, or No to
   "Google Form Submitted", leaves that step unfinished and does not stop the other steps (the
   owner may cancel the text at night and send it in the morning; the form's Yes/No is a
   backstop, and No must never mark it done). Running the action again on an unfinished game
   does only the steps that are left, with no prompt. On a fully submitted game, the
   "resubmit?" question becomes one prompt with three check boxes (message, form, shortcut),
   none ticked by default, and only the ticked ones run.
11. **The Ulysses status findings: answered and built 2026-12-06.** Fix all three: skip
   the empty `remove-keywords` and its one-second wait when a sheet has no status or destination
   yet; when Ulysses cannot find a sheet, show only Ulysses's error; reword the two prompts
   ("The current Draft is not in the Pipeline" about a sheet, and "for for:").
12. **The `Complete Game Day Tasks` shortcut: answered and built 2026-12-06.** The
   shortcut reads no input, so pass it an empty text, which clears the baselined type error. A
   probe showed how Drafts runs a shortcut (`drafts-runtime.md`, "Shortcuts"): mark the
   simulator's `Shortcut` verified, and give it the `"timeout"` status. In the three-step
   Submit Game Report (question 10), the shortcut step counts as done only when `run()` returns
   `true`; a timeout leaves it unfinished. The owner may make the shortcut itself look for game
   day tasks before asking its two questions, so it does not block on a day with none; that is
   in Shortcuts, not this repo.
13. **Small findings from the last test round: answered and built 2026-12-06.** Fix the
   typos in the attendance prompts (and the flow's answers with them); make a missing template
   file an error naming the file; say so when Welcome Letter finds the level has none; move
   Items to Pack's logic into a module with no change in behaviour. Items to Pack's "Modify
   first" opens the new packing list in the editor. That last one is now a project rule in
   `drafts-change-workflow` section 3: an action that makes a new draft opens it.

Answered and closed: question 6. The owner installed the `typescript-lsp` plugin on 2026-12-06
with live diagnostics on, and the `BVR.pinDraft` references check passed (see "Add the LSP
plugin"). If the diagnostics prove noisy, `/plugin disable typescript-lsp` turns them off.

Answered and closed: question 5. The four files in `.claude/prompts/` were deleted on
2026-12-06. An earlier agent wrote them in October 2025 as task briefs; Claude Code never
loaded that folder.

Answered and closed: question 8, whether Ulysses answers `new-sheet` with the sheet. It does
(probe on 2026-12-06, recorded in `ulysses-runtime.md`), so the code and the Convert Draft
flow's reply are right. The numbers above are kept so they match the session reports.

**Left after 2026-12-06's builds** (nothing else in this plan is open):

- **Answered 2026-12-06, not built yet.** Update Status of Current Draft, and Update Selected
  Content from Welcome, on a draft with a record but no destination tag: it shows "Destination
  not found!", saves a recent entry with a blank destination, sends NocoDB no destination and
  still says "Success". The owner: "a draft with no destination should get a prompt", so the
  same prompt Convert Draft uses (NocoDB's destination picked, he confirms; cancel changes
  nothing).
- **Main is held for Submit Game Report** (commit `18a7aec`). The owner cannot run it before the
  game on Friday 2026-12-11; he tests it then or on Saturday 2026-12-12. Do not promote main past
  it until he says it works.
- **For the owner in Drafts** (simulator-tested, appearance not checked): the "Game Already
  Submitted" prompt with three check boxes; the "destination is missing" prompt in Convert
  Draft; one real conversion to Ulysses, then the recent list shows one entry; Add Sheet to
  Pipeline on a new sheet; the two reworded prompts.
- **Fixtures to TypeScript.** Decided 2026-12-06 from a scratch-copy trial: the nine files in
  `Library/Tests/fixtures/` become `.ts`, the 81 test files stay `.js` (renamed, they share one
  global scope: 396 redeclaration errors and no references from production into tests). The
  language server cannot see test callers that go through a fixture today; it can after.
- **Drafts names corrected by the owner on 2026-12-06:** Attendance Dry Run, the separator
  Attendance Actions, Generate Query Letter, titleCase, Website Questionnaire and the group Other
  Services. No code or setting named any of them; `actions-audit.md` now uses the new names.
- **Spelling sweep** under the new rule in `drafts-change-workflow`: `scrubedTitle`,
  `piplineLinks`, `darftsCallbackData`, "Chose destination:", "Incorret or missing value!" and
  whatever else turns up, with a table of the Drafts names only the owner can rename.
- **Smaller:** `BearDoc.#updateTags` leaves the old status tag (the draft documents no longer
  do); the simulator lacks Date.js (`Date.prototype.format`), so Author Update cannot run in a
  flow; live LSP diagnostics are noisy for `.js` files ("Cannot find module" on every
  `require`), which the fixture conversion will not fix for tests and actions; `BaseManager`'s
  unused `fs` and `text` getters widen `ManagerContext` for nothing.
- The Phase 7 boxes "Keep `TestAssertions` as Drafts-side smoke test runner", "Integrate Drafts
  MCP server" and "Add interfaces for mock classes" are overtaken: no test needs Drafts, the
  Eval Draft probe covers runtime checks, and the typed fakes exist.

By hand, when convenient:

- In Drafts, remove the Content Pipeline group's Unit and Integration test actions (nine). Their
  files are gone or now run under `bun run test`.
- In the iCloud Drafts folder, delete `Library/Data/tests/`. `cp-test-data.json` there is no
  longer built from anything, and sync keeps copying it back. `hash-probe.json` beside it is
  untracked and nothing references it.

For information: two lines of `drafts-change-workflow` changed (`cad101a`). It now points at
`testing.md` for the test rules and says no test should report "needs Drafts".

How a conversion round goes (settled with the user on 2026-12-04):

- Work on a feature branch and do not sync it until the user has answered that round's
  questions. BVR runs daily, so sync after the day's attendance.
- Type first, changing no behaviour (`bun run equivalence`). What strict types expose is
  baselined and listed in `typecheck-findings.md`, then fixed in separate rounds, each with a
  test or flow.
- Bring the user questions in batches per module, in plain language, each with a default, about
  how the scripts should behave. Ask only what the code cannot answer: allowed values,
  optional or required, data from outside services, and code that disagrees with intent.
- Defaults the user has already chosen, to apply without asking again: an action stops quietly
  after its error message; code and settings that nothing reads are deleted; a settings file
  is always complete, so a missing key is a setup mistake; Bear stays, since the user plans to
  build on it; record IDs may be numbers or text.
- For Drafts behaviour, read `types/drafts.d.ts` first. The scripting reference at
  https://scripting.getdrafts.com documents the same API with examples; the user offered to
  point to pages there when a question is about how Drafts behaves. The six "Ambiguous, verify
  in Drafts" entries in `typecheck-findings.md` are the open cases: try an Eval Draft probe
  through the Drafts MCP server before asking the user to run something.

**Context that is easy to miss:**
- NocoDB is the data source. The Airtable code was deleted on 2026-12-04.
- Plain `tsc` cannot check the `.js` files (it treats `require()` callers as modules);
  `scripts/typecheck.ts` works around this. The workaround becomes unnecessary once files
  are `.ts`.
- `bun run sync` must always run the full pipeline. Never make it rsync-only.
- To verify behavior inside Drafts without touching real drafts, see the Eval Draft probe
  pattern in the project memory, or run the test actions in the Drafts "Tests" group.

## Codebase Inventory

| Category | Count | Notes |
|----------|-------|-------|
| Source files (non-vendor) | ~55 | `Library/Scripts/` |
| Action scripts (entry points) | ~41 | `Library/Actions/` |
| Test files | 12 | `Library/Tests/` |
| Vendor files | 6 | `Library/Scripts/vendor/` |
| Class definitions | ~70 | Modern JS: private `#fields`, `static`, inheritance |
| JSDoc annotations | ~144 | Across 12 files (mostly tests/mocks + ServiceContainer) |

## Runtime Constraints

Drafts uses a **custom JavaScriptCore runtime**, not Node.js.

- `require()` is Drafts-specific — loads files relative to `Library/Scripts/`, puts classes into global scope
- Classes become globals after require; `typeof X == "undefined"` guards prevent double-loading
- `module.exports` only in 5 files, guarded with `typeof module !== 'undefined'` for Node.js compat
- Drafts provides native bridge globals: `draft`, `app`, `editor`, `context`, `device`, `action`
- **Output must be plain `.js` files** synced to iCloud — Drafts loads them directly

## Existing Type Definitions

Official Drafts type definitions exist:
- **Source**: https://github.com/agiletortoise/drafts-script-reference/blob/main/src/drafts.d.ts
- **Size**: 6,463 lines
- **Coverage**: 74 classes, global objects, `require()` function
- **Includes**: `Action`, `App`, `Draft`, `Editor`, `Credential`, `FileManager`, `HTTP`, `Prompt`, `Airtable`, and ~65 more

### Conflict: Airtable class

The official `drafts.d.ts` declares `class Airtable` which conflicts with the custom
`airtable-v2.js` wrapper in this project. Resolved by removing the official declaration
with a scripted patch. See Resolved Questions.

## Module System

Current pattern (every source file):
```javascript
if (typeof SomeClass == "undefined") require("path/to/SomeClass.js");

class MyClass {
  // ...
}
```

All paths are relative to `Library/Scripts/` regardless of file location. This is a Drafts convention, not Node.js resolution.

### Implications for TypeScript
- TS source would use proper `import`/`export` statements
- Build step must compile back to the global-scope pattern Drafts expects
- Or: use `outFile` concatenation per-module (less ideal)
- The bun bundler approach (see below) could handle this more elegantly

## Build Pipeline

### Current: Gulp
```
gulpfile.js (ES module syntax)
  1. copyJSONData    — rsync JSON from iCloud to local
  2. injectSecrets   — 1Password CLI processes .tpl -> .yaml
  3. convertYamlToJson — .yaml -> .json for runtime
  4. rsyncLibrary    — sync Library/ to iCloud Drafts directory
  5. watchFiles      — dev mode file watcher
```

Dependencies: `gulp@5`, `gulp-exec`, `gulp-ext-replace`, `gulp-rsync`, `gulp-util`, `js-yaml`, `fancy-log`

### Proposed: Bun

Bun is a strong candidate to replace Gulp because:
- **Native TypeScript support** — no separate `tsc` step needed
- **Built-in bundler** — can replace gulp-rsync file operations
- **Built-in test runner** — can replace the custom TestAssertions framework
- **Fast** — significantly faster than Node.js + Gulp for build tasks
- **Already partially present** — `@types/bun` is in devDependencies, `typescript@^5` is a peerDependency

Key build tasks to replicate in Bun:
- File sync to iCloud directory (replace `gulp-rsync`)
- 1Password secret injection (`op inject` — shell exec, framework-agnostic)
- YAML-to-JSON conversion (`js-yaml` works in Bun)
- File watching for dev mode (Bun has `Bun.file` watcher or use `chokidar`)
- **New**: TypeScript compilation / bundling

#### Gulp -> Bun Task Mapping

| Gulp task | Bun equivalent |
|-----------|---------------|
| `rsyncLibrary` (gulp-rsync) | `Bun.spawn(["rsync", ...])` or `Bun.file()` copy |
| `injectSecrets` (gulp-exec + op) | `Bun.spawn(["op", "inject", ...])` |
| `convertYamlToJson` (js-yaml) | `js-yaml` works natively in Bun |
| `watchFiles` (gulp.watch) | `fs.watch()` or `chokidar` (see watch mode note) |
| `copyJSONData` (rsync) | `Bun.spawn(["rsync", ...])` |
| **New: TS transpile** | `bun build --no-bundle --outdir` |

#### Watch Mode Note

`Bun.build({ watch: true })` silently ignores the `watch` key (oven-sh/bun#5866, still open
as of 1.4.2).

The CLI flag behaves differently depending on mode, which matters here:

| Invocation | Rebuilds on save? |
|------------|-------------------|
| `bun build --watch` (full bundle mode) | Yes |
| `bun build --no-bundle --watch` (transpile only, what this project needs) | **No** |
| `bun --watch run build.ts` (script-level watch) | Yes, restarts the script |

The second row is the relevant one. Transpile-only mode keeps the process alive but never
rebuilds, so `bun build --watch` cannot drive this project's dev loop.

That leaves `bun --watch run build.ts`, which restarts the whole script on every save. Naive
use re-runs `op inject` across all `.tpl` files, measured at 8 to 53 seconds in this project.
A full restart per save is unusable at that cost.

The watcher must be a long-running process that routes by file type, the same shape the
Gulp watcher uses as of 2026-09-08:

| Changed file | Action |
|--------------|--------|
| `.tpl` | inject secrets, convert YAML to JSON, push to iCloud |
| `.yaml` | convert YAML to JSON, push to iCloud |
| deletion | full rsync push (rsync `--delete` propagates the removal) |
| anything else | copy that one file |

Two supporting requirements, both learned from fixing the Gulp watcher:

- Rebuilds must be serialized. A burst of saves must not interleave `op inject` with the
  YAML to JSON conversion.
- Generated files must be excluded from the watch globs, otherwise a rebuild's own writes
  retrigger the watcher.

Two designs satisfy this. Design A was chosen on 2026-10-16 and is implemented in
`scripts/build.ts`:

**Design A: long-lived watcher.** One process watches the tree and routes by file type per
the table above. This is what the Gulp watcher does today, so the logic ports directly.
`fs.watch(dir, { recursive: true })` works under Bun on macOS (verified 2026-09-08).
`chokidar` is already present in `node_modules` as a transitive Gulp dependency and would
become a direct dependency if its glob-ignore and debounce handling are wanted.

**Design B: `bun --watch run build.ts` with incremental skipping.** Each save restarts the
script, so the script must skip expensive steps itself. Comparing the mtime of each `.tpl`
against its generated `.yaml` skips `op inject` when no template changed. The remaining
steps are cheap: the YAML to JSON conversion measured 6ms and the rsync push 40ms, so a
typical save would cost roughly 100ms.

Design B needs no watcher library and no rebuild queue, since each run is a fresh process.
Design A gives finer control and avoids repeated process startup. Design B is only viable
with the mtime skip. Without it, every save pays the full `op inject` cost.

An mtime skip for `op inject` is worth adding regardless of which design wins.

### Bundling Strategy (Research Complete)

Drafts loads individual `.js` files, so the bundler must emit **one output file per entry point**, not a single bundle.

#### Strategy A: Transpile-only (recommended starting point)

```bash
bun build ./src/**/*.ts --no-bundle --outdir ./Library/Scripts
```

- `--no-bundle` flag transpiles each `.ts` to a corresponding `.js` without combining files
- Strips type annotations, preserves everything else
- Output is nearly identical to current JS files
- Keeps existing `require()` + global-scope pattern unchanged
- **Available today, zero runtime risk**

For programmatic control, `Bun.Transpiler` API can also handle per-file transpilation:
```typescript
const transpiler = new Bun.Transpiler({ loader: 'ts' });
const js = await transpiler.transform(await Bun.file('./src/MyClass.ts').text());
```

#### Strategy B: Per-action bundle (future option)

Bundle each Action script with all its dependencies into a self-contained file.
- Eliminates `require()` chain entirely
- Requires IIFE output format with `globalNames` support
- **Not ready yet**: Bun's IIFE format exists (`--format=iife`) but `globalNames` is unimplemented (tracked in oven-sh/bun#9685, closed from #10872)
- Revisit when `globalNames` ships

#### Strategy C: Hybrid (future option)

Transpile library/module files individually, bundle action scripts.
- Best of both worlds but most complex build config
- Depends on Strategy B becoming viable

**Decision: Start with Strategy A.** Lowest risk, available now, and doesn't preclude moving to B or C later.

## Test Infrastructure

### Current State
- **Framework**: Custom `TestAssertions` class (hand-rolled, console-based)
- **Mocks**: `MockUI`, `MockDatabase`, `MockFileSystem`, `MockUlysses` — well-structured, track interactions
- **Coverage**: 12 test files for ~55 source files (~22% file coverage)
- **Run environment**: Tests run inside Drafts app via action scripts
- **No CI**: Tests are manual, no automated test runner

### With TypeScript + Bun
- Bun's built-in test runner could run tests outside Drafts (against compiled JS)
- Mocks would become interfaces — ensuring they stay in sync with real implementations
- The Drafts MCP server could enable integration tests that run in the actual Drafts runtime
- Could keep `TestAssertions` for in-Drafts smoke tests while using Bun for full test suite

### `bun test` capabilities as of 1.4 (checked 2026-09-08)

Since 1.3, `bun test` has built-in `mock()` and `spyOn()`, Jest and Vitest compatible
aliases, `test.concurrent()` and `test.serial()`, `--randomize` with `--seed`,
`test.failing()`, and `expectTypeOf()`. Version 1.4.1 fixed `--isolate` memory leaks so that
mocks, spies, and `process.env.TZ` no longer bleed between test files. That fix matters for
a globals-heavy codebase like this one.

This is mature enough to replace the hand-rolled `TestAssertions` class. Expect to write
adapter code rather than relying on auto-mocking. This codebase attaches classes to globals
via `require()` instead of exporting them, so `mock.module()` does not apply directly.
Tests would reassign the global explicitly, most likely from a `--preload` setup file. There
is no `__mocks__` directory support.

One breaking change to note: `jest.resetAllMocks()` now actually clears `mockImplementation()`,
matching real Jest. Only relevant if future tests depend on the older, weaker Bun behavior.

## Benefits Assessment

### For Coding Agents (high impact)
- DI container (`ServiceContainer`, `DependencyProvider`) is currently untyped — agents must read multiple files to understand what `.ui`, `.db`, `.fs` expose
- Method signatures are implicit (e.g., `open(docID, docIDType)` — what values are valid for `docIDType`?)
- With interfaces, agents understand the full dependency graph from type definitions alone
- Reduces file reads per task significantly

### For Test Coverage (high impact)
- Interfaces for mocks enforce sync with real implementations
- `ServiceContainer` could be generically typed
- Strict null checks would catch the class of bug in commit `11fae82` (uninitialized `#tmplSettings`)
- Typed mocks with auto-complete make writing new tests faster

### For Code Quality (medium impact)
- Already uses modern JS well — private fields, static properties, class inheritance
- 144 JSDoc annotations show intent to document types; TS enforces them
- `record = {}` default params + nested property access is a common `undefined` source

## Migration Phases

These scripts run daily in production. The migration must never leave `main` broken.
Branch strategy: all work happens on `dev` or a `feature/typescript-migration` branch.
Only merge to `main` and re-sync to iCloud when validated.

**Total estimate: ~12-18 sessions, ~21-33 hours**

### Time Estimate Breakdown

| Phase | Sessions | Time/Session | Estimated Total |
|-------|----------|-------------|-----------------|
| 1. Foundation | 1 | ~1 hr | ~1 hr |
| 2. Bun build | 2-3 | ~2 hrs | ~4-6 hrs |
| 3. Guardrails | 3-4 | ~2 hrs | ~5-8 hrs |
| 4. `src/` restructure | 1-2 | ~1.5 hrs | ~1.5-3 hrs |
| 5. Core types | 2-3 | ~2 hrs | ~4-6 hrs |
| 6. Remaining types | 2-3 | ~2 hrs | ~4-6 hrs |
| 7. Test infra | 1-2 | ~1.5 hrs | ~1.5-3 hrs |
| **Total** | **12-18** | | **~21-33 hrs** |

Notes on estimate:
- Phases 5-6 could compress significantly with agent-assisted typing (rename, annotate, diff, repeat)
- Phase 2 is the wildcard — build tooling edge cases always take longer than expected
- Estimate assumes paired sessions spread over a few weeks, using scripts normally between phases

### Actual Time Tracking

| Phase | Estimated | Actual | Notes |
|-------|-----------|--------|-------|
| 1. Foundation | ~1 hr | ~2 hrs | Agent session. Most of it went to discovering that plain `tsc` cannot model Drafts' `require()` |
| 2. Bun build | ~4-6 hrs | ~1.5 hrs | Agent session, same day. Parity validated against Gulp in scratch folders |
| 3. Guardrails | ~5-8 hrs | | |
| 4. `src/` restructure | ~1.5-3 hrs | ~1 hr | Agent session, 2026-12-04. Files moved as `.js`; the build copies them, so the gate was a byte comparison |
| 5. Core types | ~4-6 hrs | ~4 hrs | Agent session, 2026-12-04, including the fix rounds from the owner questions and the settings check. Merged the same day |
| 6. Remaining types | ~4-6 hrs | ~3.5 hrs so far | Agent session, 2026-12-05: the BVR line (`Season`, `PracticePlan`, `Game`, `Attendance`), its three fix rounds and two roster date fixes from the user's Drafts test (PR #18), then the Content Pipeline documents, `NocoDB` and `CloudFS` with four fix rounds (PR #19). Both merged the same day |
| 7. Test infra | ~1.5-3 hrs | | |
| **Total** | **~21-33 hrs** | | |

### Phase 1: Foundation (~1 session, zero risk)

No source changes, no build changes. Adds type checking to existing JS immediately.

- [x] Download `drafts.d.ts` into project
- [x] Create `tsconfig.json` with `allowJs: true`, `checkJs: true`
- [x] Get immediate type checking on existing `.js` files
- [x] Resolve `Airtable` class conflict (official d.ts declares `class Airtable`)
- [x] Create `drafts-extensions.d.ts` for project-specific globals

**Gate**: Type checker runs without errors on existing JS. No runtime changes.

**Result (2026-10-16)**: `bun run typecheck` exits 0 and no source file changed. Getting
there took two findings that change the shape of this phase:

- **Plain `tsc` cannot check these files.** TypeScript marks any `.js` file that calls
  `require("x")` as a CommonJS module, so no class is visible to any other file. No
  compiler option turns that off. `scripts/typecheck.ts` drives the compiler API and
  rewrites `require(` to `Require(` in memory, same length, so positions still match.
  It also checks each action and test with only the files it requires, because Drafts
  gives every run a fresh scope. `.ts` files are not affected by this detection, so
  from Phase 4 on, sources that are TypeScript check with plain `tsc`.
- **The gate is met with a baseline, not with zero errors.** 348 errors predate checking.
  They are recorded in `scripts/typecheck-baseline.json` and explained in
  `typecheck-findings.md`, including 36 real-bug candidates. New errors fail the check.
  No `@ts-ignore` comments were added.

### Phase 2: Bun Build Script (~2-3 sessions, medium risk)

This is the riskiest phase. The build pipeline is what gets code to iCloud.

Note that the build script becomes TypeScript, but the ~55 source files stay `.js`. Phase 2
is separable from the source migration and can ship on its own.

- [x] Create Bun-based build script replicating all Gulp tasks
- [x] Replicate: iCloud sync, secret injection, YAML->JSON, file watch
- [x] **Run both Gulp and Bun in parallel** — diff their outputs
- [x] Validate output is byte-for-byte identical to Gulp output
- [x] ~~Add TypeScript transpilation step (`bun build --no-bundle`)~~ Moved to Phase 4
  ("Configure Bun build to transpile"), since there is no TypeScript source to transpile until then
- [x] Add a separate `tsc --noEmit` typecheck step, since Bun strips types without checking them.
  Available as `bun run typecheck`. Not yet part of `sync`. Wire it in with the transpile step
- [x] Only remove Gulp after the Bun pipeline has been validated for several days. See
  "Removing Gulp" below. Removed 2026-12-01 (287780d)

**Gate**: `diff -rq` between Gulp output and Bun output shows no differences.
**Rollback**: Gulp remains on `main` until Bun pipeline is proven.

#### Validation record (2026-10-16)

`scripts/build.ts` is the replacement. Each pipeline ran against its own
mtime-preserving copy of the repo and its own scratch destination, via `DRAFTS_DEST`.
The real iCloud folder was never touched. Each destination was seeded first with:

- a runtime `records.json`, to exercise the pull
- a stale generated `cp/settings.json`, which the build must overwrite
- a stale script, which `--delete` must remove
- a remote-only `.md`, which the pull must ignore

| Check | Result |
|-------|--------|
| `sync`: destinations, `diff -rq` | Identical, 203 files |
| `sync`: local `Library/` after the run, `diff -rq` | Identical |
| File permissions in both destinations | Identical |
| rsync command | Gulp logged `rsync -crRv --exclude=*.tpl --exclude=*.yaml --exclude=.DS_Store --progress --delete Library <dest>`. Bun runs the same flags |
| `sync --force` with every generated `.yaml` deleted first | Bun ran `op inject` for all 11 templates. Output identical to Gulp's |
| `watch`, same 7-step edit sequence on both sides | Destinations and sources identical afterwards |
| `clean` | Both deleted the same 11 files. Trees identical |
| Missing `<dest>/Library` | Both exit 1 at the pull step |
| `op` failing with a socket error, simulated | Bun exits 1 with the 1Password hint and leaves the `.yaml` untouched |
| First real `bun run sync` to iCloud (2026-10-16) | 26 JSON files pulled, 20 YAML converted, one changed file pushed, 84 ms. In Drafts: all production modules load, data files present, Destinations and DocumentFactory unit tests pass (77/77, 61/61). User confirmed Add Draft to Pipeline (author update), Genreate Query Letter, and BVR attendance work as expected |

The watch sequence was: edit a `.js`, add a `.md`, edit a source `.yaml`, edit a `.tpl`,
delete the `.md`, do an atomic save (write to a temp file, then rename), and write a
`Data/*.json` that must be ignored.

Deliberate differences from Gulp:

- **`inject` skips current templates.** It skips a `.tpl` whose `.yaml` mtime is equal or
  newer. Gulp stamped each `.yaml` with its `.tpl`'s mtime, hence "equal". A secret
  rotated in 1Password is not picked up until the `.tpl` changes. Run
  `bun run inject --force` for that.
- **`inject` fails loudly.** A failed `op` call stops the build and names the template,
  with a hint about the desktop app. Gulp also stopped, but with a generic stream error.
- **The watcher handles folders and temp files.** A folder added as a whole triggers a
  full push. A path that disappears without ever having been seen, such as an editor's
  temp file, is not treated as a deletion.
- **YAML errors stop the sync (decided 2026-12-02).** Gulp logged a failed conversion and
  pushed anyway, which sent new code with stale settings. Now the sync stops before push,
  and `clean` runs in a `finally` so rendered secrets never stay on disk.

#### Removing Gulp

After several days of daily use without falling back to `gulp:*`:

- [x] Delete `gulpfile.js` (2026-12-01)
- [x] Remove the `gulp`, `gulp:sync`, `gulp:watch`, and `gulp:debug` scripts from `package.json` (2026-12-01)
- [x] Remove dev dependencies `gulp`, `gulp-exec`, `gulp-ext-replace`, `gulp-rsync`,
  `gulp-util`, and `fancy-log`. Keep `js-yaml` (2026-12-01)
- [x] Regenerate `package-lock.json` (2026-12-01)
- [x] Drop the Gulp mentions from `CLAUDE.md` (2026-12-01)
- [x] Drop the Gulp mentions from `build-tooling.md` (2026-12-01). This document keeps them as migration history
- [x] Decide whether a YAML conversion error should fail the build: it does (2026-12-02, see above)

#### Task mapping detail

| Gulp task | Bun replacement | Dependencies dropped |
|-----------|-----------------|----------------------|
| `copyJSONData` | `Bun.spawn(["rsync", ...])` | none, already shells out |
| `injectSecrets` | `Bun.Glob` over `**/*.tpl` plus `Bun.spawn(["op", "inject"])` | `gulp-exec`, `gulp-ext-replace` |
| `convertYamlToJson` | Already plain `js-yaml` plus `fs`, copy across as is | none |
| `rsyncLibrary` | `Bun.spawn(["rsync", ...])` | `gulp-rsync` |
| `watchFiles` | Long-running watcher, see Watch Mode Note | `gulp` |

Removing Gulp drops seven dev dependencies: `gulp`, `gulp-exec`, `gulp-ext-replace`,
`gulp-rsync`, `gulp-util`, `fancy-log`, and the `gulp` tree itself. `js-yaml` stays.

#### A class of bug that disappears

Until 2026-09-08 the Gulp tasks called their completion callbacks synchronously while their
real work ran in the background. `series()` therefore ran the pipeline concurrently instead
of in order, and the synchronous YAML to JSON step read the previous run's `.yaml` files.
Every JSON artifact was one build stale. Editing a `.tpl` updated the `.yaml` and never the
`.json`.

That bug is fixed in the Gulp pipeline, but it only existed because Gulp requires explicit
completion signaling. In a Bun script the steps are plain `await` calls and the failure mode
is not expressible. This is a real argument for the migration beyond speed.

The one ordering constraint to preserve: `copyJSONData` pulls JSON from iCloud and must run
before the YAML to JSON conversion, so that generated files win over the pulled copies.

#### Constraint: `sync` runs the full pipeline

`bun run sync` must run every step: data copy, secret injection, YAML to JSON, and rsync. A
previous attempt reduced `sync` to rsync alone as an optimization, which produced missing
JSON files and runtime errors in Drafts. All entry points (`default`, `sync`, `watch`) run
the full pipeline. Reliability over speed.

### Phase 3: Guardrails (~3-4 sessions, zero risk)

Added 2026-12-03. Linting and a Drafts simulator, built in that order, before any file moves.
Neither changes production code, and both make the rest of the migration safer: the linter
catches bad patterns at the line, and the simulator catches behavior across functions, such
as the todos pop-up that came up before the Attendance Taken shortcut (fixed in 5181b1c).
Together they take testing load off the user, who has tested every round in Drafts so far.

#### 3a. Linting (~1-2 hrs)

Comes first: it needs no build or file-layout changes, and its rules feed 3b.

Why: a lint error shows up at the line that breaks a rule, and its message can carry the
reason and the fix. An agent can skip a doc but not a failing check. On 2026-12-02 a Morning
Pages edit dropped the `Action.find()` check while tidying, a rule already in
`drafts-runtime.md`.

Rules to start with (counts as of 2026-12-02):

| Rule | Source | Check | Breaks today |
|---|---|---|---|
| Check `Action.find()` before queueing | `drafts-runtime.md` | Flag `app.queueAction()` outside `DraftsRuntime.queueAction()` | 0 since 2026-12-03 (the cancel-aware queue in 3b moved them) |
| No `structuredClone` | `drafts-runtime.md` | Ban the global; point to `settingsCopy()` | 0 |
| Workspaces only through `DraftsRuntime.loadWorkspace()` | `drafts-runtime.md` | Ban `applyWorkspace` outside `DraftsRuntime.js`, and `app.currentWorkspace` | 0 |
| No `processMustacheTemplate()` | `drafts-runtime.md` | Ban the call; point to `MustacheTemplate` | 0 |
| `FileManager.writeJSON()` only in `CloudFS` | `drafts-runtime.md` | Restrict the property | 1 (`itj-generate-show-links.js`) |
| No date-only `new Date("YYYY-MM-DD")` | `drafts-runtime.md` | Flag date-only text; point to `parseDateYMD` | 0 |
| No `alert()` | `drafts-runtime.md` (blocks MCP runs) | Error; point to `displayDebugMessage()` or `DraftsUI` errors (user's choice, 2026-12-03) | 0 outside legacy `airtable-v2.js`, since 2026-12-03 |
| `app.displayErrorMessage()` only inside `DraftsUI` | `drafts-runtime.md` (errors are copied to the clipboard) | Restrict the property; point to `DraftsUI.displayError()` | 0 outside legacy `airtable-v2.js` |
| No comments except JSDoc and section markers | `drafts-change-workflow` | Small custom rule | 48 |
| Require paths relative to `Library/Scripts/` | `drafts-change-workflow` | Small custom rule: the path exists from there | 0 |

Not lintable, so they stay in `drafts-runtime.md` and the workflow skill: the global `draft`
write-back, queued actions running after the script ends, picker values being indexes, and
`settings()` returning a shared object (only the `.settings(...).menuItems.push` form can be
flagged).

- [x] ESLint flat config with only the project rules above, no recommended set, so the output
  is not noise. Most rules are `no-restricted-syntax`, `no-restricted-globals` and
  `no-restricted-properties`; only the comment and require-path rules need custom code
- [x] Write each message to carry the reason and the fix, e.g. "Drafts' structuredClone is
  unreliable; copy with JSON or use DraftsUI.settingsCopy()"
- [x] Baseline existing violations the way `bun run typecheck` does, so only new ones fail
- [x] `bun run lint`, run beside typecheck in `drafts-change-workflow` section 4
- [x] Consider a PostToolUse hook so an agent sees a broken rule right after the edit
- [x] Baseline the remaining `app.queueAction()` callers (Attendance, Team, Template, ActionMenu,
  Items to Pack, Link Tools, Get URL): 7 suppressions in `eslint-suppressions.json`. Moving them
  to `DraftsRuntime.queueAction()` waited for 3b to test the flows, since each one reaches Drafts.
  Moved 2026-12-03 with the cancel-aware queue
- [x] **Review how rules get added.** When a bug fix is committed, `drafts-change-workflow`
  (section 6) should ask whether the fix can become a lint rule. Done 2026-12-03: section 6 asks it,
  full stories go in `lint-rules.md`, and `drafts-runtime.md` keeps a one-line pointer per rule. If it can, add the rule
  with the fix, and give the `drafts-runtime.md` entry a pointer to it. A fix that cannot be
  linted gets its runtime-doc entry as today

**Gate (3a)**: `bun run lint` passes on `dev` with a baseline, runs in the change workflow, and
the bug-fix step asks the lint question.

#### 3b. Drafts simulator (~2-3 sessions)

**Its job (user, 2026-12-03):** make sure nothing obvious breaks when code changes, above all
when shared code changes. A change to `DraftsUI` or a Content Pipeline function has broken
unrelated workflows before, with no way to see the reach of the edit before it landed. The
simulator should answer "which workflows does this change break?" across the whole code base.
It is not meant to catch everything: some Drafts quirks only show up in real runs (the
practice plan pop-up before the Attendance Taken shortcut, for example), and much of the
day-to-day refinement is workflow, not bugs (such as archiving the Team Emails list), which
only comes from using the scripts. The goal is a testing load that shrinks over time, not
one that disappears.

A stand-in for the Drafts runtime under `bun run test`, so actions run outside Drafts and
behave the way `drafts-runtime.md` says Drafts does. It does not render UI. It records what
Drafts would show and takes the answer from a test or the terminal.

What it simulates:

- `Prompt`: records title, message, fields and buttons, then waits for an answer (scripted in
  tests, typed in interactive mode). Pickers return row indexes; date pickers cannot be empty
- `app.queueAction()`: queued actions run in order after the script ends, never inline
- The global `draft` is written back to the editor when a script step ends
- An in-memory draft store and editor (`Draft.find`, `editor.load`, pinning, tags, archive)
- `alert()` blocks, workspaces through `DraftsRuntime.loadWorkspace()`
- An event log of everything above, which tests assert on ("prompt: Outstanding Todos",
  "script ended", "run: Shortcut: Attendance Taken")

Rules:

- Each simulated behavior cites its entry in `drafts-runtime.md`. Behavior the doc has not
  verified in the app is flagged in the event log, never faked as certain
- Outside services (Shortcuts, Ulysses, Gmail, Fastmail, NocoDB) replay recorded replies at
  `CallbackURL` and `HTTP`. The simulator never calls them
- Overlaps the old "Set up Bun test runner for outside-Drafts testing" item in Phase 7, which
  it replaces

Stages:

- [x] **Core:** event log, `Prompt` with scripted answers, `app.queueAction()` after the script
  ends, draft store and editor. First test: the attendance submit flow, asserting message,
  then shortcut, then the todos pop-up
- [x] **Runtime rules:** draft write-back, picker indexes, `alert()`, workspaces, each citing
  `drafts-runtime.md` (2026-12-03). Citations are in the simulator table in `build-tooling.md`.
  Write-back cases the runtime doc has not verified (unsaved changes, the editor moved on) are
  flagged `[not verified in Drafts]` and listed by `unverified`. With the PR #5 bug put back into
  `DraftsRuntime.findDraft()`, the attendance flow test fails on the write-back
- [x] **Flow suite:** a recorded run of each production workflow (attendance take and submit,
  practice plan create and load, Email Team, Cancel Game, Record Score, Weekly Email, the
  Content Pipeline's add and status actions, Send to Fastmail and Gmail, Morning Pages), run by
  `bun run test`. A change to shared code then shows every flow whose event log changed.
  Done 2026-12-03: 12 flows in `Library/Tests/flows/`, recorded to `.events` files
  (`bun run test --record` rewrites them). Outside services replay hand-written replies. The
  weekly email is Create Weekly Schedule. Morning Pages leaves its To-Dos empty, because the
  Things JSON classes are not simulated
- [x] **Interactive mode:** `bun run drafts <action> [--draft file.md] [--answers file]`, for
  the user or for an agent with an answers file. Done 2026-12-03 (77fa273): runs happen in the
  flow suite's fixture worlds, never on real settings, with `--replies` for outside services
  and `--list` to show what can be run. Usage is in `build-tooling.md` under Interactive mode
- [x] **Cancel-aware queue** (user approved 2026-12-03, built and merged into `dev` the same
  day; result below the list). Eval Draft
  probes showed that `context.cancel()` and `context.fail()` let the script run on and do not
  stop queued actions (see `drafts-runtime.md`), so this repo's cancels don't stop a chain.
  Drafts has no "was cancelled" property and no way to unqueue an action. Build:
  - `DraftsRuntime.cancel(message)` and `DraftsRuntime.fail(message)`: set a per-run flag, then
    call `context.cancel()` or `context.fail()`. Move the 38 direct calls in 23 files to them,
    starting with `DraftsUI.displayErrorMessage()` and `EmailSender`. Leave legacy Airtable alone
  - `DraftsRuntime.queueAction()` skips queueing once the flag is set, and notes the skipped
    action in the action log
  - A lint rule banning `context.cancel` and `context.fail` outside `DraftsRuntime`, written up
    in `lint-rules.md` like `drafts/queue-action`
  - The simulator logs a warning event when a run queues an action and then cancels or fails,
    since the wrapper can't recall it. The fix there is to queue after the work that can fail
  - Move the six `app.queueAction()` callers baselined in 3a to the wrapper, checking each
    against its recorded flow
  - While moving each cancel, check whether its caller expects a queued action to run anyway.
    If any does, it needs a way to cancel without blocking the queue; ask the user
  - Shared code nearly every workflow uses, so work on a feature branch
  **Result (2026-12-03):** built as designed, in three commits. `DraftsRuntime.cancel()` and
  `fail()` return what the `context` call returns, so all 38 calls moved one for one; the lint
  rule is `drafts/cancel-or-fail`. `DraftsRuntime.queueFoundAction()` queues an `Action` the
  caller already holds (`ActionMenu`, `Attendance`). All seven baselined `app.queueAction()`
  callers moved and their suppressions are gone. `DraftsRuntime` now loads `DraftsUI` only to
  report a missing action, because the two files require each other. An audit of every run
  that cancels and then queues found no caller that wants the queued action anyway, so there
  is no way to cancel without blocking the queue. Two runs change on purpose: Link Tools no
  longer queues Clear Clipboard when its action group is missing, and Get URL no longer queues
  Markdown Link after its menu is dismissed. No flow recording changed. Left alone:
  `actionMenu()` in `vendor/nr.js` still queues directly. It is unlinted and nothing in the repo
  calls it, but an action backup showed the List tools action does, so it stays.

  The user ran it in Drafts before the merge: Link Tools, Get URL with its menu dismissed,
  the attendance dry run and the Things insert actions. That covered what the simulator could
  not: the two files loading in either order under Drafts' own `require`, and Get URL's skip,
  which needs a text selection. The legacy `ulysses.js` and `audibleScrapper.js` were not run.
- [x] Use it for Phase 4's gate: replay the same actions before and after the `src/` move and
  compare the event logs, alongside the build-output diff (2026-12-04, see Phase 4)

**Decided (user, 2026-12-03): what counts as tested.** Once the flow suite exists, a round
may be committed after a simulator run when it changes only logic and flow covered by
verified runtime facts. A round still needs the user's test in Drafts when it touches how the
editor feels (cursor, selection, repeated presses), a service outside Drafts, Drafts behavior
the runtime doc has not verified (the simulator flags it), or how a prompt looks. Each report
says which a round got, and the user can override either way. The 3-day settle rule still
applies, so a simulator-tested round gets real use before it reaches main. Whenever a Drafts
test turns up behavior the simulator did not know, it goes into `drafts-runtime.md` and the
simulator, and into the linter when it is a pattern. Until 3b lands, the change workflow's
rule stands: every round that reaches Drafts is tried there.

- [x] When the flow suite passes its gate, write this rule into `drafts-change-workflow`
  sections 5 and 6 (2026-12-03)

**Gate (3b)**: the attendance flow runs in the simulator with its order asserted, and the flow
suite covers at least the BVR attendance and practice plan flows, Email Team, and one Content
Pipeline action. A deliberate change to a shared class (for example `DraftsUI`) shows up as
failing flows in more than one module.

**Gate result (2026-12-03): passed.** Swapping button titles and values in `DraftsUI.buildMenu()`
failed all five BVR flows of the time and the CP flow. Sending `DraftsUI` success messages as
info failed flows in BVR, CP and nr, a change the `DraftsUI` unit test did not catch. Both
changes were reverted.

### Phase 4: `src/` Restructure + Initial Rename (~1-2 sessions, low risk)

Create the `src/` tree, rename `.js` -> `.ts`, verify transpiled output matches originals.

- [x] Create `src/Scripts/` and `src/Actions/`. `Library/Tests/`, `Data/`, `Templates/` and
  `Themes/` stay where they are, tracked. Tests move in Phase 7
- [x] Move `.js` source files to `src/` unchanged, `vendor/` included. They become `.ts` when
  typed (see "Decided on 2026-12-04")
- [x] Build `src/` into `Library/` (`bun run build`, and inside every push): `.ts` is transpiled
  with `Bun.Transpiler`, everything else is copied byte for byte, and output with no source is
  deleted. The logic is in `scripts/lib/source-tree.ts`
- [x] Tooling (tests, simulator, typecheck, lint, `bun run drafts`, community) reads `src/`,
  never the build output, and loads `x.ts` for a required `x.js`
- [x] **Diff the build output against the committed JS**
- [x] `.gitignore` `Library/Scripts/` and `Library/Actions/`
- [x] Synced to Drafts on 2026-12-04 and used there by the user; merged into `dev` (PR #16)

**Gate**: the build output is identical to the hand-written JS.

**Gate result (2026-12-04): passed, before any sync to Drafts.** `diff -r` between the tree
committed at 2606013 and the built `Library/Scripts` and `Library/Actions` is empty: 191
files, same bytes, same permissions. A changed character in a source file showed up in the
diff. `bun run test` gave the same output as before the move and no flow recording changed,
which is the replay item from 3b. Typecheck stayed at 210 baselined errors and lint passed.
Two scratch clones, one from before the move and one after, synced to scratch destinations
that came out identical (371 files). Those clones had no `.tpl` files, so `inject` was not
exercised; the move does not touch it. Watch mode followed an edit, a new file, a `.ts`, a
rename and a delete in a scratch destination.

Falling back to `main` needs one extra step while `main` still tracks `Library/Scripts`:
`git clean -fdX -- Library/Scripts Library/Actions` before `git switch main`. Without it, built
files that `main` does not track stay behind and `main`'s sync pushes them. The workflow
skill's "Working on main" section carries the step.

What the first `.ts` file needs: a TypeScript parser for ESLint (`typescript-eslint`), a
`.ts` entry in `scripts/lib/lint-config.ts`, and `\.[jt]s$` in `scripts/lint-hook.ts`. Until
then a `.ts` file is silently not linted. Typecheck, the build, the simulator and
`bun run drafts` already handle `.ts`. `Bun.Transpiler` needs target `browser`: target `bun`
rewrites `typeof X == "undefined"` to `typeof X > "u"`. The gate for a converted file is
functional, not byte equality, because Bun reformats (`new Map()` becomes `new Map`).

Stopping here is safe, but it leaves an agent with nothing gained: the rename adds no types.
Go straight on to the core of Phase 5 (see "How to judge what is left").

### Phase 5: Core Module Type Annotations (~2-3 sessions, low risk)

Add types to the dependency backbone. Transpiled output shouldn't change.

- [x] Convert `shared/core/` (ServiceContainer, DependencyProvider) (2026-12-04)
- [x] Define interfaces for the injectable services (UI, DB, FS, Ulysses): `services.d.ts`,
  `cp.d.ts` and `bvr.d.ts`, beside the code in `src/Scripts/`
- [x] Convert `modules/cp/core/` (ContentPipeline, Statuses, Destinations, RecentRecords)
- [x] Convert `modules/cp/managers/` (BaseManager + 5 subclasses)
- [x] Type BVR's dependencies: `BVR.ts`, `Team.ts`, and JSDoc types for the `{ bvr, team }`
  objects in the twelve classes that receive them, which stay `.js` for now
- [x] Check every converted file with `bun run equivalence`
- [x] The user answered the fifteen owner questions on 2026-12-04, and the fixes landed as
  their own rounds: Content Pipeline error paths (861ca0f), menu steps and the
  checker-limitation rewrites (f05bb99), BVR guards and unused code (6477a07), settings
  cleanup
- [x] Type-check the settings sources (a5967b0): `bun run typecheck` converts each tracked
  `.yaml` and `.yaml.tpl` with the build's `yamlToJSON()` and checks it against its type.
  `nr-settings.yaml` has no type yet
- [x] Synced to Drafts on 2026-12-04 after attendance, and merged into `dev` (PR #17). The user
  ran the attendance dry run, Get URL, add to pipeline, Insert Player Name and create practice
  plan there. The re-injected `bvr/staff.yaml.tpl`, with its phone references quoted, converted
  cleanly

**Gate**: Diff still clean. Type checker catches real issues (e.g., nullable access).
This is where agent-assisted development starts to improve noticeably.

**Result (2026-12-04), merged into `dev`.** 14 files are `.ts` and each
transpiled to the same code as its `.js` did when it was converted. `.ts` files are checked
with `strict` on, `.js` files as loosely as before. Probes showed a wrong argument, a
misspelled method and an unchecked missing value failing the check, from `.js` callers such
as `Attendance` too. Strict types exposed 36 unguarded paths and 12 patterns the checker
could not follow. All are fixed, each with a test or flow, after the user answered what the
code could not. The baseline stands at 226 errors: 169 in tests, where fakes fall short of
the real classes (Phase 7), 53 checker limitations in files not yet converted, 6 that depend
on Drafts behaviour, and 1 JSDoc mismatch. No flow recording that existed before changed.

To do later, noted by the user on 2026-12-04: the roster draft is moving from `teams.yaml`
into the season data. `Team.attendanceDraftID` reads the season first and falls back to
`teams.yaml`; `typecheck-findings.md` does not track this, so the steps are in commit
6477a07's round report: drop the fallback from the getter, the type and the three IDs once
every team's current season has its own. Also `cp/ui.yaml` duplicates the menus in
`cp/settings.yaml.tpl` for tests and the simulator, a second place for them to drift.

The files whose looseness still hides the most, for Phase 6 to take first: `DocumentFactory`
and the three document classes, `NocoController`, `Settings` and `DataFile` in `CloudFS.js`
(the reason for five `as` casts where files load), `TeamConfig` and `Season`.

### Add the LSP plugin (after Phase 5)

Gives agents find-references, go-to-definition and call hierarchy through Claude Code's
`LSP` tool. Install: `bun add -g typescript-language-server typescript`, then
`/plugin install typescript-lsp@claude-plugins-official` (the plugin and the binary are per
machine; `--scope project` only records that the repo wants it).

Why it waits (checked 2026-12-02 with the TypeScript language service):

- **Before Phase 4 it misreads the files.** A stock language server treats every `.js` file
  that calls `require()` as a separate module, so no class is visible across files. Only
  `scripts/typecheck.ts` rewrites `require` around this; the plugin cannot.
- **Before Phase 5 it misses the calls that matter.** Even with the rewrite, dependencies
  such as `this.bvr` and `this.team` are `any`, so their calls link to nothing. Finding
  references to `BVR.pinDraft` returns only `BVR.js`; text search also finds `Attendance.js`
  and `PracticePlan.js`. An empty answer from a code tool reads as "no callers", which is
  worse than text search. A missed caller of this kind put the todos pop-up ahead of the
  Attendance Taken shortcut (ae2dea7, fixed in 5181b1c).
- **Per-edit diagnostics would be noise** while hundreds of baselined errors remain.

**Checked 2026-12-04 with the TypeScript language service.** With the `require` rewrite that
`scripts/typecheck.ts` applies, references to `BVR.pinDraft`, `Team.loadPracticePlan`,
`PracticePlan.load` and `Team.takeAttendance` match `git grep` exactly. A stock language server
still misses callers: it finds `pinDraft` in `Attendance` and `PracticePlan` but not in
`SeasonEditor` and `SeasonSetup`, because every `.js` file that calls `require()` is a module to
it, so a class such as `Season` named in a JSDoc type resolves to nothing. The gate below needs
one of: the intermediate BVR classes converted to `.ts` (at least `Season`, `PracticePlan`,
`Game`, `Attendance`), or a language-server plugin that applies the rewrite. Not decided.

**Checked 2026-12-05 with a stock TypeScript language service** (the repo's `tsconfig.json`,
no `require` rewrite), after `Season`, `PracticePlan`, `Game` and `Attendance` became `.ts`.
References to `BVR.pinDraft`, `Team.loadPracticePlan`, `PracticePlan.load`,
`Team.takeAttendance`, `Season.ensureCurrentSeason`, `Season.recordRow`,
`Game.readReportComments` and `Game.parseCalendarTitle` match `git grep` over `src/` exactly,
including `pinDraft` in `SeasonEditor` and `SeasonSetup`, the callers in the actions, and the
`.js` callers `GameEditor`, `TeamEmail`, `WeeklySchedule` and `GameCalendar`. A `.js` file is
still a module to the server, but the classes it names are now `.ts` scripts in the global
scope, so its JSDoc types and calls resolve. In `Library/Tests` one call is missed:
`edit-game-test.js:238` calls `team.season.recordRow()` on a fake team the test casts to `any`,
which nothing can resolve. The gate passes.

- [x] Install the plugin and ask its `LSP` tool for references to `BVR.pinDraft` (2026-12-06: the plugin was not installed until then, only the language server binary; the owner installed it and the check passed, see the next box). The stock
  language service check passed on 2026-12-05 (above), so what is left is the user's install on
  each machine and this one confirming call through the plugin
- [x] Keep it if the answer includes `Attendance` and `PracticePlan` (2026-12-06: `Attendance`, `PracticePlan`, `SeasonEditor` and `SeasonSetup`, matching `git grep`. The first query after the server started returned only the definition; the second was complete. Kept, with live diagnostics on). Otherwise `/plugin disable`
  it and type the missing dependencies first
- [x] Decide what to do with `Library/Actions/`: each action runs in its own scope, but a
  language server puts them in one, so their shared top-level names (`const team`) clash.
  Checked 2026-12-05 against `src/Actions`: no clashes, because every action but
  `cabin23/itj-generate-show-links.js` calls `require()`, so the server treats each as its own
  module. **Decided 2026-12-05: the actions stay `.js`** (see Phase 6). With all 83 renamed to
  `.ts` in a scratch copy, a stock `tsserver` on the repo's `tsconfig.json` reported 62
  redeclaration errors in 46 actions, and the `const draft` in `author-update` and
  `beyond-the-book` retyped the global `draft` for the whole program, adding 18 false errors in
  13 library files. Excluding the actions put each in an inferred project that cannot see
  `Team` or `draft`, and references to `Team.loadPracticePlan` came back empty. A nested
  `src/Actions/tsconfig.json` clashed the same way, and with `moduleDetection: "force"` it turned
  `src/Scripts` into modules, so `Team` did not resolve. Kept as `.js`, the actions appear in
  references today (`Team.takeAttendance`, `ContentPipeline.addDocToPipeline`,
  `EmailSender.send`)
- [x] Update `drafts-change-workflow` section 2 to use the `LSP` tool alongside `grep` (2026-12-06)

**Gate**: references to a method reached through BVR dependencies come back complete.

### Phase 6: Remaining Modules + Libraries (~2-3 sessions, low risk)

Incremental. Can stop at any point — each module is independent. Start with the BVR line,
`Season`, `PracticePlan`, `Game` and `Attendance` first, because the LSP gate waits on them.
Then `DocumentFactory` and the document classes, `NocoController`, and `Settings` and
`DataFile` in `CloudFS`, whose looseness hides the most.

- [x] Convert `shared/libraries/`. `DraftsUI`, `DraftsRuntime`, `nocodb`, `ulysses-v2`, `bear`,
  `UIUtilities`, `ActionMenu` and `MarkdownSections` done 2026-12-05, and the other ten the same
  day
- [x] Convert `modules/cp/documents/` (DocumentFactory + document types) (2026-12-05)
- [x] Convert `modules/cp/templates/`, `databases/`, `filesystems/`. `databases/` and
  `filesystems/` done 2026-12-05, and `Template` and `template_factory` the same day (with
  `utils/TextUtilities`), then `AuthorUpdate`, `BeyondTheBook` and `records/TestRecentRecords`
- [x] Convert `modules/nr/` (2026-12-05)
- [x] Convert the rest of `modules/bvr/` (its dependencies are typed in Phase 5). `Season`,
  `PracticePlan`, `Game` and `Attendance` done 2026-12-05, and the other 24 files the same day
- [x] Convert `Library/Actions/` entry points (thin wrappers, lowest priority). **Not
  converted; they stay `.js` (2026-12-05).** Every tool handles a `.ts` action: a four-file trial
  passed typecheck, equivalence, build (the output is still `<name>.js`, so the Drafts `require`
  lines hold), the 74 tests, lint, the lint hook and `bun run drafts`. Typing buys little.
  `bun run typecheck` already checks the `.js` actions against the typed classes, 10 baseline
  entries are in actions, and `strict` on all 83 adds 21 errors, all implicit `any` on local
  helper parameters or a JSDoc `@type` that `.ts` ignores, and none of them a real-bug
  candidate. What decides it is the language server (see "Add the LSP plugin"). The one clean
  route found is a type-only `export type {};` line in each action, which Bun erases, so the
  build output stays the same. To `tsserver` that makes each action a module, as it sees a `.js`
  action today: 0 redeclarations, complete references, and 27 action diagnostics in place of
  today's 159, 134 of which are "Cannot find module" on a `.js` `require`. It was not adopted:
  it tells the checker an action is a module when Drafts runs it as a classic script, and a new
  action without the line brings the clashes back unless a lint rule requires it

**Gate**: Full diff clean. Can merge to `main` after each sub-module.

**Result (2026-12-05), merged into `dev` (PR #18).** `Season`, `PracticePlan`, `Game` and
`Attendance` are `.ts` and transpile to the same code as their `.js` did. `bvr.d.ts` gained the
season, game, form link, attendance and game report shapes, and the `.js` classes they call got
JSDoc tags on the members they use. No behaviour changed and no flow recording moved. The
baseline went from 226 to 304: 31 real-bug candidates (27 of them one `Attendance` path that
carries on after a missing roster ID), 3 Drafts behaviours to verify, 43 checker limitations
(19 of them the `records.json` fallback in the season store) and 1 test fake.
`typecheck-findings.md` lists each, with the rewrites. The stock LSP check passes (see "Add the
LSP plugin"). A fix round the same day took the baseline to 263: the missing roster path, the
`"Message"` key, the empty start date and twelve neutral checker rewrites, each with a test or
flow, and no flow recording changed. A second round made the four classes require their
dependencies and deleted the branch that built a `BVR` or `Team` without them, taking the
baseline to 252. A third round applied the owner's answers: the `records.json` fallback and
`LegacySeasonStore` are gone, a stored game's date is required, a roster with no date gets
today's, cancelling the game date stops Record Game Score, and `Game` no longer calls
`Calendar.find()` or `Draft.find()` with nothing to find. The baseline is 227, with no real-bug
candidates left from this round. The user's test in Drafts found the roster date repair missed
`_For_`, `_for_` and a deleted line; it now rewrites any leftover of the line and puts back a
deleted one (8bccd80, 3880857).

**Result (2026-12-05), merged into `dev` (PR #19).** `DocumentFactory`, the four document
classes, `NocoController`, `CloudFS` (with `DataFile` and `Settings`) and `TestFS` are `.ts` and
transpile to the same code as their `.js` did. `NocoController` implements `PipelineDatabase` and
`CloudFS` implements `PipelineFileSystem`; `DocumentFactory.create()` has one overload per
document type. A file read returns `unknown` now, so each reader names the shape it expects.
The five casts where settings and data files load stay: types cannot know a JSON file's shape,
and four of them are checked through their settings sources. One more cast names the forms file
in `BVR`, which was an unchecked `any`. `bun run test:scripts` reads `CloudFS.ts` through
`transpileScript()` now. No behaviour changed and no flow recording moved. The baseline went
from 227 to 285: 50 real-bug candidates (20 of them a missing title, status or destination), 14
checker limitations, 2 settings keys no code reads and 5 test fakes; 13 entries cleared.
`typecheck-findings.md` lists each, with an owner question or default fix. A fix round the same
day took the baseline to 247: cancelled pickers and prompts stop quietly, a sheet or note that
does not load shows one error and stops, `newSheet()` no longer throws on an error reply, a file
name with no extension reads as text, the unread settings and code are gone, and the neutral
rewrites cleared 18 checker limitations, each fix with a test that fails on the old code. Left:
a missing title, status or destination (20) and converting to a draft (1) for the owner, and
Ulysses calls before a sheet has an ID (11) for the lead. After the owner's answers the same day
the baseline is 226: a NocoDB record with no status or destination stops the run with one error
naming it, documents always have a status and destination as text, a missing title is empty
text, and no conversion makes a draft. The 11 Ulysses entries are left. A further round the
same day took the baseline to 216: the status and destination pickers can be cancelled again
from every caller and stop quietly with nothing saved, a record with no document ID stops with
one error before any Ulysses call, Convert Draft stops when the draft was not added, and
`UlyssesDoc` skips each call until the sheet has an ID. One Ulysses entry is left, `newSheet()`
with no content or group ID.

**Result (2026-12-05), merged into `dev` (PR #20).** `DraftsUI`, `DraftsRuntime`, `nocodb`,
`ulysses-v2`, `bear`, `UIUtilities`, `ActionMenu`, `MarkdownSections`, `Template`,
`template_factory` and `TextUtilities` are `.ts` and transpile to the same code as their `.js`
did. `DraftsUI` (generic over its settings sections), `UIUtilities`, `TextUtilities` and `Ulysses`
implement the interfaces in `services.d.ts`, and `NocoRecord` implements `ContentRecord`; the
fields its accessors add and the `docID` and `docIDType` that `NocoDB.ts` puts on its prototype
are declared, the first on the class and the second in `cp.d.ts`. `MenuItemData.value` became
text or a number, because `ActionMenu` gives each button its action's index. `AuthorUpdate` and
`BeyondTheBook` name their settings shape where the file loads, and `BVR` names its UI file's.
No behaviour changed and no flow recording moved. The baseline went from 216 to 233: 13 cleared
and 30 new (6 real-bug candidates, 2 to verify in Drafts, 21 checker limitations, 1 test fake),
each in `typecheck-findings.md` with an owner question or default fix.

A fix round the same day took the baseline to 216, adding no entries. Ulysses shows one error and
stops when its authorize callback brings back no access token. A cancelled Author Update or Beyond
the Book prompt creates no draft and queues nothing, and the pipeline no longer throws reading the
draft of a cancelled Author Update. `NocoTable.update()` adds each record of NocoDB's PATCH reply,
as a create does, where it added an empty record; the record callers read after a save is
unchanged. Each fix has a unit test that fails on 262c83d. The rest were type and neutral fixes:
`defaultWorkspace` is required, `NocoTable.newRecord()` is deleted, `Prompt.addButton()` and
`HTTP.request()` are widened in `types/drafts-extensions.d.ts` to what their doc comments say, and
the filter, constructor, two-step object and caller-guard rewrites listed in
`typecheck-findings.md`. No flow recording moved. Left: the menu item union and `cpUI`'s section
type (why is in `typecheck-findings.md`), the two prompt entries to verify in Drafts, and a
NocoDB reply record with no `fields`.

**Result (2026-12-05), merged into `dev` (PR #20), the rest of `modules/bvr/`.**
`SeasonSetup`, `SeasonEditor`, `WeeklySchedule`, `TeamEmail`, `GameEditor`, `GameCancellation`,
`CoachingDocument`, `PracticePlanTodos`, `Sport`, `TeamFileStore`, `FormLinkStore`, `TeamConfig`,
`GameCalendar`, `SeasonFormLinks`, `SeasonRecordTable`, `TeamEmailList`, `TmplSettings`, `Staff`,
`BVRUtilities`, `GoogleForm` and the four `messages/` files are `.ts` and transpile to the same code
as their `.js` did, so every file in `modules/bvr/` is `.ts`. `bvr.d.ts` gained the team file and
form links file shapes, the recipient, coach and staff shapes, the weekly schedule, season edit and
game pick shapes, and `BVRMessage`. Where a type disagreed with the code, the type changed: a
message's `recipients` and `bodyText` are required, the roster prompt's settings are
`MenuSettings`, `BVR.globalTags` is `CoachTags`, teams and levels have typed `weeklySchedule`
settings, and a schedule event may carry `isAllDay`. `TmplSettings` declares the fields of the
plain object its constructor returns, which cleared the `templateTags` entry that waited on a
Drafts check. Eight `as` casts name a file's shape where it is read or created, or a prompt's
reply. `bun run test:scripts` reads `TeamFileStore.ts` through `transpileScript()`. No behaviour
changed and no flow recording moved. The baseline went from 216 to 290: 4 cleared and 78 new (4
real-bug candidates, 8 in code nothing calls, 50 checker limitations, 16 test fakes), each in
`typecheck-findings.md` with an owner question or default fix. The four real-bug candidates are
email and `system` messages, which no settings source uses yet.

**Result (2026-12-05), the BVR module fix round, merged into `dev` (PR #20).** The findings
that needed no owner answer are fixed, and the baseline went from 290 to 228 with none added. The
8 in code nothing calls are deleted: the message getters nothing read, `EmailMessage`'s unused
`#bodyText`, and `BVRUtilities`' instance methods, which leaves it the statics `parseDateYMD()`,
`yearCount()`, `fill()` and `ordinal()`. `TeamFileStore.hasSeason()` lost its last caller and is
deleted too. `calendar` is required in `TeamData`, since every team in `teams.yaml` has one, so the
calendar name guards in `Game` and `PracticePlan` are gone. The 50 checker limitations were
rewritten with no behaviour change on any path that runs today. The one visible difference is on a
path no caller reaches: writing to a season the team file lacks now throws an error naming the team
file and season instead of a TypeError. `team-config-test.js` gives its base team every required
field, which cleared 4 test fakes. New tests: `messages-test.js` and the missing season errors in
`season-storage-test.js`. No flow recording moved. Left: the four message real-bug candidates,
which wait on the owner, and 12 BVR test fakes for the Phase 7 audit.

**Result (2026-12-05), merged into `dev` (PR #20), the remaining scripts.** The last 28
`.js` files under `src/Scripts/` outside `vendor/` are `.ts` and transpile to the same code as their
`.js` did: `kutt`, `fastmail`, `gmail`, `LanguageModel`, `MustachePrompt`, `CriticMarkup`,
`MarkdownEmphasis`, `LineMover`, `SelectAround` and `PushoverAlert` in `shared/libraries/`, the 15
classes in `modules/nr/`, `AuthorUpdate`, `BeyondTheBook` and `TestRecentRecords`. Only `vendor/`
and the actions in `src/Actions/` are still `.js`. `modules/nr/nr.d.ts` is new and holds the
`nr-settings.yaml` sections, which the settings check now reads as `NRSettings`, and the shapes the
nr classes pass around; the Kutt, Fastmail, Gmail and Anthropic reply shapes and the editor edit
shapes went into `services.d.ts`. The editor tools changed nothing but types. `EmailSender` is
generic over its settings, so `GmailSender` reads its own. Where a type disagreed with the code, the
type changed: `Bear.create()` takes a `null` title, `CPTemplateEntry` requires `templateTag`, and
`types/drafts-extensions.d.ts` widens `AnthropicAI.request()` and types the `birchoutline` outline.
Four `as` casts name a shape where it is first read: the two template settings files, the Fastmail
JMAP reply and the Things Projects callback reply. The `drafts/write-json` suppression for `kutt`
moved to the `.ts` name. No behaviour changed and no flow recording moved. The baseline went from
228 to 372: 5 cleared, 3 moved to the `.ts` paths, and 149 new (3 real-bug candidates, all a
template file that cannot be read; 39 checker limitations; 107 test fakes), each in
`typecheck-findings.md` with a default fix. `bun run community` now inlines the transpiled
`BoldListItems.ts`, so rebuilding the Bold List Items bundle reformats it; the committed bundle was
left as it was, since its behaviour is the same.

### Phase 7: Test Infrastructure (~1-2 sessions, zero risk)

Purely additive — doesn't touch production scripts.

- [x] **Audit the tests first** (user, 2026-12-05), before converting any. Done the same day:
  `test-audit.md` has the verdict for each of the 81 files, the shared fakes to consolidate, the
  gaps, and seven rounds of work. The owner took the default on its four questions. **Start
  with its round 1.** The original ask: The flow suite now
  covers what many unit tests were written for, and agents write tests that add no value. For
  each test ask: does a flow already cover it, does it test the code or only a fake, could it
  fail for a real reason, and can it run under Bun or is it a "needs Drafts" test nothing
  runs. Delete what fails these, so the 170 baselined test errors shrink before any typing
- [ ] Add interfaces for mock classes (MockUI, MockDatabase, MockFileSystem, MockUlysses)
- [x] ~~Set up Bun test runner for outside-Drafts testing~~ Replaced by the Phase 3b simulator
- [ ] Convert test files to TypeScript
- [ ] Keep `TestAssertions` as Drafts-side smoke test runner
- [ ] Integrate Drafts MCP server for runtime validation

**Gate**: Tests pass in both Bun and Drafts.

### Risk Summary

| Phase | Risk | Why | Rollback |
|-------|------|-----|----------|
| 1. Foundation | None | No runtime changes | Delete tsconfig |
| 2. Bun build | **Medium** | Changes how files reach iCloud | Gulp on `main` |
| 3. Guardrails | None | Checks and test tooling only | Delete the config and simulator |
| 4. `src/` restructure | Low | Diff validates output | `git revert` |
| 5. Core types | Low | Types are stripped at compile | `git revert` |
| LSP plugin | None | Agent tooling only, no code changes | `/plugin disable` |
| 6. Remaining types | Low | Incremental, per-module | `git revert` |
| 7. Test infra | None | Additive, no production impact | Delete test config |

The key insight: **Phases 4-6 are mechanically safe because `--no-bundle` just strips types.** If the diff is clean, runtime behavior is identical. Phase 2 deserves the most caution because it changes the deployment mechanism.

## Files by Priority

High (convert first — most dependency surface):
- `shared/core/ServiceContainer.js`
- `modules/cp/core/DependencyProvider.js`
- `modules/cp/core/ContentPipeline.js`
- `modules/cp/managers/BaseManager.js`
- `modules/bvr/core/BVR.js`, `modules/bvr/core/Team.js` (the dependencies every BVR class receives)

Medium (significant logic, benefit from types):
- `shared/libraries/ulysses-v2.js` (2 classes)
- `shared/libraries/DraftsUI.js`
- `shared/libraries/nocodb.js` (4 classes)
- `modules/cp/documents/*.js` (5 files, polymorphic)
- `modules/cp/managers/*.js` (5 files, inheritance)

Low (simple or standalone):
- `modules/bvr/` (sports module, less complex DI)
- `Library/Actions/` (thin entry points)
- `shared/libraries/bear.js`, `kutt.js`, `PushoverAlert.js`

Skip:
- `Library/Scripts/vendor/` (third-party, leave as `.js`)

## Resolved Questions

1. **Bun bundler output format**: YES — `bun build --no-bundle` transpiles individual `.ts` files to `.js` without bundling. Output preserves the existing global-scope pattern. No custom transform needed.
2. **IIFE / globalNames**: NOT NEEDED for Strategy A. IIFE exists in Bun but `globalNames` is unimplemented. Only needed if we pursue per-action bundling (Strategy B) in the future.
3. **Airtable conflict**: Exclude the official declaration (2026-10-16).
   `scripts/update-drafts-types.ts` downloads upstream `drafts.d.ts` and replaces its
   `declare class Airtable` with a `PATCHED(drafts-scripts)` marker. The project class
   keeps its name, which is what runs in Drafts, since it shadows the built-in.
   Re-running the script after an upstream refresh re-applies the patch. It fails
   loudly if the declaration has moved. See `types/README.md`.
   Production has since moved to NocoDB, so `airtable-v2.js` is legacy. The patch is
   still the simplest resolution. The class stays loadable, and no source changes.
4. **Watch design**: Design A, the long-lived watcher, using `fs.watch` with a per-path
   debounce and no new dependency (2026-10-16). See the Phase 2 validation record.

### Verification pass, Bun 1.4.2 (2026-09-08)

The research above was done on Bun as of 2026-03. Re-verified against 1.4.2 by transpiling
a sample file written in the project's actual idiom: a `require()` guard, an `interface`,
a class with a private `#field`, and a `static` property.

| Claim | Result |
|-------|--------|
| `--no-bundle` transpiles per file to an outdir | Confirmed |
| `--root` preserves the source directory structure | Confirmed |
| `require()` calls preserved verbatim | Confirmed |
| `typeof X == "undefined"` guards untouched | Confirmed |
| Private `#fields` and `static` pass through | Confirmed |
| No module wrapper or export boilerplate added | Confirmed |
| `.js` files pass through unchanged | Confirmed |
| `js-yaml` works under Bun | Confirmed |
| `Bun.Glob` available for entry point discovery | Confirmed |
| `Bun.build()` still has no watch mode | Confirmed, see Watch Mode Note |

One correction to the original research. Output is functionally identical but not
byte-identical. Bun normalizes formatting, for example emitting `new Map` where the source
has `new Map()`. See Validation Strategy for what this means for the Phase 4 gate.

### Bun 1.4 items checked against this codebase (2026-09-08)

Bun 1.4 shipped several changes that look relevant on paper. Each was checked against the
actual repo rather than taken as a general warning.

| 1.4 change | Applies here? |
|------------|---------------|
| Bun does not typecheck TypeScript, only strips types | **Yes.** Adds a required step, see below |
| `--no-bundle` plus `--outdir` now errors on two inputs mapping to one output path | No. 99 non-vendor JS files, zero basename collisions, zero relative-path collisions |
| YAML `yes`/`no`/`on`/`off` parse as strings, not booleans | No. See below |
| `.xml` files now parsed by a default loader instead of returning a path | No. Zero `.xml` files in the repo |
| `globalNames` for IIFE output | Still unimplemented, Strategy B stays parked. See below |

#### Bun does not typecheck

Bun strips type annotations without checking them. A file containing
`const x: number = "not a number"` transpiles and runs with exit code 0. Whatever replaces
Gulp needs an explicit `tsc --noEmit` step. This is not optional and is not covered by
Phase 1's `tsconfig.json`, which only makes the editor and a manual `tsc` run useful.

#### The YAML boolean change does not affect this project

`Library/Data/bvr/ui.yaml` does use bare `yes` and `no` as values, so this looked like a
live trap. It is not one. The project is on js-yaml 4.1.1, which already uses the YAML 1.2
core schema where only `true` and `false` are booleans. Both parsers were run against the
file and both produce the strings `"yes"` and `"no"`.

Recorded here so a future session does not "fix" values that are already correct. The change
would only matter to a project on js-yaml 3.x, which follows YAML 1.1.

#### `globalNames` is still blocked

The doc above cites oven-sh/bun#9685, which was closed as a duplicate of oven-sh/bun#2531.
That issue is still open, unassigned, with no PR, filed April 2023. `bun build --help` on
1.4.2 confirms `--format=iife` exists with no accompanying global-name flag. Strategy B
stays parked.

#### `Bun.$` handles the iCloud path

`Bun.$` auto-quotes interpolated string and array values, so the destination path with
spaces (`~/Library/Mobile Documents/iCloud~com~agiletortoise~Drafts5/Documents`) needs no
manual escaping. Build the path in JavaScript with `os.homedir()` plus literal segments and
interpolate the result. Do not write the tilde into the template literal, since `~`
expansion is a shell feature that `Bun.$` may not replicate.

Bun 1.4 also made glob metacharacters inside interpolated values always literal, so paths
containing `[` or `*` will not accidentally glob.

`Bun.$` is the right tool for shelling out to `op inject` and `rsync`. It does not replace
rsync itself. Keep using rsync for the tree mirroring rather than reimplementing its diffing
in JavaScript.

## Open Questions

1. **Drafts `require()` in TypeScript**: How to represent the `typeof X == "undefined"` guard pattern in TS source? Options:
   - Use standard `import` and have the build emit `require()` calls (needs custom transform or plugin)
   - Keep `require()` in TS source with `declare function require()` from `drafts.d.ts` (simplest, no build transform needed)
   - The `--no-bundle` flag preserves `require()` calls as-is, so option 2 works today
2. **Test runner dual-mode**: Can tests share code between Bun runner (CI/dev) and Drafts runner (integration)? The Drafts MCP server may bridge this.
3. **iCloud sync timing**: Does adding a transpile step introduce noticeable latency in the watch/dev workflow? Bun is fast, but worth measuring.
4. **Source directory layout**: Resolved 2026-12-04. Option B, a separate `src/` tree, for `Scripts` and `Actions`.
5. **`Library/Data` ownership**: Resolved 2026-12-04. `Library/Data` stays tracked source; only `Library/Scripts` and `Library/Actions` are build output. The four tracked JSON files were deleted with the legacy code.

## Source Directory Layout

### Option A: In-place

`.ts` files live in `Library/Scripts/`, transpile to `.js` alongside them.

```
Library/
  Scripts/
    shared/core/ServiceContainer.ts   (source)
    shared/core/ServiceContainer.js   (transpiled output)
  Actions/
    cp/add-draft-to-pipeline.ts
    cp/add-draft-to-pipeline.js
```

- Simplest migration: just rename `.js` -> `.ts` in place
- Add `--exclude='*.ts'` to rsync so Drafts never sees TypeScript files
- Muddies source vs output — git tracks both, easy to accidentally edit `.js`
- `.gitignore` would need to ignore `*.js` in `Library/Scripts/` but not vendor files

### Option B: Separate `src/` tree (preferred)

`.ts` source lives in `src/`, Bun transpiles into `Library/`, only `.js` gets synced.

```
src/
  Scripts/
    shared/core/ServiceContainer.ts
    modules/cp/core/ContentPipeline.ts
  Actions/
    cp/add-draft-to-pipeline.ts
  Tests/
    unit/cp/text-utilities-test.ts
    fixtures/assertions.ts
Library/                              (build output, .gitignored)
  Scripts/
    shared/core/ServiceContainer.js
    modules/cp/core/ContentPipeline.js
  Actions/
    cp/add-draft-to-pipeline.js
  Tests/
    ...
  Data/                               (not compiled, copied as-is)
  Templates/                          (not compiled, copied as-is)
  Themes/                             (not compiled, copied as-is)
  Scripts/vendor/                     (not compiled, copied as-is)
```

- Clean separation: `src/` is source of truth, `Library/` is build artifact
- `Library/` can be `.gitignored` (or at least `Library/Scripts/` and `Library/Actions/`)
- Non-JS assets (Data, Templates, Themes, vendor) are copied into `Library/` by the build
- Aligns with replacing Gulp — the Bun build script owns the entire `src/ -> Library/ -> iCloud` pipeline
- Mirrors existing `Library/` structure so the mental model stays the same

#### Blocker: not everything under `Library/Data` is a build artifact

Option B assumes `Library/` can be gitignored because the build regenerates it. That holds
for `Scripts/`, `Actions/`, and most of `Data/`, but not all of it. Seven JSON files under
`Library/Data` have no `.yaml` source and are not build output (audited 2026-09-08).

Hand maintained, git tracked, no YAML source:

| File | Notes |
|------|-------|
| `Data/bases.json` | Airtable base IDs, read by `shared/libraries/airtable-v2.js` |
| `Data/destinations.json` | Distinct from the generated `Data/cp/destinations.json` |
| `Data/aubidle-testData-1.json` | Test fixture |
| `Data/aubidle-testData-2.json` | Test fixture |

Written by Drafts at runtime, untracked, pulled back from iCloud by the `copyJSONData` step:

| File | Notes |
|------|-------|
| `Data/bvr/records.json` | Sports records |
| `Data/bvr/practicePlans.json` | Practice plan state |
| `Data/cp/recentRecords.json` | Content Pipeline record cache |

Gitignoring `Library/` would lose the first group and break the round trip for the second.
The build cannot simply own the whole directory.

**Before Phase 4 (noted 2026-10-16):** the four tracked files above need a source
location outside build output. Today they are force-added past the `**/Data/**/*.json`
ignore rule. If `Library/` becomes build output, they must move somewhere the build
copies from, or the selective-gitignore option below must be chosen. Phase 2 does not
change this. The Bun pipeline pulls, generates, and pushes exactly the files Gulp did.

Options to resolve before committing to Option B:

1. Move the four tracked files into `src/Data/` and have the build copy them, the same way
   `Templates/`, `Themes/`, and `vendor/` are handled. Keep the three runtime files flowing
   iCloud to local, and make sure the build never overwrites them.
2. Gitignore selectively. Ignore `Library/Scripts/` and `Library/Actions/` only, and leave
   `Library/Data/` tracked as it is today.

Option 2 is the smaller change and preserves current behavior. Option 1 is cleaner but
needs care so that a build does not clobber runtime state that only exists in iCloud.

### Validation Strategy

Before trusting the new pipeline, **diff the transpiled output against the original**:

```bash
# After initial setup, transpile src/ -> Library/
bun build src/**/*.ts --no-bundle --outdir Library/

# Diff against the original JS (committed in git before migration)
diff -rq Library/Scripts/ Library-original/Scripts/ --exclude='vendor'
```

The diff will not be empty. Bun normalizes formatting, so expect cosmetic differences such
as `new Map()` becoming `new Map`. The gate is functional equivalence, not byte equality.
Review the diff for semantic changes and ignore formatting noise. Consider running both
sides through Prettier first to reduce the noise to zero.

If the transpiled `.js` output is functionally identical to the hand-written `.js` (ignoring whitespace/formatting), the migration is safe without needing to run every action in Drafts. Key things to verify in the diff:
- `require()` paths are preserved (not transformed to `import`)
- `typeof X == "undefined"` guards are untouched
- Private `#fields` and `static` properties pass through unchanged
- Class definitions and method signatures are identical minus type annotations
- No unexpected module wrapper or export boilerplate added

This diff-based validation is the primary safety net. The Drafts MCP server can be used for spot-checking specific actions after, but a clean diff means the runtime behavior is unchanged.
