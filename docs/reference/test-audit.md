# Test Audit

The first step of Phase 7 in the [TypeScript migration](typescript-migration.md). It judges every test under `Library/Tests/` by four questions: does a flow already cover it, does it test the code or a fake, could it fail for a real reason, and can it run. It is written for the owner, who decides what gets deleted. Nothing in the repo was changed to make it.

The audit ran at `4a5300f` on 2026-12-05. `8f6be59` landed during it and added lines to `unit/cp/document-failures-test.js` and `unit/cp/load-failure-test.js`. It changes no verdict, and no line range below falls after its additions. Line numbers are as of `4a5300f`.

**How verdicts were reached.** "Read" means by reading the test, the code under test and the flow recordings. "Mutated" means a source line was changed in a scratch copy made with `git archive`, the suite was run, and the result is given. 69 mutations ran in all, each reverted. A "stubbed run" means a "needs Drafts" test was run in a scratch copy with a fake `app` and `Workspace`, to see what it does once past its first Drafts global. Settings for those runs were built from `cp/settings.yaml.tpl` and the tracked test YAML, never from rendered settings.

## 1. Summary

| | Files | Lines | Assertion calls | Baselined type errors |
|---|---|---|---|---|
| `unit/` | 60 | 10,275 | 2,211 | 154 |
| `integration/` | 5 | 1,527 | 247 | 140 |
| `flows/` | 16 | 842 | 139, plus 18 recordings (408 lines) | 0 |
| Fixture builders (`fixtures/*.js`) | 7 | 1,268 | | 0 |
| Fixture data (`fixtures/**` JSON and Markdown) | 34 | 1,119 | | |
| `scripts/**/*.test.ts` (`bun run test:scripts`) | 18 | 3,052 | 308 tests, 637 `expect()` | not baselined |

"Assertion calls" counts `test.assert*(` and `assertRecordedFlow(` call sites, so a loop counts once.

**What runs.**

- `bun run test` (unit and flows, 76 files): 74 pass, 2 report "needs Drafts" (`unit/cp/destinations-test.js`, `unit/cp/document-factory-test.js`).
- `bun run test --all` (81 files): 74 pass, 7 report "needs Drafts": the two above and all five `integration/cp/` files.
- Only in Drafts: those 7 files, 2,012 lines and 143 baselined errors. They have actions in the Content Pipeline "Tests" group in Drafts (Unit: Destinations Tests, Statuses Test, Text Utilities, Document Factory; Integration: the five files).
- `bun run test:scripts`: 308 pass, 0 fail.
- In a fresh clone, with no rendered data, `bun run test --all` fails 10 files. Nine CP test files read `Library/Data/tests/cp-test-data.json`, which only exists after `bun run sync`, and six of them also read the real, rendered `cp/settings.json` (section 2, "Needs a way to run").

**Headline findings.**

- **The seven "needs Drafts" tests never reach an assertion under Bun, and four of them are broken.** Each builds a `ContentPipeline`, whose constructor calls `DraftsRuntime.loadWorkspace`, which reads `app`. In a stubbed run, `pipeline-workflow-test.js` and `ulysses-document-lifecycle-test.js` crash on the `instanceof UlyssesSheet` check that `MockUlysses` no longer passes, `recent-records-test.js` fails because it deletes by `recordID` while `delete()` has matched on `docID` since 2026-11-15, and `drafts-document-lifecycle-test.js` stops at `Draft`. `convert-draft-to-sheet-test.js` asserts `test.assert(true)` and then stops at `new Draft()`. The "needs Drafts" label hides all of this.
- **Most unit tests earn their place.** In BVR the flows caught 3 of 13 mutations aimed at unit-tested logic, all on the main happy path. The unit tests caught the other 10. Across all areas, about 35 of the 60 unit files are kept as they are, and most deletions are sections that repeat a recording.
- **About 2,950 lines can go, roughly 23% of the test code.** About 1,700 by deletion (six files and nineteen sections) and about 1,240 by rewriting nine files into smaller, runnable ones, plus about 460 lines of fixtures they alone use. That clears about 158 of the 294 baselined test errors, all 140 integration errors among them.
- **Shared typed fakes would clear most of what is left.** One recording UI fake that implements `UIService` replaces eight hand-written `makeUI()` copies in `unit/nr/` and clears about 57 errors. Typed BVR helpers and a typed editor fake clear about 23 more. After every round about 45 test errors would remain, all test-side narrowing or literals.
- **Some tests cannot fail.** The season record tally cannot tell losses from draws (both the unit test and the record-score flow survived swapping them). `practice-plan-week-test.js` tests a date parser defined inside the test. `text-utilities-test.js` tests `capitalizeTags`, which no production code calls. `destinations-test.js` passes because `MockFileSystem` adds the lowercase keys the code is supposed to produce. `whats-for-lunch-test.js`'s weekend case and `new-email-test.js`'s template check pass whatever the code does.
- **The Content Pipeline's Convert Draft has no working test.** The only test of it (`convert-draft-to-sheet-test.js`) redoes the conversion by hand inside the test and never calls `PipelineManager.convertDraft`. No flow converts successfully, and `UlyssesDoc.save`'s keywords and notes fail nothing when broken.
- **Test-only code ships in production.** `DocumentFactory.ts:4` requires `TestDocument.ts` in every Content Pipeline run, for a `TestID` document type that only the dead `document-factory-test.js` uses (3 baselined source errors). `TestFS.ts` is loaded only by `convert-draft-to-sheet-test.js`.
- **The test docs teach the pattern this audit deletes.** `docs/reference/testing.md`, `docs/Testing-Guide.md`, `docs/explanation/test-migration.md` and `.claude/prompts/testing-guide.md` (1,291 lines) still describe mock-heavy integration tests, `MIGRATION_PLAN.md`, `_archived/` and wrapper actions in `Library/Scripts/cp/tests/`, none of which exist. An agent that reads them will write more of what is being removed.

## 2. Recommendations by action

Errors are the file's baselined type errors, or for a section the ones on its lines.

### Delete

Whole files:

| File | Lines | Errors | Reason | Verified |
|---|---|---|---|---|
| `unit/shared/mockui-test.js` | 279 | 0 | Tests the `MockUI` fixture, which no production code loads, and pins an API that has drifted from `DraftsUI` (`displayPrompt`, an object passed to `displayErrorMessage`). What other tests rely on is exercised by about 15 BVR and CP tests | Mutated: `show()` always true failed 6 other unit tests; removing the partial-title match and the `fieldValues` fallbacks failed only this file or nothing |
| `unit/cp/statuses-test.js` | 149 | 0 | The status-list asserts read the fixture back. The menu it builds is in `update-status.events` line 7 and the title-cased pick in `add-draft-to-pipeline.events` line 11 | Mutated: `slice(index + 1)` to `slice(index)` failed this file and the update-status flow |
| `unit/cp/text-utilities-test.js` | 77 | 2 | Tests only `capitalizeTags`, which production never calls. Replace with slug tests (section 4) | Mutated: `capitalizeTags` returning its input failed only this file |
| `integration/cp/convert-draft-to-sheet-test.js` | 165 | 27 | Re-implements the conversion in the test, never calls `convertDraft`, and stops at `new Draft()` after `test.assert(true)`. Replace with a Convert Draft flow (section 4) | Read, and a stubbed run |
| `integration/cp/drafts-document-lifecycle-test.js` | 304 | 52 | Lines 53-302 sit behind `if (newDraft.workingDraft)` guards that skip silently. What is real is covered: tags and archive in `add-draft-to-pipeline.events` 16-17 and 27, title and slug in 24-25, missing draft in `pipeline-fields-test.js`, delete order in `document-delete-test.js` | Read, and a stubbed run (stops at `Draft`) |
| `integration/cp/pipeline-workflow-test.js` | 397 | 23 | The draft steps are covered by the add-draft and update-status flows, the sheet steps assert only what `MockUlysses` was told and now crash, and the rest are setter round-trips | Stubbed run: crashes at line 225 |
| **Total** | **1,371** | **104** | | |

Sections that repeat a flow or another test:

| File, lines | Lines | Errors | Reason | Verified |
|---|---|---|---|---|
| `unit/bvr/edit-game-test.js` 371-379 | 9 | 0 | Record Game Score: the record-score flow asserts the same tally, row and saved game | Mutated: fetching the record with `Draft.find` failed the flow |
| `unit/bvr/edit-game-test.js` 452-459 | 8 | 0 | The record-score flow runs with the season record open and asserts `sim.unverified` is empty | Mutated: same change failed these and 4 flow asserts |
| `unit/bvr/team-actions-test.js` 86-87, 112-117, 166 | 9 | 0 | `level_ms` and `level_us` tags, also asserted in `team-config-test.js` 327-333 | Mutated: a fixed level tag failed both files |
| `unit/bvr/team-actions-test.js` 174-189 | 16 | 0 | Record Score's listed game: `record-score.events` line 6, the flow's saved opponent, and `game-calendar-test.js` | Mutated: ignoring `picked.game` failed this and the flow |
| `unit/bvr/team-actions-test.js` 319-326 | 8 | 0 | Practice plan template: the practice-plan-create flow | Mutated: dropping the team-id prefix failed this and 5 flow asserts |
| `unit/bvr/team-actions-test.js` 328-337 | 10 | 0 | Attendance open-draft lookup: `drafts-runtime-test.js` and the attendance flow | Mutated: `Draft.find` direct failed the attendance flow |
| `unit/bvr/attendance-form-test.js` 185-210 | 26 | 0 | Prefilled URL, unexcused prompt, submitted mark, queue order and shortcut content are all in `attendance.events` and its asserts | Mutated: shortcut content set to the team id failed this and the flow |
| `unit/bvr/practice-plan-week-test.js` 113-138 | 26 | 0 | `parseLocalDate` is defined in the test, and the rest repeats inputs from lines 67-89 | Read: no source change can fail line 122 |
| `unit/bvr/team-email-test.js` 75-95, except 86-87 | 19 | 0 | To, CC, subject, archived and tagged repeat the email-team and cancel-game flows. Line 89 reads a stale `email` | Read |
| `unit/bvr/practice-plan-todos-test.js` 53-62 | 10 | 0 | The attendance and practice-plan-load recordings already show a labeled and an unlabeled group (events 33-37) | Read |
| `unit/bvr/season-storage-test.js` 249-252 | 4 | 0 | Same `weekNumber` cases as `practice-plan-week-test.js` | Read |
| `unit/cp/load-failure-test.js` 78-134 | 57 | 0 | Picker cancels repeat the add-draft and welcome flows' cancel sections; "Convert Draft, declining" repeats the welcome flow's | Mutated: removing the status-cancel return failed this and both flows |
| `unit/nr/fastmail-sender-test.js` 71-78 | 8 | 1 | Repeats `send-to-fastmail.events` 2-4 and 41-48 | Read |
| `unit/nr/gmail-sender-test.js` 55-67, 94-97 | 17 | 3 | Repeat `send-to-gmail.events` 2-25 and `email-draft-test.js` | Read |
| `unit/shared/drafts-ui-test.js` 46-54 | 9 | 0 | Pins the owner's Things area list in `nr-settings.yaml`, not code (see open question 1) | Read |
| `unit/shared/drafts-ui-test.js` 110-134 | 25 | 0 | `debugLog` and `logError` console wiring | Read |
| `unit/shared/drafts-ui-test.js` 169-181 | 13 | 0 | Error copy and cancel: `welcome-unknown-step.events` 8-11 and `get-url-database-error.events` 5-7 | Mutated: both changes failed the welcome and get-url flows |
| `unit/shared/fastmail-test.js` 48-87 | 40 | 0 | The happy path repeats `send-to-fastmail.events` 5-68, and the 401 the unauthorized recording | Read |
| `unit/shared/gmail-test.js` 62-82 | 21 | 0 | The basic POST repeats `send-to-gmail.events` 6-20 | Read |
| **Total** | **335** | **4** | | |

### Rewrite or merge

| File (section) | Lines | Errors | Into what, and why | Verified |
|---|---|---|---|---|
| `integration/cp/recent-records-test.js` | 322 | 4 | Into `unit/cp/recent-records-match-test.js`, building `RecentRecords` directly (it needs no Drafts global). Keep saved fields with the lowercased Destination, newest first, no duplicates, the 15-entry cap, missing title, `delete(undefined)`, out-of-range `selectByIndex`. Drop 220-268 and 299-320 (already in the match test) and the mock-only 270-297 | Mutated: cap 15 to 16 and dropping the lowercase each failed only this file in a stubbed run; nothing in the default run catches either |
| `integration/cp/ulysses-document-lifecycle-test.js` | 339 | 34 | Into a Bun unit test of `UlyssesDoc`, using the `ulyssesWith` fake from `document-failures-test.js` changed to return real `UlyssesSheet` objects. Keep the save keywords, `attachDefaultNotes` links, the keyword swap, `inPipeline`, the second save, and the record setter | Mutated: dropping the destination from the save keywords failed nothing anywhere |
| `unit/cp/destinations-test.js` | 220 | 0 | Build `Destinations` from `cp/destinations.yaml` with `loadRepoYAML`, not `MockFileSystem`. Keep the case-insensitive convert check, the name lookup miss and title-case fallback, and `select()` index mapping. Drop `lookupAction` and `getInfoFromKey`, which nothing calls | Mutated: removing `.toLowerCase()` in `Destinations.ts:92` failed nothing, because the mock supplies lowercase keys |
| `unit/cp/document-factory-test.js` | 265 | 3 | Into `document-failures-test.js`, which already builds `DocumentFactory` directly. Keep case-insensitive `create()`. Drop the `TestID` section and the error sections 92-111 and 167-174, which only call `test.info` | Mutated: removing `toLowerCase` in `create()` failed only a stubbed run |
| `unit/cp/settings-test.js` | 29 | 3 | Same assertions, reading `fixtures/cp/sim/settings.json` and `tables.json` through a stub `FileManager`, as `template-cancel-test.js` does. It now reads the real rendered settings and fails in a fresh clone | Ran in scratch: fails without rendered files |
| `unit/shared/servicecontainer-test.js` | 322 | 3 | To about 50 lines. Production calls only `getInstance`, `register`, `has` and `get`. Keep lazy singleton caching (43-63), re-register clearing the cache (87-98) and unregistered `get` throwing (135-137). Drop the rest | Mutated: no singleton caching failed only this file (no flow noticed); re-register keeping the old instance failed this and 3 BVR tests |
| `unit/shared/workspace-guard-test.js` | 174 | 3 | Pins pre-refactor behavior from 2026-10-21. The BVR section (124-149) repeats `attendance.events` 2 and 29, the morning pages one (165-172) `morning-pages.events` 2 and 11. Keep a direct `DraftsRuntime.loadWorkspace` test and the CP, Template and DraftsDocument cases | Mutated: removing the "already showing" check failed this and the attendance flow |
| `unit/shared/drafts-runtime-test.js` | 82 | 0 | Into `scripts/lib/simulator/drafts-runtime.test.ts`, which covers cancel, fail and missing actions in real runs. Only the no-message log line (70-74) is unique | Mutated: queueing after a cancel failed both files |
| `unit/bvr/practice-plan-week-test.js` 1-111, 140-148 | 124 | 0 | Into `practice-plan-schedule-test.js`. The Saturday, Sunday, non-Monday and year-boundary cases are real; the `getISOMonday` and `getCurrentWeek` aliases are leftovers | Mutated: dropping `\|\| 7` failed 3 asserts here and 2 in season-storage |
| **Total** | **1,877** | **50** | Expected to end near 640 lines | |

Moves and small rewrites inside kept files (no change in size):

| File, lines | Change | Verified |
|---|---|---|
| `unit/bvr/edit-game-test.js` 103-158 | Add a tally case with different loss and draw counts (3-2-1). Every current case has as many losses as draws | Mutated: swapping Loss and Draw in `tally()` passed this file and the record-score flow |
| `unit/bvr/edit-game-test.js` 19-101 | Move to `unit/shared/markdown-sections-test.js`: the only tests of `transplant`, `replaceBody` and `replaceTitle` | Read |
| `unit/bvr/season-storage-test.js` 926-1017 | Move to `team-actions-test.js`: they test `Team`, not storage (3 baselined errors move with them) | Mutated: `attendanceDraftID` ignoring the season failed only this file |
| `unit/bvr/season-storage-test.js` 253-254 | Move to `practice-plan-week-test.js` (or its merged home) | Read |
| `unit/nr/things-parser-test.js` 50-100, 160-164 | Move to a new `unit/shared/mustache-prompt-test.js`: the only tests of `MustachePrompt` | Mutated: adding `reveal` to `send()` failed only this file |
| `unit/nr/query-letter-test.js` 280-291 | Move to a CP test: the only test of `Template.flag` | Mutated: renaming `flag` failed this file |
| `unit/nr/whats-for-lunch-test.js` 62-64 | Add a Saturday entry to the fixture menu so the weekend check matters | Mutated: `isWeekend` always false still passed |
| `unit/nr/new-email-test.js` 132-139 | Read the real `new-email.mustache` instead of a hand-written copy | Mutated: `Subject:` to `Topic:` in the template failed nothing |
| `unit/nr/fastmail-sender-test.js` 193-210 | Fold into the send-to-fastmail flow's asserts (events 33-38, 69) | Read |
| `unit/bvr/team-config-test.js` | Add a case for `key: null` in `TeamConfig.merge` once open question 3 is answered | Mutated: `=== undefined` to `== undefined` survived |

### Keep as is

| File | Lines | Errors | Reason | Verified |
|---|---|---|---|---|
| `unit/bvr/season-storage-test.js` (rest) | 992 | 1 | Store logic, `updateWith` replacing a game, Start New Season, form links, Edit Season, recipients, date regressions. No flow reaches these | Mutated: `isActiveOn` `>=` to `>` failed |
| `unit/bvr/edit-game-test.js` (rest) | 504 | 1 | The only coverage of `GameEditor`, report highlights and comments, and the 2026-12-05 game report messages | Read |
| `unit/bvr/team-actions-test.js` (rest) | 423 | 1 | Template tags, Things projects, Game Day Tasks, Update Roster, Insert Player Name, Bus Ride Home, roster date line | Mutated: dropping the Things queue and a case-sensitive date-line regex each failed |
| `unit/bvr/team-config-test.js` | 377 | 10 | Settings merging, coach tags, recipients, staff parsing. 8 errors clear by adding `title` to the `forms` fixture at 28-31 | Mutated: level tag failed |
| `unit/bvr/attendance-form-test.js` (rest) | 310 | 1 | Form data, the all-present, No, cancel, dry run, MS text and missing-shortcut paths, and the 12-05 regression | Mutated: two changes failed only this file, a third failed it and the flow |
| `unit/bvr/coaching-document-test.js` | 98 | 0 | Link edge cases and `placeLinks` (Clean Up Coaching Document has no flow). Lines 21-25 repeat the plan flow | Mutated: trim removal failed 7 asserts |
| `unit/bvr/form-link-test.js` | 80 | 0 | Term parsing and validation; flows read one link | Read |
| `unit/bvr/game-calendar-test.js` | 85 | 1 | `upcoming`, `unreported` and `pick` edge cases | Mutated: failed 2 asserts, no flow |
| `unit/bvr/game-cancellation-test.js` | 82 | 1 | Day wording, two coaches, Pick a Date, no game, no calendar. Line 80 accepts any error | Read |
| `unit/bvr/messages-test.js` | 111 | 0 | Text name joining, tag filter, email format, refusals. No flow sends | Mutated: failed only this file |
| `unit/bvr/practice-plan-schedule-test.js` | 90 | 0 | Notes, ordering, multi-day and midnight events, week 0, W10 sort | Mutated: failed this file, no flow |
| `unit/bvr/practice-plan-todos-test.js` (rest) | 54 | 0 | Subtasks, empty tasks, missing section | Mutated: failed 2 asserts, flows passed |
| `unit/bvr/team-email-list-test.js` | 64 | 0 | Messy lists, dedupe, invalid addresses | Mutated: failed this and team-email-test, flows passed |
| `unit/bvr/team-email-test.js` (rest) | 130 | 1 | Unknown initials, malformed lists, blank subject, first-run list, Clean Team Emails | Mutated: failed (as a crash, not an assertion) |
| `unit/bvr/weekly-schedule-test.js` | 202 | 1 | Everything the one-week flow does not reach | Mutated: last-week window removal failed 3 asserts, flow passed |
| `unit/bvr/year-count-test.js` | 27 | 0 | Ordinals and leap-day dates | Read |
| `unit/cp/document-delete-test.js` | 85 | 1 | Delete order and its stops; no flow deletes | Mutated: skipping the confirm failed only this file |
| `unit/cp/document-failures-test.js` | 261 | 0 | 12-05 regressions | Mutated: two changes failed it |
| `unit/cp/load-failure-test.js` (rest) | 146 | 0 | Load and database errors | Mutated |
| `unit/cp/markdown-xl-test.js` | 45 | 0 | Pure regex; Send to Ulysses has no flow | Read |
| `unit/cp/pipeline-add-test.js` | 58 | 1 | The restore-tags branch | Mutated: failed only this file |
| `unit/cp/pipeline-fields-test.js` | 72 | 0 | 12-05 regression; only guard of `#draftNotFound` | Mutated: failed only this file |
| `unit/cp/recent-records-match-test.js` | 88 | 0 | Old ID formats and empty entries | Read |
| `unit/cp/template-cancel-test.js` | 119 | 0 | 12-05 regression; Beyond the Book has no flow | Read |
| `unit/nr/bear-sender-test.js` | 113 | 0 | Only test of `BearSender` | Mutated: failed |
| `unit/nr/bold-list-items-test.js` | 82 | 0 | Line matching with recent fixes | Read |
| `unit/nr/email-draft-test.js` | 148 | 0 | Field, recipient and CC parsing, shared with BVR | Mutated: failed with the flow |
| `unit/nr/fastmail-sender-test.js` (rest) | 204 | 14 | Subject, signature and error paths the flow does not reach | Mutated: subject from title failed only this file |
| `unit/nr/gmail-sender-test.js` (rest) | 107 | 5 | Mac and iOS paths, missing fields | Mutated: iOS URL unconditional failed only this file |
| `unit/nr/lunch-reminders-test.js` | 92 | 2 | Date logic, New Year wrap | Mutated: failed |
| `unit/nr/new-email-test.js` (rest) | 133 | 1 | Real parsing | Read |
| `unit/nr/query-letter-test.js` | 292 | 20 | Label parsing, slugs, source lookup, 12-05 regression | Mutated: failed |
| `unit/nr/short-links-test.js` | 632 | 37 | No flow runs a Kutt action. Every section has real logic: requests, errors, URL helpers, cache, sync, the four actions, the `</script>` guard | Mutated: flipping `<=` in `#remember` failed |
| `unit/nr/things-parser-test.js` (rest) | 194 | 15 | Parsing; the morning-pages flow only sends a blank section | Mutated: failed |
| `unit/nr/things-tags-test.js` | 120 | 3 | Tag builders and round trip; things-insert flow only cancels | Read |
| `unit/nr/whats-for-lunch-test.js` (rest) | 66 | 1 | Menu choice | Mutated |
| `unit/shared/action-menu-test.js` | 28 | 0 | Missing actions left out with one warning | Read |
| `unit/shared/bear-note-test.js` | 70 | 1 | Reply parsing | Read |
| `unit/shared/bear-test.js` | 67 | 0 | Credentials and URL encoding | Read |
| `unit/shared/critic-markup-test.js` | 224 | 0 | Fiddly offsets, recent fixes | Read |
| `unit/shared/drafts-ui-test.js` (rest) | 144 | 0 | `showPages`, `insertAtCursor` and line helpers, debug dialog | Mutated: `insertAtCursor` with no space failed only this file |
| `unit/shared/fastmail-test.js` (rest) | 88 | 2 | Error branches (12-05) and omitted HTML and CC | Read |
| `unit/shared/gmail-test.js` (rest) | 111 | 0 | Escaping, CC warning, errors | Read |
| `unit/shared/language-model-test.js` | 131 | 3 | Apple provider and failures | Mutated: `max_tokens` check failed only this file |
| `unit/shared/line-mover-test.js` | 130 | 3 | Growing-selection regression | Read |
| `unit/shared/markdown-emphasis-test.js` | 144 | 1 | Pure logic | Read |
| `unit/shared/markdown-sections-test.js` | 29 | 0 | Small and direct | Mutated: failed with 3 BVR tests and a flow |
| `unit/shared/nocodb-test.js` | 55 | 0 | 12-05 regression the update-status flow misses | Mutated: only this file failed |
| `unit/shared/select-around-test.js` | 63 | 1 | Pure logic | Read |
| `unit/shared/ulysses-test.js` | 72 | 0 | 12-02 and 12-05 regressions | Mutated: only this file failed |
| `flows/` (all 16) | 842 | 0 | The reference everything else is judged against | Mutated: success messages shown as info failed 5 flows and no unit test |
| `scripts/**/*.test.ts` (18) | 3,052 | | Test the tooling itself. Not audited section by section. `bvr-team-file.test.ts` may overlap the `TeamFileStore` section of `season-storage-test.js` (unverified) | Read, briefly |

### Needs a way to run

Every test that cannot run under Bun is covered above. None earns a simulator path as written: each one either repeats a flow, asserts only a fake, or has fallen behind the code. The table says where each one goes.

| File | Lines | Errors | Stops at | Goes to |
|---|---|---|---|---|
| `integration/cp/convert-draft-to-sheet-test.js` | 165 | 27 | `Draft` | Delete; a Convert Draft flow replaces it |
| `integration/cp/drafts-document-lifecycle-test.js` | 304 | 52 | `app` | Delete |
| `integration/cp/pipeline-workflow-test.js` | 397 | 23 | `app` | Delete |
| `integration/cp/recent-records-test.js` | 322 | 4 | `app`, only because it builds a whole `ContentPipeline` | Bun unit test |
| `integration/cp/ulysses-document-lifecycle-test.js` | 339 | 34 | `app` | Bun unit test |
| `unit/cp/destinations-test.js` | 220 | 0 | `app` | Bun unit test from the YAML |
| `unit/cp/document-factory-test.js` | 265 | 3 | `app` | Merge into `document-failures-test.js` |

The Drafts "Tests" group is how these were meant to run. Eval Draft is the documented probe for single files (`drafts-runtime.md`, "Testing inside Drafts"). Nothing runs either automatically, and the stubbed runs suggest four of the integration actions would fail in Drafts today. That was not checked in the app. After these changes the Content Pipeline "Tests" group's Unit and Integration actions have nothing to run (open question 2).

Rendered data each file needs today, and none needs after round 2:

| Needs | Files |
|---|---|
| `Library/Data/tests/cp-test-data.json` (from the tracked `cp-test-data.yaml`, via `fixtures/testData.js`) | `statuses`, `text-utilities`, `destinations`, `document-factory`, all 5 integration |
| The real `Library/Data/cp/settings.json` | `settings-test.js` directly; `destinations`, `document-factory`, `drafts-document-lifecycle`, `pipeline-workflow`, `recent-records` through the `ContentPipeline` constructor |

## 3. Shared fixtures

What exists: `fixtures/mocks.js` (`MockUI`, `MockDatabase`, `MockFileSystem`, `MockUlysses`), `bvr-stubs.js` (`mockBVRUI`, `savable`, `fakeDraft`), the three simulator worlds (`bvr-sim.js`, `cp-sim.js`, `nr-sim.js`) and `testData.js`. The simulator worlds are in good shape and are not part of this.

| Consolidate | Copies today | Into | Errors cleared |
|---|---|---|---|
| A recording UI fake that implements `UIService`: ordered answers, recorded menus, messages and inserted text | `makeUI()` in `short-links:98`, `fastmail-sender:30`, `gmail-sender:37`, `lunch-reminders:61`, `query-letter:87`, `new-email:33`, `whats-for-lunch:26`, `things-parser:39`; and `MockUI`, which lacks `showPages`, `insertAtCursor`, `settings`, `draftLogUUID` and more | One class in `mocks.js` replacing `MockUI` and the eight copies. `createMockUI` as it is would not clear them: it answers by menu title through a Proxy, and the nr tests use ordered answers | About 57 in `unit/nr/`, 1 in `workspace-guard` |
| App messages filtered by type | `attendance-form:276,302`, `team-email:70`, `edit-game:256,489`, `team-actions:68,251`, `season-storage:113,116,619`, `document-delete:47`, `document-failures:38`, `load-failure:64`, `pipeline-fields:14`, `pipeline-add:38` | A method on the UI fake (`ui.messages(type)`) | 0, about 40 lines |
| A typed BVR dependencies builder and season stub | `{ bvr: { ui }, team, tmplSettings }` partials in `game-cancellation:51`, `team-email:67`, `weekly-schedule:114`; season stubs in `season-storage:932-936` and `team-actions:36`; team builders `season-storage` `mockBVR` 50 and `mockTeam` 64-110, `edit-game` setup 183-230, `team-actions` `makeTeam` 45-66 | `bvr-stubs.js`, with `fakeDraft` typed `@returns {Draft}` | About 11, plus 8 from adding `title` to `team-config`'s `forms` fixture |
| Template stubs | `season-storage:21` and 838, `team-email:7`, `team-actions:15` and 300, `edit-game:162`, `new-email:5`, `query-letter:34` | One recording `Template` in `bvr-stubs.js` or `mocks.js` | 0 directly |
| A `ManagerContext` builder | `document-delete:32`, `pipeline-add:28`, `load-failure:51`, `pipeline-fields:47`; dependency fakes in `document-failures:40-64` and `pipeline-fields:16-32` are near copies | A CP fixture | 2 |
| A fake editor | `drafts-ui:58`, `line-mover:113`, `select-around:52` | One typed fake | 4 |
| Drafts service globals: `Credential`, `HTTP` with queued replies, `CallbackURL`, `app` and `context` recorders | `Credential` in 5 shared tests; `HTTP` in `fastmail-test`, `gmail-test`, `nocodb-test`; `context` recorders in `short-links`, `fastmail-sender`, `gmail-sender`, `bear-sender`; `app` and clipboard in 4 shared tests | Reuse the reply-driven fakes in `scripts/lib/simulator/services.ts`, or one fixture file. Assign through `globalThis` | 9 (`query-letter` 7, `fastmail-test` 2) |
| Things fakes | `TJSTodo` in `things-parser:35`, `things-tags:16`, `lunch-reminders:58`; `strftime` in `things-parser:10`, `things-tags:8` | One fixture | Few. The 18 Things errors are mostly narrowing the `TJSProject \| TJSTodo` union, which a shared fake does not fix |
| Calendar fakes and event builders | `game-calendar:10`, `game-cancellation:39`, `team-actions:176`; event and date builders in 4 BVR files | `bvr-stubs.js` | 1 |
| `savable` | `form-link-test:7` copies `bvr-stubs.js:21` | Use the stub | 0 |
| `MockUlysses`, `MockFileSystem`, `testData.js` | Used only by the tests being deleted or rewritten. `MockUlysses` no longer works with `UlyssesSheet`; `MockFileSystem` hides lowercasing. (`MockDatabase` is also used by `document-delete-test.js`, so it stays.) | Delete with them. Use `ulyssesWith` from `document-failures-test.js` and `loadRepoYAML` | Part of the deletions |

A typed set of shared fakes clears about 82 of the baselined errors left after the deletions, plus 9 from assigning globals through `globalThis`. About 45 remain, all test-side: narrowing the Things union (18), one reused `result` in `short-links` (7), settings literals in `query-letter` and `new-email` (13), the `LanguageModel` provider union (3), and a few singles.

## 4. Gaps

Paths with no running test or flow, by what would hurt most if they broke.

| Path | Why it matters | Test or flow that would cover it |
|---|---|---|
| **Covered 2026-12-05 by `flows/cp/convert-draft-flow-test.js`; the run never sleeps.** Convert Draft when it succeeds (`PipelineManager.convertDraft`, `#convertActiveDoc`) and `UlyssesDoc.save` with its keywords and default notes | The main Content Pipeline conversion. Dropping the destination from the keywords failed nothing | A `cp/convert-draft` flow: Welcome, use current draft, Convert Draft, with Ulysses callback replies. `UlyssesDocument.ts` busy-waits in `#sleep` on `Date`, and the simulator clock only moves on callbacks, so any path that sleeps would loop forever in the simulator. A new sheet whose read-back reply has no notes never sleeps, so this flow looks feasible today (read, not run). The Bun unit test of `UlyssesDoc` in section 2 covers the keywords and notes either way |
| **Covered 2026-12-05 by `flows/bvr/submit-game-report-flow-test.js`; the simulator has `Mail`, `Message` and `Shortcut`.** Submit Game Report end to end (`Game.submitReport`: messages, Google Forms, the shortcut, the submitted flag, the season record) | Sends email and texts to parents and coaches. Only slices are unit tested | A `bvr/submit-game-report` flow after record-score. The simulator needs `Mail`, `Message` and a `Shortcut` global first |
| **Covered 2026-12-05 by `flows/bvr/practice-plan-delete-flow-test.js`.** Delete Practice Plan (`PracticePlan.delete`) | Trashes a draft and edits the coaching document and team file | A `bvr/practice-plan-delete` flow |
| `RecentRecords`: the 15-entry cap, newest first, no duplicates, lowercased Destination | Every pipeline action reads and writes it. Mutations to the cap and the lowercase failed nothing in the default run | The rewritten `recent-records-match-test.js` |
| **Covered 2026-12-05 by `flows/cp/update-status-ulysses-flow-test.js`; the simulator advances `DraftsRuntime.sleep()`.** Ulysses-ID actions: Add Sheet to Pipeline, Update Status with Ulysses ID, Sync Status | Ulysses is where finished pieces live | A `cp/update-status-ulysses` flow with callback replies. Changing the status of an existing sheet goes through `#updateKeywords`, which calls `#sleep`, so this flow needs `#sleep` to use something the simulator can advance first |
| **Covered 2026-12-05 by extra runs in the attendance and practice-plan-create flows.** `Attendance.take` when attendance is not ready; `PracticePlan.create` when the plan exists or there is no start date | Weekly attendance and planning | Extra runs in the attendance and practice-plan-create flows |
| **Covered 2026-12-05 in `unit/shared/ulysses-test.js`, except a successful authorize.** `ulysses-v2.ts` reading a sheet and attaching or updating notes | 519 lines, only errors and authorization tested | Unit tests over a `CallbackURL` fake |
| Slugs and titles (`TextUtilities.convertTitleToSlug`, `scrubTitle`, `titleCase`) | Published URLs. Only one slug appears in a recording | Table tests replacing `text-utilities-test.js` |
| **Covered 2026-12-05: a unit test for Archive Notes, flows `bvr/welcome-letter` and `bvr/coaching-clean-up`.** Archive Notes (`Team.archiveNotes`, sends to Bear), Create Welcome Letter, `CoachingDocument.cleanUp` link pruning | Season start and end, once a season each | Unit tests in `team-actions-test.js` and `coaching-document-test.js` |
| **Covered 2026-12-05 by `flows/nr/items-to-pack-flow-test.js`; `adjustDate` is a Drafts global (`types/drafts.d.ts`).** `items-to-pack.js` calls `adjustDate`, which is not defined in `src/` | May be broken in Drafts (unverified whether Drafts provides it) | Check in Drafts first, then a unit test |

Dead or test-only production code found on the way, which can go in the same rounds: `TestDoc` (`TestDocument.ts`, its `require` at `DocumentFactory.ts:4`, the `TestID` case and the `"TestID"` member of `DocIDType` in `cp.d.ts:12`; 3 baselined source errors), `TestFS.ts`, `TextUtilities.capitalizeTags`, `Destinations.lookupAction` and `getInfoFromKey`, and the `ServiceContainer` methods only tests call (`registerInstance`, `unregister`, `getRegisteredServices`, `resetSingletons`, non-singleton mode). `NocoTable.select()` may be unused too (unverified). `DraftsUI.yesNoPrompt` writes `menuItems` into the object it is given, so a caller passing `ui.settings(...)` instead of a copy changes live settings (read, not tested).

## 5. Suggested order of work

Each round is one reviewable change. Line and error drops are estimates from the tables above.

| Round | What it does | Lines | Test errors |
|---|---|---|---|
| 1. Delete | The whole files in "Delete" except `text-utilities-test.js` (replaced in round 2), plus `TestFS.ts`. The nineteen flow-duplicate sections. Re-baseline the type check. The owner removes the matching Drafts test actions by hand | about -1,630 | -106 (294 to 188) |
| 2. Content Pipeline runs under Bun | Rewrite `recent-records`, `destinations`, `document-factory` (merged) and `settings-test` against tracked YAML and fixtures. Replace `text-utilities-test.js` with slug tests. Delete `TestDoc`, `capitalizeTags`, `lookupAction`, `getInfoFromKey`. After this no test reads rendered data and a fresh clone passes | about -580 | -12, plus 3 source errors |
| 3. Ulysses document | Rewrite `ulysses-document-lifecycle-test.js` as a Bun unit test. Delete `MockUlysses`, `MockFileSystem` (`createMockFS`) and `testData.js`, which nothing else uses by then. `MockDatabase` stays for `document-delete-test.js`. `bun run test --all` then has no "needs Drafts" left | about -190, plus about 460 fixture lines | -34 |
| 4. Typed shared fakes | The recording UI fake, BVR builders, `ManagerContext`, editor fake, `globalThis` assignments, the `forms` titles. Replaces eight `makeUI` copies and the message filters | about -250 | about -90 (to about 50) |
| 5. Trim shared tests | `servicecontainer-test.js` to about 50 lines (and the unused container methods), `workspace-guard-test.js`, `drafts-runtime-test.js` merged, `practice-plan-week-test.js` merged, the moves in section 2 | about -500 | -6 |
| 6. Make hollow tests real | The 3-2-1 tally case, the Saturday lunch entry, the real New Email template, the `TeamConfig.merge` null case | about +20 | 0 |
| 7. Gaps | The Convert Draft flow, the Ulysses-ID status flow (after `#sleep` can be advanced), the Submit Game Report flow (after `Mail`, `Message` and `Shortcut` are simulated), Delete Practice Plan, then the rest of section 4 | added | 0 |

Rounds 1 to 3 also update `docs/reference/testing.md` and retire `docs/Testing-Guide.md`, `docs/explanation/test-migration.md` and `.claude/prompts/testing-guide.md`, so agents stop learning the deleted pattern. Phase 7's "Add interfaces for mock classes" becomes round 4, and "Convert test files to TypeScript" starts after it with about 2,950 fewer lines to convert.

## 6. Open questions for the owner

**Decided 2026-12-05: the owner took the default on all four.** Settings-pinning tests move into
the settings check when they guard a shape the code needs and are deleted otherwise; the owner
removes the Content Pipeline Unit and Integration test actions by hand after round 3; a `null`
override in `teams.yaml` keeps the level's default, with a test that says so; the dead production
code goes in the round that deletes its tests.

**Round 1 is done (2026-12-05).** It followed the tables in section 2 with two exceptions. In
`team-actions-test.js` the calendar setup at 174-178 stays, because the kept "Game Day Tasks does
not list games without a score" check needs a scored game on the calendar. In `fastmail-test.js`
the two "omits" checks at 80-83 stay, as the "Keep as is" table already says. Left for later
rounds: the `documentConversion` scenario in `cp-test-data.yaml` and four fixture helpers nothing
calls (`getCPTestSettings`, `getCPTestDestinations`, `getCPTestMockRecords`,
`createMockFileSystem`), which go with `testData.js` and the mocks in round 3.

**Round 2 is done (2026-12-05).** Three corrections to the tables above. The "case-insensitive
convert check" is the status comparison in `lookupDocConversionData`, while the mutation note
points at the name lookup; both are tested now. The dead code also included the
`capitalizeTags` line in `TextService` and `DestinationInfo.draftAction`. And a fresh clone does
not pass `bun run test --all` until round 3, because `ulysses-document-lifecycle-test.js` still
reads rendered test data. The slug tests cover only behaviour that is right today; what looks
wrong is in `../plans/bug-backlog.md`.

**Round 3 is done (2026-12-05).** `unit/cp/ulysses-document-test.js` replaces the Ulysses lifecycle
test and builds `UlyssesDoc` the way `ContentPipeline` does, over the `ulyssesWith` fake, now in
`fixtures/ulysses-fake.js`, which returns real `UlyssesSheet` objects. The fixtures it freed came
to about 640 lines, not 460, and no fixture data file turned out to be unused.
`Library/Tests/integration/` no longer exists, no test reports "needs Drafts", and a fresh clone
passes. `docs/reference/testing.md` was rewritten and the three older testing docs deleted. The
owner still removes the Content Pipeline group's Unit and Integration test actions in Drafts by
hand.

**Round 4 is half done (2026-12-05).** `MockUI` in `fixtures/mocks.js` implements `UIService`, so
a member the interface gains fails the type check in the fixture. It answers prompts by title or
in order, records menus, yes/no prompts, pages, inserted text and messages, and gives
`messages(type)`. The old Proxy fallbacks (partial-title matching, a `default` answer) are gone.
It replaced the eight `makeUI()` copies and the hand-written message filters. The BVR row
went further than planned: `bvrTeam()` in `bvr-stubs.js` builds a real `Team` whose season is the
real `Season` over a fixture team file, so tests assert on the saved file, not on what a stub was
told. `RecordingTemplate` in `mocks.js` replaced five Template stubs, and the `forms` fixture has
titles. Left hand-rolled on purpose: the `mockBVR` and `mockTeam` of `season-storage-test.js`,
whose team lists one form name but two form settings, which a real `TeamConfig` cannot produce
(worth a look: the fake supplies something production cannot), and the setup of
`edit-game-test.js`, which swaps in raw addresses a real team would reject. The rest of
section 3 followed: `fixtures/drafts-globals.js` (a recording editor, `app` and `context`, fake
credentials, HTTP with queued replies and callbacks, all installed through `setDraftsGlobals()`),
`fixtures/things-fakes.js`, and calendar fakes in `bvr-stubs.js`. The simulator's service fakes
were not reused: they live on the other side of the runner's context and match replies by URL,
while unit tests queue replies in order and assert on whole requests. Test files shrank by about
200 lines and fixtures grew by about 625, so the round added lines where the audit expected to
remove 250; a typed fake costs a type tag per member. Test errors went from 142 to 7, where the
audit expected about 45. The
`ManagerContext` builder waits on the owner, because the type names concrete classes with
`#private` fields: a fake needs a types-only change to `cp.d.ts` or one cast.

**Rounds 5 and 6 are done (2026-12-05).** Round 5 as planned, with these differences.
`ServiceContainer.reset()` went too, since nothing called it once `workspace-guard-test.js` was
rewritten, and dropping the non-singleton mode removed a `true` argument at eight production
call sites. `workspace-guard-test.js` also lost its `Draft.prototype.activate` section, which
only forwarded to `loadWorkspace`. Round 6 as planned, each new case proven by breaking its
source line. One correction: a `null` override did not keep the level's default, it cleared it.
`TeamConfig.merge` was changed to match the owner's decision, in its own commit. The tests that
pinned the owner's settings were all value copies and were deleted, except the Things date
menu, whose shape the code needs: it is now the `ThingsDateMenu` type, enforced by the settings
check. `destinations-test.js` uses a fixture object, so editing `destinations.yaml` cannot fail
it. Still pinning real settings, outside the lines the audit listed: the choice-tag loop in
`query-letter-test.js`, `todoHeading` in `things-parser-test.js`, and the attendance flow and BVR
simulator, which read the real `forms.yaml` entry IDs. Round 7 has not started.

1. **Tests that pin your real settings.** `attendance-form-test.js` 40-86 (form entry IDs, recipients, team IDs), `drafts-ui-test.js` 46-54 (your Things areas), `gmail-sender-test.js` 118-122, `whats-for-lunch-test.js` 44-46, `things-tags-test.js` 52-61 and 116-118, and `query-letter-test.js` 257 fail whenever you edit those YAML files, not when code breaks. Default: move the ones that guard a shape the code needs into `scripts/lib/settings-check.ts`, and delete the ones that only copy a value.
2. **The Drafts "Tests" action groups.** The Content Pipeline group's four Unit and five Integration actions run files this plan deletes or rewrites. Default: remove them by hand after round 3, and keep "Welcome" (`cp/test-pipeline.js`) and the "Other" actions. The BVR group's "Test: Create Practice Plan" is run by a flow and stays. "Attendance Dry Run" (`bvr/record-attendance-dry-run.js`, 2 baselined errors, no test) stays unless you no longer use it.
3. **`key: null` in `teams.yaml`.** Should a `null` override clear a level's default, or keep it? Nothing pins it today. Default: keep the level's default (current behavior), and add a test that says so.
4. **Dead production code.** `capitalizeTags`, `Destinations.lookupAction` and `getInfoFromKey`, the unused `ServiceContainer` methods, and `TestDoc` exist only for tests. Default: delete them in the round that deletes their tests.
