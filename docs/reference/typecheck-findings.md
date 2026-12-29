# Type Check Findings

The ledger for `scripts/typecheck-baseline.json`. `bun run typecheck` (`scripts/typecheck.ts`) fails only on errors that are not in the baseline, and every entry in the baseline is explained here, grouped by what it most likely means. Update this file in the same change as the baseline: when a fix clears an entry and `bun run typecheck --update-baseline` drops it, remove or reword its row here. How the checker works is in [Build and Tooling](build-tooling.md#type-check).

The checker reads `.js` files with `strict: false` and `.ts` files with `strict: true`. The baseline was first recorded on 2026-10-16, when checking began, and no `// @ts-ignore` comment has been added since. "Error counts" below is the history of how the baseline has shrunk since then.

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

Updated 2026-12-05 (Content Pipeline fix round, `feature/cp-document-types`): 247 errors in 228
entries. The findings that needed no owner answer were fixed, each with a test that fails on the
old code (`unit/cp/document-failures-test.js`, `unit/cp/load-failure-test.js`). Cancelling the
document ID prompt, or the status or destination picker, stops quietly (4). An unknown document
type names itself in its error (1). A document with no destination is left out of recent records
the way one with no title already was (1). A sheet or note that does not load shows one error,
cancels the run and is not asked for again; `UlyssesDoc.save()` and `BearDoc.save()` fail on
anything that is not a sheet or note, and `ulysses-v2.js` `newSheet()` returns the reply instead
of throwing, as `readSheet()` already did (8). A file name with no extension is read and written
as text (2). Setting a missing record on a draft no longer fails while building its error (2). The
neutral rewrites cleared 18 checker limitations. `Settings.basePath`, `#checkForDocIDType`, the
unused `#settings` and `#content` fields and the three unread `createNewDraft` settings were
deleted. Two entries changed wording only: `TestDoc` against `BearDoc`'s members, and the
`workspace-guard-test.js` fake against `Settings`.

Updated 2026-12-05 (Content Pipeline owner answers, `feature/cp-document-types`): 226 errors in
207 entries. Status and destination are required once a document is in the pipeline. A record
read on its own from NocoDB is a `PipelineRecord`: `NocoController` checks it, and one with no
status or destination shows one error naming it and what is missing, cancels the run, and counts
as a database error that the managers stop on without a second message. Documents return their
status and destination as text, `""` until a document being added gets them. A draft that cannot
be found no longer loads. A missing title is empty text in messages and in the record's title.
The Welcome menu no longer loads a recent record when none was picked. A destination converts
only to a sheet or a note (`ConversionTarget`), which the settings-source check enforces, so no
conversion creates a draft. That cleared 21 entries: the 20 missing values and the conversion
into a draft. `pipeline-add-test.js` changed wording only.

Updated 2026-12-05 (Content Pipeline cancel and document ID round, `feature/cp-document-types`):
216 errors in 197 entries. `UlyssesDoc` makes no Ulysses call until the sheet has an ID: each
call goes through `#withDocID()`, which skips it when there is none, and `save()` looks up the
group of `destination`, which is text. A record picked from a list that names a document but has
no document ID shows one error naming it and stops before any call (`DocumentFactory.load()`).
That cleared 10 of the 11 Ulysses entries. The re-attached notes are typed as text, which the
old error on the same line had hidden.

Updated 2026-12-05 (shared libraries round, `feature/shared-library-types`): 233 errors in 214
entries. `DraftsUI`, `DraftsRuntime`, `nocodb`, `ulysses-v2`, `bear`, `UIUtilities`, `ActionMenu`,
`MarkdownSections`, `Template`, `template_factory` and `TextUtilities` are `.ts` and transpile to
the same code as their `.js` did. `DraftsUI` implements `UIService`, `UIUtilities` implements
`UIUtilitiesService`, `TextUtilities` implements `TextService`, `Ulysses` implements
`UlyssesService` and `NocoRecord` implements `ContentRecord`. 13 entries cleared: 7
`this.constructor.X` reads, the 5 `Settings` fields of `AuthorUpdate` and `BeyondTheBook` (their
settings are now typed where the file loads), and `Template.draft` in `PracticePlan`. 30 are new,
listed under "Shared libraries (2026-12-05)" in each group: 6 real-bug candidates, 2 to verify in
Drafts, 21 checker limitations and 1 test fake. No behaviour changed and no flow recording moved.

Updated 2026-12-05 (shared libraries fix round, `feature/shared-library-types`): 216 errors in
197 entries, 17 cleared and none added. Behaviour fixes, each with a unit test that fails on
262c83d: Ulysses shows one error and stops when its authorize callback brings back no access
token, and makes no further authorize calls that run (`ulysses-test.js`); a cancelled Author Update
or Beyond the Book prompt creates no draft, queues nothing and no longer throws when the pipeline
reads `.draft` (`template-cancel-test.js`); `NocoTable.update()` adds each record of NocoDB's
PATCH reply, as a create does, so it no longer adds an empty record (`nocodb-test.js`). Type and
neutral fixes: `CPSettings.defaultWorkspace` is required, `NocoTable.newRecord()` is deleted,
`#createRecord()` takes `NocoRecordFields` (with `destinationName` typed `string | undefined`
instead of `void`), `types/drafts-extensions.d.ts` widens `Prompt.addButton()` and
`HTTP.request()` to what their doc comments describe, `ActionMenu` reads its index with `Number()`
and builds its settings in one literal, the `.filter(Boolean)` calls became explicit filters,
`NocoDB` assigns its credential in the constructor, `yesNoPrompt()` passes its buttons through
`Object.assign()`, `Attendance.loadDraft()` takes the checked ID, and `PushoverAlert` types its
parameters. No flow recording moved.

Updated 2026-12-05 (BVR module round, `feature/shared-library-types`): 290 errors in 263 entries,
4 cleared and 78 added. The last 24 `.js` files in `modules/bvr/` are `.ts` and transpile to the
same code as their `.js` did: `SeasonSetup`, `SeasonEditor`, `WeeklySchedule`, `TeamEmail`,
`GameEditor`, `GameCancellation`, `CoachingDocument`, `PracticePlanTodos`, `Sport`, the two stores,
the eight `utils/`, `GoogleForm` and the four `messages/`. `bvr.d.ts` gained the team file, form
links, staff, schedule, season edit and message shapes. Where a type disagreed with the code, the
type changed: a message's `recipients` and `bodyText` are required (`TeamConfig` always sets the
first, and every settings source has both), the roster prompt's settings are `MenuSettings` (the
code calls `replace()` on its message), `BVR.globalTags` and `Attendance.globalTemplateTags` are
`CoachTags` (the code sets `hc_name` and `hc_email`), a team and a level have typed
`weeklySchedule` settings, and a schedule event may carry `isAllDay`. Cleared: the three
`this.constructor` reads in `Sport` and `GoogleForm`, and the `TmplSettings` entry under "Ambiguous,
verify in Drafts" (`TmplSettings` now declares `templateTags`). Added: 4 real-bug candidates, 8 in
code nothing calls, 50 checker limitations and 16 test fakes, each under "BVR module (2026-12-05)"
below. `game-calendar-test.js` names its menu `GamePickMenu`, which cleared 3 more. No behaviour
changed and no flow recording moved.

Updated 2026-12-05 (BVR module fix round, `feature/shared-library-types`): 228 errors in 207
entries, 62 cleared and none added. Deleted because nothing reads them: the `successMsg` and
`failureMsg` getters of the three message classes, `EmailMessage.teamName` and its unused
`#bodyText` field, the instance methods of `BVRUtilities` (nothing creates one, and `BVR` has its
own `formatDateYMD()`, `formatDateMDY()` and `cleanUpName()`), and `TeamFileStore.hasSeason()`, which
lost its one caller when `SeasonSetup.start()` began looking the season up once. Every team in
`teams.yaml` has a calendar, so `calendar` is required in `TeamData` and the settings check reports
a team without one. The calendar name guards added to `Game` and `PracticePlan` earlier the same
day could no longer fail, so they were removed. `team-config-test.js` gives its base team every
required field, which cleared its 4 test fakes. The 50 checker limitations were rewritten with no
behaviour change on any path that runs today: `SeasonEditor.edit()` and `TeamEmail.create()` read
the current season once into a local; `TeamFileStore` writes the current season through a private
`#currentSeason` getter, and `updateSeason()` through the same lookup, which throws an error naming
the team file and season when the season is missing (every caller reaches them with that season,
and the same calls threw a TypeError before); `seasonFor(null)` returns `undefined`; the date sorts
in `WeeklySchedule` compare `.getTime()`; the message tag filters use an explicit predicate and
still set an empty string; `send()` reads `messageText ?? ""`; `rebuildRecordWith()` returns
`RecordRebuildOutcome | undefined`; `TeamConfig.merge()` is one generic overload over an inner merge
on `Record<string, unknown>`; and the one-line fixes listed under "Checker limitations in source".
New tests: `messages-test.js` covers text, email and system messages, and `season-storage-test.js`
checks the missing season errors. No flow recording moved.

Updated 2026-12-05 (remaining scripts round, `feature/shared-library-types`): 372 errors in 335
entries, 5 cleared and 149 added, with 3 more moved to the `.ts` paths unchanged. The last 28 `.js`
files under `src/Scripts/` outside `vendor/` are `.ts` and transpile to the same code as their `.js`
did: `kutt`, `fastmail`, `gmail`, `LanguageModel`, `MustachePrompt`, `CriticMarkup`,
`MarkdownEmphasis`, `LineMover`, `SelectAround` and `PushoverAlert` in `shared/libraries/`, the 15
classes in `modules/nr/`, `AuthorUpdate`, `BeyondTheBook` and `TestRecentRecords`. The Kutt,
Fastmail, Gmail and Anthropic reply shapes and the editor edit shapes are in `services.d.ts`, and
the new `modules/nr/nr.d.ts` holds the `nr-settings.yaml` sections and the shapes the nr classes
pass around. `nr-settings.yaml` is now a settings source, checked against `NRSettings`, with no
findings. Where a type disagreed with the code, the type changed: `Bear.create()` takes a `null`
title, which `BearSender` passes and the code already handles; `CPTemplateEntry` requires
`templateTag`, which both entries in `templates.yaml` have and both classes use as a key; and
`types/drafts-extensions.d.ts` widens `AnthropicAI.request()` the way it widens `HTTP.request()` and
types the `birchoutline` outline `ThingsParser` reads. Cleared: the five `this.constructor.X` reads
in `AuthorUpdate`, `BeyondTheBook`, `fastmail` and `PushoverAlert`. Added: 3 real-bug candidates, 39
checker limitations and 107 test fakes, each under "Remaining scripts (2026-12-05)" in its group
below. No behaviour changed and no flow recording moved.

Updated 2026-12-05 (BVR message types, PR #21): 368 errors in 331 entries, the
4 BVR message real-bug candidates cleared and none added, after the owner's answers. The `system`
message type and `SystemMessage` are deleted. A message's type in `bvr.d.ts` is `"text" | "email"`,
and an email message requires `subjectLine`, so the settings check rejects an unknown type or an
email without a subject. `messageFactory()` takes the message's origin and returns the message or
the problem; `Attendance` and `Game` show the problem as one error naming the team and the message
(attendance `absences` or `noAbsences`, or game report message 1, 2 ...) and stop before anything
is sent. A game report checks all its messages before it sends any, and Edit Game stops after the
error when it re-sends them. `EmailMessage.compose()` fills the subject and body when there are no
names, as `TextMessage` does, so an email game report is sent whole. New tests, each failing on
7944170: `messages-test.js`, the "game report messages" section of `edit-game-test.js` and the
real-factory section of `attendance-form-test.js`. No flow recording moved.

Updated 2026-12-05 (last scripts fix round, PR #21): 326 errors in 289 entries.
The 3 real-bug candidates and the 39 checker limitations from the remaining scripts round are
cleared and none added. A template file that cannot be read now gives one error naming the
template and a quiet stop in `BearSender`, `ShortLinks` and `QueryLetter`, before anything is
created, trashed or marked, and `QueryLetter` no longer marks the agent queried when its letter
failed to build. `ShortLinks` stops with one error when `shortenPrompt` has no text field.
`AuthorUpdate.save()` and `BeyondTheBook.save()` now only save, after the owner confirmed it, so
their actions save the draft once and load it once instead of loading it twice. `QueryLetter`
skips a `tagFields` value that is not a list. Its `workspaceName` stays optional in
`QueryLetterSettings`: `nr-settings.yaml` sets it since `601bc2b`, and `Template`, the one place
it goes, treats it as optional. Fastmail now reports an error when a JMAP reply has no answer
for a call. `types/drafts.d.ts` gets a second patch that turns the upstream `{ string: any }`
into a string map (`previewValues` and `configuredValues`). The neutral rewrites listed under
"Checker limitations in source" were made as written, except that the edit prompt's field
names in `ShortLinks` are looked up through a small map of the three fields. `TestRecentRecords`
is deleted. New tests, each failing on `6b5d235`: the missing template sections of
`bear-sender-test.js`, `short-links-test.js` and `query-letter-test.js`, the `shortenPrompt`
and non-list tag field cases, the save and load counts in `template-cancel-test.js`, three
missing reply cases in `fastmail-test.js`, and `scripts/update-drafts-types.test.ts`. No flow
recording moved.

Updated 2026-12-05 (shadowed `draft` round, PR #21): 322 errors in 285 entries.
The 4 `const draft` checker limitations in Author Update and Beyond the Book are cleared and none
added. The locals are now `authorUpdate` and `beyondTheBook`: a top-level `const draft` hid the
Drafts global from every library the run loaded, and the new lint rule
`drafts/no-shadow-drafts-global` keeps it from coming back. Beyond the Book's simulator run
records the same events before and after.

Updated 2026-12-05 (Ulysses save round, `dev`): 321 errors in 284 entries. The last open Content
Pipeline real-bug candidate is cleared and none added. `UlyssesDoc.save()` stops before
`newSheet()` when the document has no text or its destination has no group ID, with one error
that says which is missing and names the destination, then cancels quietly.
`Destinations.lookupGroupID()` reports nothing itself, so that error is the only one.
`PipelineManager` shows no second error when the document already showed one (`errorShown`, as
the database has), and Convert Draft stops when the conversion fails instead of saving a recent
record and reporting success. New tests, each failing on `4a5300f`: the missing text and group ID
cases in `document-failures-test.js` and "Convert Draft, sheet not saved" in
`load-failure-test.js`. The `NocoRecord` candidate is left on purpose. No flow recording moved.

Updated 2026-12-05 (test audit round 1, `dev`): 215 errors in 198 entries. Round 1 of
the test audit deleted five test files and the sections that repeat a flow, which removed 106
test errors and added none: `drafts-document-lifecycle-test.js` (52),
`convert-draft-to-sheet-test.js` (27), `pipeline-workflow-test.js` (23),
`gmail-sender-test.js` (8 to 5) and `fastmail-sender-test.js` (15 to 14). Source errors are
unchanged at 27.

Updated 2026-12-05 (test audit round 2, `dev`): 200 errors in 183 entries. The Content Pipeline
tests that needed rendered settings were rewritten to run under Bun, which cleared 12 test
errors: `recent-records-test.js` (4, folded into `recent-records-match-test.js`),
`document-factory-test.js` (3, merged into `document-failures-test.js`), `settings-test.js` (3)
and `text-utilities-test.js` (2, now slug and title tests). Deleting `TestDoc` cleared 3 source
errors, so source is at 24. `TextUtilities.capitalizeTags`, `Destinations.lookupAction`,
`Destinations.getInfoFromKey` and `DestinationInfo.draftAction` went with it; only tests used
them. One entry changed wording only: the `TextService` fake in `workspace-guard-test.js`.

Updated 2026-12-05 (test audit round 3, `dev`): 166 errors in 150 entries. The last integration
test, `ulysses-document-lifecycle-test.js` (34), became `unit/cp/ulysses-document-test.js`, which
adds none. Tests are at 142 and source at 24. No test is left that assigns inside a callback, so
that pattern, once 190 errors, is at 0. The "Test-only" table below was recounted against the
baseline in this round.

Updated 2026-12-05 (test audit round 4, the UI fake, `dev`): 108 errors in the baseline, 84 in
tests and 24 in source. `MockUI` in `fixtures/mocks.js` now implements `UIService` and replaced
the eight `makeUI()` copies in `unit/nr/`, which cleared the 57 partial-UI-fake errors there and
1 in `workspace-guard-test.js`. Four `query-letter-test.js` settings-literal entries were re-keyed
because their line text changed; they are the same errors.

Updated 2026-12-05 (test audit round 4, the BVR builder and Template stub, `dev`): 90 errors, 66
in tests and 24 in source. `bvrTeam()` in `fixtures/bvr-stubs.js` builds a real `Team` with a
real `Season` over a fixture team file, and `RecordingTemplate` in `fixtures/mocks.js` replaced
five Template stubs. That cleared 18: the partial BVR dependency fakes, the season stubs and the
`forms` fixture without titles. One `query-letter-test.js` entry was re-keyed.

Updated 2026-12-05 (test audit round 4 finished, `dev`): 31 errors, 7 in tests and 24 in source.
Typed fakes for the editor, the Drafts service globals (`fixtures/drafts-globals.js`), Things
(`fixtures/things-fakes.js`) and calendars cleared 59 with one new cast and none re-keyed: tests
assign Drafts globals through `setDraftsGlobals()`, the Things union is narrowed by helpers that
throw on the wrong kind, and settings literals are typed. 70 `any` casts on global assignments
went with them. The "Test-only" table below was rewritten for what is left.

Updated 2026-12-05 (test audit rounds 5 and 6, `dev`): 26 errors, 2 in tests and 24 in source.
`servicecontainer-test.js` (3) cleared when it was cut to the four methods production calls, and
`workspace-guard-test.js` (2) when it built `DraftsDoc` from real dependencies. The settings
check gained a shape: `ThingsSettings.dateMenu` is a `ThingsDateMenu` tuple, so a renamed field
or an unknown button in `nr-settings.yaml` fails the check.

Updated 2026-12-06 (three-step Submit Game Report, `dev`): 25 errors, 2 in tests and 23 in
source. A probe showed `Shortcut.create(name)` and `Shortcut.create(name, "")` behave the same
(`drafts-runtime.md`, "Shortcuts"), so `GameReportSubmission` passes the empty text and the
`Game.ts` entry under "Ambiguous, verify in Drafts" cleared.

Updated 2026-12-06 (`ManagerContext` builder, `dev`): 23 errors, none in tests and 23 in source.
`ManagerContext` in `cp.d.ts` now names what the managers read from each member instead of the
classes: `ManagerDependencies`, `ManagerUI`, `ManagerSettings`, `ManagerDatabase`,
`ManagerStatuses`, `ManagerDestinations`, `ManagerRecentRecords`, `ManagerDocumentFactory`, and
`ManagedDoc` (with `NewDraftDoc` and `ConvertedDoc`) for the document. `ActiveDoc` is
`ManagedDoc | null | undefined`. The real classes still satisfy each one, so a test fake is checked
against the same types, not cast. `managerContextWith()` and `pipelineDocWith()` in
`fixtures/cp-fakes.js` build them, which cleared the 2 partial-context errors and the `any` casts in
`load-failure-test.js` and `pipeline-fields-test.js`. `services`, which no manager read, left the
context. The built JavaScript of the managers did not change.

Updated 2026-12-06 (bug fix round, `dev`): 19 errors, none in tests and 19 in source. The 4 date
arithmetic errors in `record-attendance.js` and `record-attendance-dry-run.js` cleared when their
line was rewritten to rename `oneSecond` to `tenSeconds`, which compares `Date.now()` with
`draft.createdAt.getTime()`.

Updated 2026-12-06 (`vendor/nr.js` checked, `dev`): 19 errors, unchanged. `vendor/nr.js` is the
owner's own helpers, not third-party code, so `tsconfig.json` now lists it in `files`, which
overrides the `vendor` exclude, and `scripts/typecheck.ts` treats only the other vendor files as
third-party. Its global functions have `@param` and `@returns` tags, and its four
`Draft.prototype` methods take their types from the `Draft` interface in
`types/drafts-extensions.d.ts` through `@type {Draft["archive"]}`, so that interface stays the
one declaration. Checking it found 2 errors, both fixed, none baselined: `displayMessage()` passed
`true` as the OK button's value (`addButton("OK")` now, which keeps the button as it was), and
`openCallback()` returned what `DraftsRuntime.fail()` returns (`undefined`, now returned
explicitly). The callers (`BearSender`, `ShortLinks`, `ThingsProjects`, Morning Pages and
`nr-helpers-test.js`) already matched the new types.

Updated 2026-12-29 (`bun check`, `repo-convert`): 19 errors, unchanged. The check moved from the
`typescript` package (5.9) to Bun's built-in checker (TypeScript 7.1), which reports the same 19
with the same messages. It found one new error, fixed: a default callback in
`team-config-test.js` took no parameter while a test passed one that did.

| Group | Errors | Meaning |
|-------|--------|---------|
| Real-bug candidates | 1 | Likely wrong at runtime when the line runs. All production-path and action findings were fixed 2026-12-02, and the legacy code holding the rest was deleted 2026-12-04. The ones the strict types of 2026-12-04 exposed were fixed the same day, and the 31 from the BVR line conversion of 2026-12-05 were fixed that day too. The Content Pipeline documents of 2026-12-05 brought 50, all fixed that day. The shared libraries of 2026-12-05 brought 6; 5 were fixed the same day and 1 is left on purpose. The BVR module of 2026-12-05 brought 4, fixed after the owner's answers the same day. The remaining scripts of 2026-12-05 brought 3, fixed in their fix round the same day |
| Code nothing calls | 0 | The 8 found by the BVR module round of 2026-12-05 were deleted in its fix round the same day |
| Ambiguous, verify in Drafts | 6 | Depends on runtime behavior the definitions do not capture. The `Shortcut.create` text argument was settled by a probe on 2026-12-06 |
| Checker limitations in source | 12 | Valid JavaScript TypeScript cannot follow (10 left of the 21 from the shared libraries of 2026-12-05; the 50 from the BVR module of 2026-12-05 and the 39 from the remaining scripts of 2026-12-05 were rewritten in their fix rounds; the 4 `const draft` errors cleared in the shadowed `draft` round of 2026-12-05, and the 4 date arithmetic errors in the bug fix round of 2026-12-06) |
| JSDoc does not match the code | 0 | Comments are wrong, runtime is fine |
| Test-only | 0 | Test patterns TypeScript cannot follow (214 at baseline; 107 from the remaining scripts of 2026-12-05; test audit rounds 1 to 3 removed 106, 12 and 34 the same day, round 4's typed fakes another 135, and the `ManagerContext` builder of 2026-12-06 the last 2) |
| Settings sources | 0 | A settings source and its declared type disagree. The 8 of 2026-12-04 and the 2 of 2026-12-05 were settled the day they were found |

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

Production data runs through NocoDB (`shared/libraries/nocodb.ts`, loaded by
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

The 18 that needed no owner answer were fixed in the fix round of 2026-12-05, and the missing
values (20) and the conversion into a draft (1) after the owner's answers the same day. The
Ulysses calls made before a sheet has an ID (10) were fixed in the cancel and document ID round
the same day. The last, `UlyssesDoc.save()` calling `newSheet()` with no text or no group ID, was
fixed in the Ulysses save round the same day: it stops with one error that says which is missing.

### Shared libraries (2026-12-05)

Five were fixed in the fix round the same day (see the update note under Error counts), and the
two found by reading: `NocoTable.update()` now adds each record of the PATCH reply, and a cancelled
Author Update prompt no longer makes `.draft` throw. One is left on purpose.

| Errors | Where | What goes wrong | Status |
|--------|-------|-----------------|--------|
| 1 | `nocodb.ts` `NocoRecord` constructor, `data = {}` | A record in a NocoDB reply that has no `fields` would become a record with no `Title` | Left on purpose (2026-12-05): NocoDB's replies always carry `fields`, so the default is never used for a reply |

### BVR module (2026-12-05)

All four fixed after the owner's answers of 2026-12-05: the `system` type is gone, email game
reports get their subject and body, and every email requires a subject line. See the update note
under Error counts.

### Remaining scripts (2026-12-05)

All three were a template file that cannot be read, and all three were fixed in the fix round
the same day: `BearSender`, `ShortLinks` and `QueryLetter` each show one error naming the
template and stop quietly, and `QueryLetter.create()` stops on any falsy letter before it marks
the agent queried.

## Settings sources

The 8 found on 2026-12-04 were settled the same day (see the update note under Error counts). A
new finding means a settings source and its declared type disagree; see "Settings sources" in
`build-tooling.md`.

## Ambiguous, verify in Drafts

These depend on runtime behavior the definitions do not capture. Each can be checked with
the "Eval Draft" action.

| Location | Error | Question |
|----------|-------|----------|
| `Team.archiveNotes()` in `modules/bvr/core/Team.ts`, the `sourceDraft` getter in `modules/nr/QueryLetter.ts` | `Draft.query` expects 5-7 arguments, got 3 | Upstream marks `omitTags` and `sort` required. `QueryLetter` is recent, tested code, which suggests Drafts accepts the short form. If so, loosen the definition in `types/drafts-extensions.d.ts`. |
| `AuthorUpdate.#getMonths()` in `modules/cp/templates/AuthorUpdate.ts` (2) | `format` does not exist on `Date` | Answered 2026-12-06: Drafts loads Date.js, so `format()` exists (`drafts-runtime.md`, "Drafts API return values"). What is left is to declare the Date.js methods in `types/drafts-extensions.d.ts`, which clears both entries. |
| `DraftsUI.buildMenu()` in `shared/libraries/DraftsUI.ts` (2) | `prompt.title` and `prompt.message` get `undefined` when a menu has none | Menus without a message exist (CriticMarkup). Does Drafts show an empty message or the word "undefined"? If empty, pass `?? ""` or loosen the definition. |

## Checker limitations in source

Valid JavaScript that TypeScript cannot follow without annotations or a rewrite.

| Pattern | Errors | Detail |
|---------|--------|--------|
| `this.constructor.X` | 0 | TypeScript types `this.constructor` as `Function`, so static fields read through it are unknown (TypeScript issue #3841). A `.ts` class declares `declare ["constructor"]: typeof ClassName;`, which emits nothing (`ContentPipeline`, `BVR`, the documents, `CloudFS` and since 2026-12-05 the shared libraries, `Sport` and `GoogleForm` do). `Settings.basePath`, which read a static `Settings` never had, was deleted 2026-12-05. The last five, in `AuthorUpdate`, `BeyondTheBook`, `fastmail` and `PushoverAlert`, cleared when those files became `.ts` on 2026-12-05. |
| `Settings` fields | 0 | `Settings` copies keys from JSON with `Object.assign(this, ...)`. The fields exist only at runtime. `Settings` declares the three it reads itself since 2026-12-05, and `AuthorUpdate` and `BeyondTheBook` name their settings shape where the file loads since the shared libraries round of 2026-12-05. |
| Setters that return a value | 0 | The three document setters were rewritten 2026-12-05, and `TestDoc`, which held the last two, was deleted in test audit round 2 the same day. |
| Date arithmetic | 0 | `record-attendance.js` and `record-attendance-dry-run.js` compare `Date.now()` with `draft.createdAt.getTime()` since the bug fix round of 2026-12-06, when `oneSecond = 10000` was renamed `tenSeconds`. The two date sorts in `WeeklySchedule.ts` compare `.getTime()` since the BVR module fix round of 2026-12-05. |
| `const draft` in actions | 0 | `beyond-the-book.js` and `author-update.js` declared their own top-level `draft`, which hid the Drafts global from every library the run loaded. Renamed to `beyondTheBook` and `authorUpdate` on 2026-12-05; `drafts/no-shadow-drafts-global` now rejects such a name. |
| `Draft.prototype.isMorningPage` | 2 | `morning-pages.js` extends `Draft` locally. TypeScript ignores prototype assignments on declared classes. |
| Other inference | 0 | The `doc == false` comparison in `DocumentFactory` was dropped 2026-12-05. |
| Content Pipeline and BVR conversions (2026-12-04) | 0 | All 11 rewritten in the menu steps round of 2026-12-04. |
| BVR line conversion (2026-12-05) | 0 | The other 42 were rewritten or deleted on 2026-12-05, and the last, `Template.draft`, cleared when `Template` became `.ts`. |
| Content Pipeline documents (2026-12-05) | 0 | 13 were rewritten 2026-12-05. The last, `TestDoc` not being a `PipelineDoc`, went when `TestDoc` was deleted in test audit round 2. |
| Shared libraries (2026-12-05) | 10 | 11 were rewritten in the fix round of 2026-12-05. The rest are below the table. |
| BVR module (2026-12-05) | 0 | All 46, and the 4 date sorts in the Date arithmetic row, were rewritten in the fix round of 2026-12-05. See the update note under Error counts. |
| Remaining scripts (2026-12-05) | 0 | All 39 were rewritten in the fix round of 2026-12-05. See the update note under Error counts. |

The BVR line checker limitation (`Template.draft` in `PracticePlan`) cleared when `Template`
became `.ts` on 2026-12-05.


The shared library checker limitations left, by fix (the definitions, filter, constructor,
two-step object and caller-guard groups were rewritten in the fix round of 2026-12-05):

- **One menu item shape for every type (8, the `prompt.add...()` calls in `DraftsUI.buildMenu()`).** `MenuItemData` makes `label`
  optional because buttons have none, so every `prompt.add...()` call gets `string | undefined`.
  A union per item type does not clear them without a behaviour change: `buildMenu()` gives every
  item the same defaults, so a switch still gets `initialValue = ""` and a picker an undefined
  `selectedRows`, which the union would report on the same lines. Settle those two defaults
  first, then split the type.
- **A file read with no shape (1, the `cpUI` factory in the `ContentPipeline` constructor).** `settings.ui` is `unknown`, and
  the pipeline's `UIService` has no section types. Typing `cpUI` as `UIService<CPUISettings>`
  changes the type of every pipeline `#ui` and re-keys four baselined test casts, and no pipeline
  code reads a section through it (only `AuthorUpdate` and `BeyondTheBook` do, through their own
  `DraftsUI`). Left until Phase 7 types the mocks.
- **A generic return (1, `DraftsUI.settings()`).** `settings()` returns `{}` when the UI was built with
  no settings, which the checker cannot match to a section. No caller reads settings from such a
  UI. Leave it, or give a settings-less `DraftsUI` its own type.

The remaining scripts checker limitations were all rewritten in the fix round of 2026-12-05:
`#authorize()` returns the credential and the constructor assigns the fields (`fastmail`,
`gmail`, `kutt`); Fastmail tests `success === false`, passes the session into `#call()` and
reports a call with no answer; the filters are type predicates; the always-matching patterns
read `?.[0] ?? ""`, and `MustachePrompt.offsetDate()` returns a copy of the date when the
offset does not match; `ThingsParser` sets its dynamic fields with `Object.assign`;
`QueryLetter.create()` and `WhatsForLunch.show()` read their draft once and pass it on;
`QueryLetter` skips a `tagFields` value that is not a list; `ShortLinks` stops with an error when
`shortenPrompt` has no text field and reads the edit prompt's fields through a map of the three
names; and the three one-line rewrites and the `previewValues` definitions patch went in as
listed.

## Code nothing calls

None left. The 8 found by the BVR module round of 2026-12-05 (the message getters nothing read and
`BVRUtilities`' instance methods) were deleted in its fix round the same day.

`modules/cp/records/TestRecentRecords.ts`, which nothing required or named, was deleted in the
fix round of 2026-12-05.

## JSDoc does not match the code

No errors left where a `@returns` or `@param` tag disagrees with what the code does. The
code is the source of truth, so a tag that disagrees is fixed, not the code (see "Types go in the
signature" in the `drafts-change-workflow` skill).

- **Menu managers return action objects, not booleans.** Fixed 2026-12-01 in the comment
  sweep: the `@returns` tags in `StatusManager`, `NavigationManager`, `MenuOrchestrator`,
  `DocumentManager` and `PipelineManager` now name the `{ action: ... }` objects and the
  `void` from `context.cancel()`, which cleared 13 baseline errors.
- **`PushoverAlert.js:39`** passed `{}` where a string map is expected. Fixed 2026-12-05: its
  parameters are typed `Record<string, string>`.

## Test-only

None are left (2026-12-06). The 294 of 2026-12-05 went by deleting tests that repeated a flow or
tested a fake (152) and by typed shared fakes (135). The last 2 were tests that passed a partial
`ManagerContext`, which named classes with `#private` fields that no fake can match. `ManagerContext`
now names interfaces of what the managers read, and `managerContextWith()` in `fixtures/cp-fakes.ts`
builds a checked fake.

## Fixed in the definitions

These were definition problems, fixed in `types/` and not baselined. See
`types/README.md`.

- **CommonJS detection.** TypeScript treats any `.js` file that calls `require("x")` as
  a module, which hid every class from every other file. The checker rewrites
  `require(` to `Require(` in a temporary copy, so files stay scripts. No compiler option does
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

- `Draft.prototype.archive()` in `src/Scripts/vendor/nr.js` set `this.isAchived`, a
  misspelling of `isArchived`. `draft.archive()` from `nr.js` therefore does not archive. The vendor
  folder was excluded from checking. Fixed in the bug fix round of 2026-12-06, and
  `nr.js` has been checked since the same day.
