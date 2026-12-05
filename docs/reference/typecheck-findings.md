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

Updated 2026-12-05 (fix round, `feature/bvr-line-types`): 263 errors in 243 entries. The BVR
line findings that needed no owner answer were fixed, each with a test or flow. Record
Attendance, Bus Ride Home, Clear Attendance and Copy Player Names stop after the missing roster
error instead of failing on the unset draft (27). Message tags are built without the `"Message"`
key (1). An empty start date counts as none, and `PracticePlan.weekNumber` names it instead of
failing on the parse (1). Twelve checker limitations were rewritten without changing behaviour:
both `catch (error)` reads, the five values read again after their check, `practicePlans` in
Delete Practice Plan, the dry-run message (its mark is now typed with a `message`),
`Game.recordScore` and the roster label in Update Roster. The lazy `bvr` and `team` getters were
left, because `weekly-schedule-test.js:113` built games with `Game.fromJSON(undefined, ...)`.

Updated 2026-12-05 (dependencies round, `feature/bvr-line-types`): 252 errors in 232 entries.
`Season`, `PracticePlan`, `Game` and `Attendance` now require their dependencies and set `bvr`,
`team` and `tmplSettings` in the constructor. The branch that built a `BVR` or `Team` when none
was given, `PracticePlan.create()` and the unused `PracticePlan.#settings`,
`PracticePlan.#getNextWeek()` and `Game.#currentSeasonID` are gone. That cleared the 8 getter
errors and the 2 `new SeasonSetup(...)` arguments. `weekly-schedule-test.js` now passes a
partial `{ bvr, team, tmplSettings }` fake, which adds 1 test-only error of the recorded kind.
Two `game-cancellation-test.js` entries disappeared for a different reason: nothing that test
loads requires `BVR.js` or `Team.js` any more (the removed branch did, through `Game`), so in
its checker program those classes do not resolve and its fake's `bvr` and `team` go unchecked.
Actions are unaffected, since each requires `BVR.js` first.

Updated 2026-12-05 (owner answers, `feature/bvr-line-types`): 227 errors in 207 entries. The owner
answered the four BVR line questions, and each fix has a test. The `records.json` fallback is
deleted (`LegacySeasonStore`, the `recordsFile`, `ppDataFile` and `ppSettingsFile` settings), so
`Season.store` is always a `TeamFileStore`: that cleared the 19 store-union errors. A team with no
team file gets an empty, unsaved one, which only Start New Season saves. A stored game's `date`
is required, a game is loaded into `Game` as a copy instead of changing the stored record, and a
game with no date stops Submit Game Report, Edit Game and Weekly Email with an error naming it
(2). Record Attendance writes today's date on a `_For:` line that has none (1). Cancelling
Another Day's date prompt stops Record Game Score. `Calendar.find()` and `Draft.find()` are no
longer called with no name or ID (3, verified in Drafts the same day: both return undefined).
Two `season-storage-test.js` stubs changed wording again.

Updated 2026-12-05 (Content Pipeline documents, `feature/cp-document-types`): 285 errors in 264
entries. `DocumentFactory`, the four document classes, `NocoController`, `CloudFS` (with `DataFile`
and `Settings`) and `TestFS` became `.ts` with strict types. `cp.d.ts` gained `DocRecord`, the
document data shapes and `DocumentFactorySettings` (the `documentFactory` settings were typed
`unknown`). `NocoController` implements `PipelineDatabase` and `CloudFS` implements
`PipelineFileSystem`. `UIService.displayAppMessage()` returns `undefined`, as `DraftsUI` does, so
a method that returns its result can promise "a value or undefined". A file read now returns
`unknown`, so every reader names the shape it expects at the read: one new `as` in `BVR` (forms,
which was an unchecked `any` before) and JSDoc casts in `Template`, `Staff` and four tests. The
typed `this.constructor` reads and the declared `Settings` fields cleared 13 entries, and 7 moved
to the `.ts` paths unchanged. New: 50 real-bug candidates, 14 checker limitations, 2 settings
source findings and 5 test-only errors, each under "Content Pipeline documents" below.

| Group | Errors | Meaning |
|-------|--------|---------|
| Real-bug candidates | 50 | Likely wrong at runtime when the line runs. All production-path and action findings were fixed 2026-12-02, and the legacy code holding the rest was deleted 2026-12-04. The ones the strict types of 2026-12-04 exposed were fixed the same day, and the 31 from the BVR line conversion of 2026-12-05 were fixed that day too. The 50 came with the Content Pipeline documents of 2026-12-05 |
| Ambiguous, verify in Drafts | 6 | Depends on runtime behavior the definitions do not capture |
| Checker limitations in source | 52 | Valid JavaScript TypeScript cannot follow |
| JSDoc does not match the code | 1 | Comments are wrong, runtime is fine |
| Test-only | 174 | Test patterns TypeScript cannot follow (214 at baseline) |
| Settings sources | 2 | A settings source and its declared type disagree. The 8 of 2026-12-04 were settled that day; the 2 of 2026-12-05 are keys no code reads |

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
`ContentPipeline` through `modules/cp/databases/NocoDB.ts`). The Content Pipeline and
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

All fixed on 2026-12-05, the last two after the owner's answers. See the update notes under
Error counts.

### Content Pipeline documents (2026-12-05)

Already-decided defaults apply: a cancelled prompt or an error message stops the action quietly,
and code or settings nothing reads are deleted.

| Errors | Where | What goes wrong | Owner question |
|--------|-------|-----------------|----------------|
| 20 | Document `title`, `status` and `destination` (`DraftsDocument.ts`, `UlyssesDocument.ts`, `BearDocument.ts`, `DocumentManager.ts`, `PipelineManager.ts`, `StatusManager.ts`, `MenuOrchestrator.ts:29`) | Each can be missing (a draft with no status tag, a sheet whose record has no title), and is passed on as if present: messages read "undefined", a status of undefined is added as a tag, `scrubTitle()` gets no title | Can a pipeline document have no title, status or destination? Default: treat a missing one as empty text |
| 3 | Cancelling a picker carries on: `DraftsDocument.ts:261` (destination, when adding a new draft), `PipelineManager.ts:38,42` (status and destination, when adding to the pipeline) | `Destinations.select()` and `Statuses.select()` show an error and return nothing on cancel, and the caller goes on: a new draft still asks for its title, and the document is saved without the value | None. Default fix: stop quietly |
| 1 | `DocumentFactory.ts:31` | Cancelling the document ID prompt returns nothing, and loading goes on with no ID: a Drafts ID then asks for a destination and makes a new draft | None. Default fix: stop quietly |
| 1 | `DocumentFactory.ts:79` | An unknown document type passes an object as the error message, so it reads "[object Object]" | None. Default fix: pass the text and the details separately |
| 1 | `PipelineManager.ts:152` | Converting copies the content into the new document. A draft's `content` has no setter, so converting to a draft would stop with a script error | Can a destination ever convert to a draft? Default: no; say so and stop |
| 1 | `RecentRecords.ts:54` | A document with no destination stops Save to recent with a script error on `toLowerCase()` | None. Default fix: save it with an empty destination |
| 1 | `UlyssesDocument.ts:207` | `newSheet()` always returns a sheet, so the `errorCode == 1` check never fires and a failed sheet is not reported | None. Default fix: check `ulysses.error`, as `#loadSheet()` does |
| 7 | A sheet or note that fails to load: `UlyssesDocument.ts` (`readSheet()` can return an error reply, then `hasKeyword`, `keywords` and `notes` are read from it), `BearDocument.ts:211,225,238` (`create()` and `readNote()` can return `false` or a reply) | The first read of the missing sheet or note stops with a script error after the error message | None. Default fix: stop quietly when the sheet or note did not load |
| 11 | Ulysses calls with no sheet ID (`UlyssesDocument.ts`: `open`, `trash`, `attachKeywords`, `removeKeywords`, `attachNote`, `removeNote`, `readSheet`, `newSheet` content and group) | A sheet has no ID until `save()`; a call before that sends no ID, and a destination with no group ID sends none | None. Default fix: skip the call until the sheet has an ID |
| 2 | `CloudFS.ts:27,46` | A file name with no extension stops with a script error | None. Default fix: read and write it as text |
| 2 | `DraftsDocument.ts:72-73` | Setting a missing record shows its error, but building the error details reads the missing record and stops with a script error | None. Default fix: leave those two details out when there is no record |

## Settings sources

The 8 found on 2026-12-04 were settled the same day (see the update note under Error counts). A
new finding means a settings source and its declared type disagree; see "Settings sources" in
`build-tooling.md`.

- `documentFactory.draftsDoc.createNewDraft.infoMessage` in `cp/settings.yaml.tpl` and the
  simulator copy (2, 2026-12-05). `TemplateFactory.create()` reads only `menuSettings`;
  `infoMessage` is destructured and unused, and `errorMessage` and `successMessage` will be
  reported once it is gone. Default: delete all three.

## Ambiguous, verify in Drafts

These depend on runtime behavior the definitions do not capture. Each can be checked with
the "Eval Draft" action.

| Location | Error | Question |
|----------|-------|----------|
| `src/Scripts/modules/bvr/core/Team.ts:326`, `src/Scripts/modules/nr/QueryLetter.js:43` | `Draft.query` expects 5-7 arguments, got 3 | Upstream marks `omitTags` and `sort` required. `QueryLetter` is recent, tested code, which suggests Drafts accepts the short form. If so, loosen the definition in `types/drafts-extensions.d.ts`. |
| `src/Scripts/modules/bvr/core/Game.ts:554` | `Shortcut.create` expects 2 arguments, got 1 | Same question for the `text` argument. |
| `src/Scripts/modules/cp/templates/AuthorUpdate.js:82,85` | `format` does not exist on `Date` | Not declared anywhere. Drafts may bundle a date library that adds it. The upstream docs use `(3).days().fromNow()`, which is Date.js syntax. If it exists, declare it. If not, this template throws. |
| `src/Scripts/modules/bvr/core/Game.ts:598` | `templateTags` does not exist on `TmplSettings` | `TmplSettings` returns a plain settings object from its constructor, so this is likely fine. The checker types `new TmplSettings()` as the empty class. |

## Checker limitations in source

Valid JavaScript that TypeScript cannot follow without annotations. These need types or
JSDoc in Phases 4 and 5. Do not "fix" them now.

| Pattern | Errors | Detail |
|---------|--------|--------|
| `this.constructor.X` | 16 | TypeScript types `this.constructor` as `Function`, so static fields read through it are unknown (TypeScript issue #3841). A `.ts` class declares `declare ["constructor"]: typeof ClassName;`, which emits nothing (`ContentPipeline`, `BVR`, the documents and `CloudFS` do). One instance is a real gap: `Settings.basePath` at `src/Scripts/modules/cp/filesystems/CloudFS.ts:179` reads a static that `Settings` does not define, so it is always undefined. Nothing reads it; default: delete it. |
| `Settings` fields | 5 | `Settings` copies keys from JSON with `Object.assign(this, ...)`. The fields exist only at runtime. `Settings` declares the three it reads itself since 2026-12-05; the rest are fields of `AuthorUpdate` and `BeyondTheBook` settings. |
| Setters that return a value | 5 | `BearDocument.ts:67`, `DraftsDocument.ts:65`, `TestDocument.ts:25,41`, `UlyssesDocument.ts:67`. The return value is discarded. Harmless. Rewrite: show the message, then a bare `return`. |
| Date arithmetic | 4 | `new Date() - draft.createdAt` in `record-attendance.js:2` and `record-attendance-dry-run.js:5`. Valid JavaScript that TypeScript rejects. Separately, `oneSecond = 10000` is ten seconds. |
| `const draft` in actions | 4 | `beyond-the-book.js:4` and `author-update.js:3` declare their own `draft`, shadowing the Drafts global. That works at runtime. The checker then types it as the global `Draft`. |
| `Draft.prototype.isMorningPage` | 2 | `morning-pages.js` extends `Draft` locally. TypeScript ignores prototype assignments on declared classes. |
| Other inference | 1 | `DocumentFactory.ts:49` compares a document with `false`, which it never is. Rewrite: drop `|| doc == false`. |
| Content Pipeline and BVR conversions (2026-12-04) | 0 | All 11 rewritten in the menu steps round of 2026-12-04. |
| BVR line conversion (2026-12-05) | 1 | Checker limitation. The other 42 were rewritten or deleted on 2026-12-05. The one left is below the table. |
| Content Pipeline documents (2026-12-05) | 14 | Rewrites below the table. |

The BVR line checker limitation left:

- **`Template.draft` (1)** in `PracticePlan.#savePracticePlan`. `Template` sets `draft` from a
  private method its constructor calls, so the checker adds `undefined`. Clears when `Template`
  becomes `.ts`.


Rewrites that clear the Content Pipeline document checker limitations, all neutral on every
reachable path:

- **The record is always set (4).** `UlyssesDoc` and `BearDoc` start `#data` empty and set
  `record` in the constructor, so the checker sees `record` as optional (`#getIdOf...`,
  `recordID`). Build `#data` in the constructor from the record.
- **`DraftsDoc.#leavePipeline` (4)** reads `workingDraft` again after `inPipeline` checked it.
  Pass the checked draft in.
- **`UlyssesDoc.save` (1)** narrows `docID` to undefined before saving the sheet. Use the new
  sheet's `identifier` as a local.
- **`PipelineManager.ts:160` (1)** reads `stackTrace`, which `DraftsDoc` lacks. Read it only from
  documents that have it.
- **`Settings` (2)**: `data[section]` on the unknown file (`CloudFS.ts:165`) and `this[key]` in
  `load()` (`CloudFS.ts:175`). Name the file's shape at the read, and read the key with
  `Reflect.get()`.
- **`CloudFS.write` (1)** hands its `unknown` data to `writeString()`. Only text files take that
  path; name it at the call.
- **`TestDoc` (1, `DocumentFactory.ts:46`)** is not a `PipelineDoc`. Only tests load `TestID`;
  either give `TestDoc` the members the pipeline reads or move it to the test fixtures.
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
| Fakes against the typed BVR dependencies (2026-12-04) | 9 | Partial fakes now meet typed parameters and setters: `game-cancellation-test.js` and `team-email-test.js` pass `{ bvr: { ui }, team, tmplSettings }` objects with only what the code under test reads (2, down from 4 on 2026-12-05 because that test no longer loads `BVR` and `Team`), `weekly-schedule-test.js` passes one to `Game.fromJSON` (1, 2026-12-05), `season-storage-test.js` (3) and `team-actions-test.js` (1) assign a stub to `team.season`, `attendance-form-test.js` assigns a fake draft to `attendance.attendanceDraft` (1), and `edit-game-test.js` assigns a fake `Sport` to `game.sport` (1, 2026-12-05). Since 2026-12-05 two of the `season-storage-test.js` stubs report their `currentSeasonData` against the season types instead. A fake object cannot match a class with `#private` fields, so only Phase 7 typed doubles clear them. |
| Fakes and mocks against the typed Content Pipeline (2026-12-04) | 16 | Left after type-only annotations, because clearing them would change what the test does. Added 2026-12-05: `document-factory-test.js` loads a record with an unknown `docIDType` and one with extra fields, on purpose (2), and `workspace-guard-test.js:99` builds a `DraftsDoc` from a partial dependency fake (3). Six `/** @type {MockX} */` casts on a mock taken back from the container (`drafts-document-lifecycle-test.js`, `pipeline-workflow-test.js`, `document-factory-test.js`, `recent-records-test.js` twice, `ulysses-document-lifecycle-test.js`): the mocks lack members of `UIService`, `PipelineDatabase`, `PipelineFileSystem` and `UlyssesService`, and Phase 7 closes that. Three that break the contract on purpose to test the guard: `servicecontainer-test.js:140` (a string as factory) and `recent-records-test.js:156,178` (a document without `docID`, one without `title`). Two partial fakes: `document-delete-test.js` and `pipeline-add-test.js` (a `ManagerContext` with only what the method touches). `recent-records-match-test.js` was cleared when `RecentRecords` stopped taking the database |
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
