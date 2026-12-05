# Type Check Findings

Status: Baseline recorded 2026-10-16, Phase 1 of the TypeScript migration
Checker: `bun run typecheck` (`scripts/typecheck.ts`), TypeScript 5.9.3, `strict: false` for `.js`, `strict: true` for `.ts`

This is what the first type check of the existing JavaScript found. No source file was
changed to make the check pass. Every remaining error is recorded in
`scripts/typecheck-baseline.json` and explained below, grouped by what it most likely
means. The check fails only on errors that are not in the baseline.

## Error counts

| Stage | Errors |
|-------|--------|
| Plain `tsc --noEmit` with the official definitions | 884 |
| Checker models Drafts' `require()` and per-run scope, `console` declared | 386 |
| Definition fixes in `types/` (see "Fixed in the definitions") | 348 |

The 348 remaining errors are 299 baseline entries. Zero `// @ts-ignore` comments were
added.

Updated 2026-10-17: 289 errors in 251 entries. All 59 removed errors were test-only and
came from `mockui-test.js`. `2aa9e16` dropped the `displayMenu` calls, and a JSDoc
`@type` on its `let` variables cleared the callback-assignment errors.

Updated 2026-10-18: 288 errors in 250 entries. The season storage rewrite on
`feature/season-architecture` removed the dead `typeof ... == "array"` check in
`Season.js`. Old array-format seasons are converted by `bun run bvr:migrate`
instead.

Updated 2026-10-24: 285 errors in 247 entries. `EmailDraft` now reads its own statics as
`EmailDraft.X` instead of `this.constructor.X`, which clears two errors.

Updated 2026-10-27: 284 errors in 246 entries. `Attendance.js` now takes the date string
from its match result before `replace()`, which clears one error.

Updated 2026-10-28: 283 errors in 245 entries. Meat Inventory and Meat Reminders were
removed, taking the `meatsDraft.active()` error with them.

Updated 2026-11-15: 280 errors in 242 entries. The broken `kutt-test.js` action was
removed (two errors), and `kutt.js` no longer has the unused `filesPath` getter that read
`this.constructor.filesPath` (one error).

Updated 2026-12-01: 262 errors in 229 entries. `createDraft` in `fastmail.js` and
`gmail.js` now has a JSDoc tag that marks every field optional, as the code treats them,
which cleared the five `fastmail-test.js` errors.

Updated 2026-12-02: 248 errors in 215 entries. Every production-path and action finding
was fixed (14 errors). `UlyssesDocument` reports a failed sheet load through `#ui`.
`ulysses-v2` `open()` no longer passes an argument `#openURL` ignores, so it still opens
without waiting. The `descrition` key is gone from `Game.toJSON()`: it was always
undefined, so new records never had it, and nothing reads it from old ones. The game's
description is computed from location, opponent and date. Dead code went:
`SystemMessage.subjectLine`, `Game.#lookupDraftID()`, `Destinations.entries`, and
`NocoTable`'s `offset` accessor (the `offset(value)` query method stays).
`update-status-with-ulysses-id-v3.js` was deleted: it was an older copy of v2 (originally
`updateStatusWithUyssesID.js`) still calling the renamed `updateStatusOfRecord`, broken
since before May 2024. Morning Pages no longer
overwrites the global `action`, and Get URL declares `nextAction`. Two `ulysses-v2` bugs the
checker cannot see were fixed with them: the `errorMessage` getter returned itself (stack
overflow on any read, including `UlyssesDocument`'s error message), and `#openCallback`
compared `#errorCode` instead of clearing it, so one error stuck for the rest of the run.

Updated 2026-12-04: 210 errors in 190 entries. The legacy Airtable code (`airtable-v2.js`,
`AirTableDB.js`) and the unused `ulysses.js` were deleted, taking 38 errors with them: 18
real-bug candidates, 19 checker limitations and 1 JSDoc mismatch.

Updated 2026-12-04 (Phase 5, stage 1, `feature/core-types`): 263 errors in 239 entries. The
service container and the Content Pipeline's `core/` and `managers/` became `.ts` with
strict types, which fixed the two `this.constructor` errors in `ContentPipeline` and exposed
errors that only a code change can clear, because a conversion round may not change
behavior (`bun run equivalence`). Baselined pending the owner's answers and a later fix
round: 33 real-bug candidates and 10 checker limitations, each under "Content Pipeline
conversion" below. The tests the stricter types reached got type-only JSDoc annotations,
which cleared 37 of their 43 new errors; 12 test errors are baselined, six of them new
casts that record where a mock does not match its service interface.

Updated 2026-12-04 (Phase 5, stage 2, `feature/core-types`): 277 errors in 253 entries.
`BVR` and `Team` became `.ts`, BVR's services joined the service map, and the classes that
receive `{ bvr, team, tmplSettings }` got JSDoc types on their injected fields, so their
calls through `bvr` and `team` are checked. That fixed the `this.constructor` error in
`BVR` and exposed 3 real-bug candidates, 2 checker limitations, 1 ambiguous Drafts
behavior and 9 test-only errors, each under "BVR conversion" below. The three Content
Pipeline mock casts changed wording only (`UIService` is now generic).

Updated 2026-12-04 (fix round, `feature/core-types`): 241 errors in 221 entries. The owner
answered the Content Pipeline questions, and every Content Pipeline real-bug candidate was
fixed (33 errors): a failed load, a missing status pick or a NocoDB failure during Get URL
now ends the run with `DraftsRuntime.cancel()` after its one error message, "add default
notes" and `retrieveRecentFromDatabase` were deleted with the mock and `TestDB` methods only
they used, a cancelled Get URL leaves the clipboard alone, recent records skip empty
entries, and the database error report is copied instead of written into. The rewrite of
`#restorePipelineTags` cleared one checker limitation, and the deletions cleared two
test-only errors. One test entry changed wording only, because `MockDatabase` lost members.

Updated 2026-12-04 (menu steps round, `feature/core-types`): 230 errors in 210 entries. All
11 checker limitations from the Content Pipeline and BVR conversions were rewritten, each
behavior-neutral on every reachable path. The Content Pipeline's menu dispatch now goes
through a table of the eleven steps the owner confirmed (`PipelineStep` in `cp.d.ts`), and a
settings file naming any other step shows an error and ends the run. The checker cannot see
the YAML, so a misspelled step in `cp/settings.yaml.tpl` or `cp/ui.yaml` was caught by a
separate test, replaced the same day by the settings-source check below. A misspelled step
written in code fails `bun run typecheck`.

Updated 2026-12-04 (settings sources, `feature/core-types`): 238 errors in 218 entries.
`bun run typecheck` now checks the tracked settings sources against their declared types
(see "Settings sources" in `build-tooling.md`). It found 8 errors, all keys no code reads,
baselined pending the owner and listed under "Settings sources" below. `Projects` was
removed from `cp/tables.yaml`.

Updated 2026-12-04 (BVR fix round, `feature/core-types`): 234 errors in 214 entries. The
owner answered the BVR questions. Insert Player Name and Update Roster share one roster
lookup that says "has no roster draft" without calling `Draft.find()` with no ID, which also
settles the ambiguous Update Roster entry. A Things project template that makes no draft
stops with an error instead of queueing Things Parser. The practice plan template is always
`<team id>-practice-plan.md`. Unused BVR and Team members and the stale `recordDraft` setting
were deleted. Two test entries changed wording only, because `BVR` and `Team` lost members.

Updated 2026-12-04 (settings cleanup, `feature/core-types`): 226 errors in 206 entries. The
owner approved the settings findings: the Content Pipeline keys no code read are deleted from
`cp/settings.yaml.tpl`, `cp/ui.yaml` and the simulator copy, and the `message` notes on form
fields stay, typed as `NoteNotReadByCode`. No settings source has a finding left.

Updated 2026-12-05 (Phase 6, BVR line, `feature/bvr-line-types`): 304 errors in 276 entries.
`Season`, `PracticePlan`, `Game` and `Attendance` became `.ts` with strict types. `bvr.d.ts`
gained the season, game, form link, attendance and game report shapes, and the `.js` classes
the four call got JSDoc tags on the members they use (`TeamFileStore`, `LegacySeasonStore`,
`FormLinkStore`, `SeasonFormLinks`, `TeamConfig`, `GameCalendar`, and one local in
`SeasonSetup`). That exposed 31 real-bug candidates, 3 ambiguous Drafts behaviors and 43
checker limitations, each under "BVR line conversion" below, and 1 test-only error. The two
`Game.js` entries moved to `Game.ts` unchanged. Two `season-storage-test.js` stubs changed
wording, because their `currentSeasonData` is now checked against the season types. The
totals before this round gave 53 checker limitations, but the rows summed to 50, the figure
carried forward here.

| Group | Errors | Meaning |
|-------|--------|---------|
| Real-bug candidates | 31 | Likely wrong at runtime when the line runs. All production-path and action findings were fixed 2026-12-02, and the legacy code holding the rest was deleted 2026-12-04. The ones the strict types of 2026-12-04 exposed were fixed the same day. The 31 came with the BVR line conversion of 2026-12-05 and wait on the owner's answers |
| Ambiguous, verify in Drafts | 9 | Depends on runtime behavior the definitions do not capture |
| Checker limitations in source | 93 | Valid JavaScript TypeScript cannot follow |
| JSDoc does not match the code | 1 | Comments are wrong, runtime is fine |
| Test-only | 170 | Test patterns TypeScript cannot follow (214 at baseline) |
| Settings sources | 0 | A settings source and its declared type disagree. All settled 2026-12-04 |

Line numbers below are as of commit `94e0a92` plus this branch.

## Why the baseline instead of `@ts-ignore`

The migration plan allowed a few `@ts-ignore` comments for real-bug candidates. A
green run that way would need comment edits on more than 50 files under `Library/`,
most of them production scripts synced to Drafts, against Phase 1's "no source changes"
rule. The baseline keeps every source file untouched. It still fails the moment new
code introduces an error, and each entry stops matching as soon as its line is edited.

To work through an item: fix the code, run `bun run typecheck`, then run
`bun run typecheck --update-baseline` and delete the row here.

## Real-bug candidates

These look wrong whatever the runtime does. None was verified in Drafts. They are grouped
by how much they matter.

Production data runs through NocoDB (`shared/libraries/nocodb.js`, loaded by
`ContentPipeline` through `modules/cp/databases/NocoDB.js`). The Content Pipeline and
bvr modules must stay correct.

### Production paths: Content Pipeline, bvr, NocoDB

All fixed 2026-12-02. See the update note under Error counts.

### Actions

All fixed 2026-12-02.

### Content Pipeline conversion (2026-12-04)

All fixed in the fix round of 2026-12-04. See the update note under Error counts.

### BVR conversion (2026-12-04)

All fixed in the BVR fix round of 2026-12-04. See the update note under Error counts.

### BVR line conversion (2026-12-05)

| Errors | Where | What goes wrong | Owner question |
|--------|-------|-----------------|----------------|
| 27 | `Attendance.attendanceDraft` (`Attendance.ts`: `take`, `toggleBusList`, `clear`, `copyPlayerNames`, `submitted`, `#resetAttendanceDraft` and the getters they use) | `#loadAttendanceDraft()` shows "attendanceDraftID is undefined!" for a team with no roster draft ID, but its callers carry on and read the unset `attendanceDraft`, so Record Attendance, Toggle Bus List, Clear Attendance and Copy Player Names then stop with a script error | None. Default fix (an action stops quietly after its error message): each caller returns when the draft is missing |
| 1 | `Attendance.#resetAttendanceDraft` (`Attendance.ts:433`) | When the roster's `_For:` line has no `YYYY-MM-DD` date, `replace(undefined, today)` looks for the text "undefined", so today's date is never written. Every run then resets the boxes and stops, and attendance cannot be taken until the date is typed back | Should Record Attendance put today's date back on the `_For:` line? |
| 1 | `Game.#loadGameDataFromUUID` (`Game.ts:454`) | A season record entry with no `date` becomes an Invalid Date, which reaches the report due date and the Google Form date. `Game.fromJSON` already allows for a missing date | Can a recorded game have no date, for example one carried over from `records.json`? |
| 1 | `Game.tmplSettingsMessage` (`Game.ts:317`) | Looks up `"Message"` in the team's template settings, which never have that key, so message tags are always the global and game tags. Runtime is fine; the key suggests settings that do not exist | None. Default fix: build the message tags from empty settings, without the key |
| 1 | `PracticePlan.weekNumber` (`PracticePlan.ts:331`) | An empty `startDate` in `teams.yaml` parses to undefined, and the week count stops with a script error. `#hasStartDate` only rules out a missing date; a team file never holds `""` | None. Default fix: treat an empty start date as missing |

## Settings sources

None left. The 8 found on 2026-12-04 were settled the same day (see the update note under
Error counts). A new finding means a settings source and its declared type disagree; see
"Settings sources" in `build-tooling.md`.

## Ambiguous, verify in Drafts

These depend on runtime behavior the definitions do not capture. Each can be checked with
the "Eval Draft" action.

| Location | Error | Question |
|----------|-------|----------|
| `src/Scripts/modules/bvr/core/Team.ts:326`, `src/Scripts/modules/nr/QueryLetter.js:43` | `Draft.query` expects 5-7 arguments, got 3 | Upstream marks `omitTags` and `sort` required. `QueryLetter` is recent, tested code, which suggests Drafts accepts the short form. If so, loosen the definition in `types/drafts-extensions.d.ts`. |
| `src/Scripts/modules/bvr/core/Game.ts:567` | `Shortcut.create` expects 2 arguments, got 1 | Same question for the `text` argument. |
| `src/Scripts/modules/cp/templates/AuthorUpdate.js:82,85` | `format` does not exist on `Date` | Not declared anywhere. Drafts may bundle a date library that adds it. The upstream docs use `(3).days().fromNow()`, which is Date.js syntax. If it exists, declare it. If not, this template throws. |
| `src/Scripts/modules/bvr/core/Game.ts:611` | `templateTags` does not exist on `TmplSettings` | `TmplSettings` returns a plain settings object from its constructor, so this is likely fine. The checker types `new TmplSettings()` as the empty class. |
| `src/Scripts/modules/bvr/core/Game.ts:459,493` | `GameCalendar.find()` and `Calendar.find()` get `string \| undefined` | Record Game Score for a team with no `calendar` in `teams.yaml` calls `Calendar.find(undefined)` twice and expects undefined back. Check that it does not throw. `PracticePlan` skips the call when there is no calendar name, which is the fix if it does. |
| `src/Scripts/modules/bvr/core/Game.ts:552` | `Draft.find()` gets `string \| undefined` | Submit Game Report run on a draft that is not in the season record calls `Draft.find(undefined)`, then shows "gameReportDraft could not be found" if the result is undefined. Same check. |

## Checker limitations in source

Valid JavaScript that TypeScript cannot follow without annotations. These need types or
JSDoc in Phases 4 and 5. Do not "fix" them now.

| Pattern | Errors | Detail |
|---------|--------|--------|
| `this.constructor.X` | 22 | TypeScript types `this.constructor` as `Function`, so static fields read through it are unknown (TypeScript issue #3841). A `.ts` class declares `declare ["constructor"]: typeof ClassName;`, which emits nothing (`ContentPipeline` and `BVR` do, 2026-12-04). One instance hides a real gap. `Settings.basePath` at `src/Scripts/modules/cp/filesystems/CloudFS.js:127` reads a static that `Settings` does not define, so it is always undefined. Nothing reads it today. |
| `Settings` fields | 11 | `Settings` copies keys from JSON with `Object.assign(this, ...)`. The fields exist only at runtime. A typed settings interface fixes this in Phase 4. |
| Setters that return a value | 5 | `BearDocument.js:66`, `DraftsDocument.js:63`, `TestDocument.js:24,40`, `UlyssesDocument.js:67`. The return value is discarded. Harmless. |
| Date arithmetic | 4 | `new Date() - draft.createdAt` in `record-attendance.js:2` and `record-attendance-dry-run.js:5`. Valid JavaScript that TypeScript rejects. Separately, `oneSecond = 10000` is ten seconds. |
| `const draft` in actions | 4 | `beyond-the-book.js:4` and `author-update.js:3` declare their own `draft`, shadowing the Drafts global. That works at runtime. The checker then types it as the global `Draft`. |
| `Draft.prototype.isMorningPage` | 2 | `morning-pages.js` extends `Draft` locally. TypeScript ignores prototype assignments on declared classes. |
| Other inference | 2 | `DocumentFactory.js:49` compares a document with `false`. `DraftsDocument.js:260` reads `.draft` after an undefined guard TypeScript cannot see. |
| Content Pipeline and BVR conversions (2026-12-04) | 0 | All 11 rewritten in the menu steps round of 2026-12-04. |
| BVR line conversion (2026-12-05) | 43 | Checker limitation. Runtime is fine; each needs a rewrite, which a conversion round may not make. The rewrites are listed below the table. |

Rewrites that clear the BVR line checker limitations. The equivalence gate will not pass
them, so verify with `bun run test` and the flow recordings.

- **The store union (19).** `Season.store` is `TeamFileStore | LegacySeasonStore`.
  `SeasonSetup` (9), `SeasonEditor` (3), `TeamEmail` (3), `SeasonFormLinks` (2),
  `WeeklySchedule.js:225` (1) and `Team.ts:127` (1) call members only a team file has
  (`updateSeason`, `seasonFor`, `hasSeason`, `addSeason`, `setCurrentSeason`), or
  `hasTeamData`, which only `LegacySeasonStore` has, after checking `season.usesTeamFile`. Or
  they read a season key only a team file has, which gives undefined for a `records.json`
  season, and each caller handles that. The checker cannot narrow the store through
  `usesTeamFile`. If every team now has a team file (an owner question), deleting
  `LegacySeasonStore` and the `records.json` fallback clears all 19. Otherwise narrow on the
  store itself: `isTeamFile` is typed `true` and `false`, so `if (store.isTeamFile)` lets the
  checker see a `TeamFileStore`.
- **`Team.updateRoster` (1, `Team.ts:373`)** passes `currentSeasonLabel`, which is null only
  with no current season, after `ensureCurrentSeason()` has ruled that out. Clears if the check
  hands back the label it checked.
- **Lazy `bvr` and `team` getters (8)** in all four classes, and the two `new SeasonSetup(this,
  this.#tmplSettings)` calls in `Season` (2). Each getter returns its field after a check the
  checker cannot read: with dependencies the constructor set it, without them the getter creates
  it. Every caller passes dependencies, so the branch without them never runs, and
  `PracticePlan.create()`, the one way to build a class without them, is never called. Make
  `dependencies` required, set the fields in the constructor, and delete the branch and
  `PracticePlan.create()`. Neutral on every reachable path.
- **`catch (error)` (2)** in `Season.formLinks` and `Season.#selectStore`. Strict mode types
  `error` as `unknown`. The only throws on these paths are `Error`s from
  `DataFile.loadValidated()`. Read `error instanceof Error ? error.message : error`, which is
  neutral for every `Error`.
- **A value read again after its check (5).** `Attendance.allPresentAnswer` and
  `#attendanceFormURL` (4) read `formSettings`, which `submit()` checked first.
  `PracticePlan.#getCurrentWeek` (1) passes `teamStartDate`, which `#hasStartDate()` checked.
  Pass the checked value in.
- **`PracticePlan.delete` and `#pickPlan` (2)** read `practicePlans[planID]`, which `#pickPlan`
  only reaches when there are plans. Read `practicePlans` once into a local.
- **`PracticePlan.create` dry-run message (1).** Only the `test` mark has a `message`, and only
  a dry run reads it. Type the marks as `{ plan: PracticePlanMark; test: PracticePlanMark &
  { message: string } }` and read the `test` mark in the dry-run branch.
- **`Template.draft` (1)** in `PracticePlan.#savePracticePlan`. `Template` sets `draft` from a
  private method its constructor calls, so the checker adds `undefined`. Clears when `Template`
  becomes `.ts`.
- **`Game.recordScore` (1)** passes `this.score` right after setting `#gameData.score`; the
  getter hides the assignment. Pass the score it just computed.
- **`Game.#loadGameDataFromUUID` (1)** turns the stored record's `date` into a `Date` in place
  and returns the record as game data, and the checker keeps the record's `string | Date`.
  Returning a copy instead stops the in-place change to the season record, so check the flows.

## JSDoc does not match the code

1 error where a `@returns` or `@param` tag disagrees with what the code does. The
code is the source of truth. Since 2026-11-20, a change that touches one of these files corrects
its tags (see "JSDoc on shared public methods" in the `drafts-change-workflow` skill); the rest
wait for Phase 5 of the migration plan (renumbered 2026-12-03).

- **Menu managers return action objects, not booleans.** Fixed 2026-12-01 in the comment
  sweep: the `@returns` tags in `StatusManager`, `NavigationManager`, `MenuOrchestrator`,
  `DocumentManager` and `PipelineManager` now name the `{ action: ... }` objects and the
  `void` from `context.cancel()`, which cleared 13 baseline errors.
- **`PushoverAlert.js:39`** passes `{}` where JSDoc expects a string map.

## Test-only

| Pattern | Errors | Detail |
|---------|--------|--------|
| Assigned inside a callback | 133 | `let x; test.assertDoesNotThrow(() => { x = ... })`. TypeScript does not see assignments inside callbacks, so `x` stays `undefined` or `never`. This happens even with `strictNullChecks` off. A JSDoc `/** @type {MockUI} */` on the `let` fixes it, as in `mockui-test.js` (was 190). |
| Stubbing Drafts globals | 9 | Tests reassign `Draft`, `HTTP`, `Credential`, `Template`, and `draft` to install stubs. That is valid at runtime but not for declared classes and constants. |
| Fakes against the typed BVR dependencies (2026-12-04) | 10 | Partial fakes now meet typed parameters and setters: `game-cancellation-test.js` and `team-email-test.js` pass `{ bvr: { ui }, team, tmplSettings }` objects with only what the code under test reads (4), `season-storage-test.js` (3) and `team-actions-test.js` (1) assign a stub to `team.season`, `attendance-form-test.js` assigns a fake draft to `attendance.attendanceDraft` (1), and `edit-game-test.js` assigns a fake `Sport` to `game.sport` (1, 2026-12-05). Since 2026-12-05 two of the `season-storage-test.js` stubs report their `currentSeasonData` against the season types instead. A fake object cannot match a class with `#private` fields, so only Phase 7 typed doubles clear them. |
| Fakes and mocks against the typed Content Pipeline (2026-12-04) | 11 | Left after type-only annotations, because clearing them would change what the test does. Six `/** @type {MockX} */` casts on a mock taken back from the container (`drafts-document-lifecycle-test.js`, `pipeline-workflow-test.js`, `document-factory-test.js`, `recent-records-test.js` twice, `ulysses-document-lifecycle-test.js`): the mocks lack members of `UIService`, `PipelineDatabase`, `PipelineFileSystem` and `UlyssesService`, and Phase 7 closes that. Three that break the contract on purpose to test the guard: `servicecontainer-test.js:140` (a string as factory) and `recent-records-test.js:156,178` (a document without `docID`, one without `title`). Two partial fakes: `document-delete-test.js` and `pipeline-add-test.js` (a `ManagerContext` with only what the method touches). `recent-records-match-test.js` was cleared when `RecentRecords` stopped taking the database |
| Other | 7 | `settings-test.js` reads dynamic `Settings` fields (3). `servicecontainer-test.js` adds an undeclared `dependency` field (2). `pipeline-workflow-test.js:260` compares `false === true`. `text-utilities-test.js` reads a variable before assignment. |

## Fixed in the definitions

These were definition problems, fixed in `types/` and not baselined. See
`types/README.md`.

- **CommonJS detection.** TypeScript treats any `.js` file that calls `require("x")` as
  a module, which hid every class from every other file. The checker rewrites
  `require(` to `Require(` in memory, so files stay scripts. No compiler option does
  this (`moduleDetection` and `module: none` / `preserve` were tried).
- **Per-run scope.** Each action and test is checked with only the files it requires,
  because Drafts gives every run a fresh context. That removed about 170 false
  "Cannot redeclare" errors.
- **`Airtable` clash.** The official declaration was removed by patch while the project
  defined its own global `Airtable`. That class was deleted 2026-12-04 and the declaration
  restored.
- **Tuple types.** `lines: [string]` and similar rewritten to arrays by patch.
- **`console`**, optional `cancel()` and `fail()` messages, `readJSON()` returning
  `any`, the `vendor/nr.js` `Draft` methods, and static `MustacheTemplate` factories.

## Require check

Added 2026-10-21. For each action, `bun run typecheck` also reports "Cannot find name"
errors in the library files that action loads, which is how a missing `require()`
shows up. The first run found no new errors, so nothing was fixed or baselined. It
replaced the Drafts load check and `scripts/lib/require-check.test.ts`. The five gaps
that test allowlisted (`GoogleForm` in Game.js, `Settings` in Sport.js and nocodb.js,
`PracticePlan` and `TeamConfig` in Team.js) are not reported, because every action that
loads the using file also loads the class through another file (`BVR.js`, `Season.js`,
`ContentPipeline.js`, ...).

## Incidental

Noticed while reading code. These are outside the checked files.

- `src/Scripts/vendor/nr.js:36` sets `this.isAchived`, a misspelling of
  `isArchived`. `draft.archive()` from `nr.js` therefore does not archive. The vendor
  folder is excluded from checking.
