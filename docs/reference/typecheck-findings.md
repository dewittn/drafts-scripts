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

| Group | Errors | Meaning |
|-------|--------|---------|
| Real-bug candidates | 36 | Likely wrong at runtime when the line runs. All production-path and action findings were fixed 2026-12-02, and the legacy code holding the rest was deleted 2026-12-04. The 36 came with the strict types of 2026-12-04 and wait on the owner's answers |
| Ambiguous, verify in Drafts | 7 | Depends on runtime behavior the definitions do not capture |
| Checker limitations in source | 65 | Valid JavaScript TypeScript cannot follow |
| JSDoc does not match the code | 1 | Comments are wrong, runtime is fine |
| Test-only | 171 | Test patterns TypeScript cannot follow (214 at baseline) |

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

Known bugs exposed by the strict types of the converted files. Each goes wrong only on a
path the code does not guard. Do not fix them in a conversion round; the question column
names the owner question each one waits on.

| Errors | Where | What goes wrong | Owner question |
|--------|-------|-----------------|----------------|
| 19 | `PipelineManager` (`addDocument`, `addDefaultNotes`, `convertDraft`), `StatusManager.syncStatusFromDatabase`, `DocumentManager.create`, `ContentPipeline.createNewDoc` | A document that fails to load or be created is used anyway: the error banner shows, then the action stops with a script error | Should an action stop quietly after its error message? |
| 1 | `MenuOrchestrator.showDocumentsByStatus` | A failed status pick (`undefined`) goes into the database query | Same |
| 1 | `NavigationManager.getPublishedPostURL` | On a NocoDB error, Get URL reads `records[index]` of nothing and stops with a script error after the banner | Same |
| 5 | `PipelineManager.addDefaultNotes` | Reads `settings.addSheetToPipeline`, which `cp/settings.yaml.tpl` does not have. No action calls it | Delete "add default notes to a sheet"? |
| 1 | `PipelineManager.addDefaultNotes` | Calls `attachDefaultNotes()`, which only `UlyssesDoc` has | Same |
| 1 | `RecentRecords.retrieveRecentFromDatabase` | Calls `fields()`, `maxRecords()` and `select()`, which `NocoController` lacks (only `MockDatabase` has them). No callers | Delete it? |
| 1 | `src/Actions/cp/get-url.js` | Copies the result of `getPublishedPostURL()` to the clipboard even when the menu was cancelled and the result is `undefined` | Should a cancelled Get URL leave the clipboard alone? |
| 2 | `RecentRecord` `title`, `id` | The constructor takes `null` (`RecentRecords.delete()` passes null entries) but these getters do not handle it | Can the recent-records file hold empty entries? |
| 2 | `BaseManager.throwDBError`, `ContentPipeline.#throwDBError` (unused) | Write into `db.stackTrace`, which is `undefined` until the database records an error. `NocoController` sets it before every error it reports, so this is low risk | None. Default fix: `{ ...this.db.stackTrace, parentFunction }`, and delete the unused private copy |

### BVR conversion (2026-12-04)

| Errors | Where | What goes wrong | Owner question |
|--------|-------|-----------------|----------------|
| 1 | `Team.insertPlayerName` (`Team.ts:357`) | A team with no roster draft ID (none in teams.yaml and none in its season, as for MS Girls Basketball today) looks up `Draft.find(undefined)` and stops with a script error on `.tasks` | Should Insert Player Name say "no roster draft" instead, as Update Roster does? |
| 1 | `Team.#queueThingsProject` (`Team.ts:432`) | If the game-day or end-of-season project template creates no draft, "Things Parser" is queued with no draft | None. Default fix: stop with an error when `projectTemplate.draft` is undefined |
| 1 | `PracticePlan.templateFile` (`PracticePlan.js:110`) | When the old `practicePlans.json` has a `practicePlanFile` key, the template name comes from `team.templateFile`, which `Team` does not have, so it becomes `bvr/undefined` | Is `practicePlanFile` still set anywhere? If not, delete the branch |

## Ambiguous, verify in Drafts

These depend on runtime behavior the definitions do not capture. Each can be checked with
the "Eval Draft" action.

| Location | Error | Question |
|----------|-------|----------|
| `src/Scripts/modules/bvr/core/Team.ts:338`, `src/Scripts/modules/nr/QueryLetter.js:43` | `Draft.query` expects 5-7 arguments, got 3 | Upstream marks `omitTags` and `sort` required. `QueryLetter` is recent, tested code, which suggests Drafts accepts the short form. If so, loosen the definition in `types/drafts-extensions.d.ts`. |
| `src/Scripts/modules/bvr/core/Game.js:539` | `Shortcut.create` expects 2 arguments, got 1 | Same question for the `text` argument. |
| `src/Scripts/modules/cp/templates/AuthorUpdate.js:82,85` | `format` does not exist on `Date` | Not declared anywhere. Drafts may bundle a date library that adds it. The upstream docs use `(3).days().fromNow()`, which is Date.js syntax. If it exists, declare it. If not, this template throws. |
| `src/Scripts/modules/bvr/core/Game.js:568` | `templateTags` does not exist on `TmplSettings` | `TmplSettings` builds its fields dynamically, so this is likely fine. |
| `src/Scripts/modules/bvr/core/Team.ts:381` | `Draft.find()` gets `string \| undefined` | Update Roster on a team with no roster draft ID calls `Draft.find(undefined)`, then shows "has no roster draft" if the result is undefined. Check that `Draft.find(undefined)` returns undefined rather than throwing. If it does, the code is fine and a guard before the call would only make that explicit. |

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
| Content Pipeline conversion (2026-12-04) | 10 | Checker limitation. Runtime is fine; each needs a rewrite, which a conversion round may not make. The rewrites are listed below the table. |
| BVR conversion (2026-12-04) | 2 | Checker limitation, rewrites below the table. `Team.globalTemplateTags` reads the private `#bvr`, which the constructor always sets through `teamsData`. `BVR.cleanUpName` indexes a regex match, and every caller passes a task line, which always matches. |

Rewrites that clear the Content Pipeline checker limitations. All but the last are
behavior-neutral; the equivalence gate will not pass them, so verify with `bun run test`
and the flow recordings instead.

- `ServiceContainer.get` (2): replace the `has()` check and the destructuring with
  `const registration = this.#factories.get(name); if (registration == undefined) throw new Error(...); const { factory, singleton } = registration;`.
- `Statuses.#titleCase` (3):
  `return str.toLowerCase().split(" ").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");`.
- `DocumentManager.#removeFromPipeline` (1): take the document as a parameter,
  `#removeFromPipeline(doc: PipelineDoc)`, and call it from `delete()` as
  `this.#removeFromPipeline(this.activeDoc)`, where `delete()` has already checked it.
- `MenuOrchestrator.showDocumentsByStatus` (1): `if (records == undefined || this.db.databaseError)`.
  `retrieveRecordsByField()` returns `undefined` only together with a database error.
- `PipelineManager.#restorePipelineTags` (1): `record?.Status`. `docIsInPipeline()` returning
  true means `currentRecord` is set, so every reachable path is unchanged.
- `NavigationManager.routeToFunction` (1): `const routeArgs = Array.isArray(args) ? args : [args];`
  and return `{ action: name, args: routeArgs }`.
- `Team.globalTemplateTags` (1): `return this.bvr.globalTags;`. The getter returns the same object,
  because the constructor reads `teamsData` through `this.bvr` before anything else.
- `BVR.cleanUpName` (1): `const [textToClean] = text.match(regex) ?? [""];`. Every caller passes a
  task line, which always matches, so only an input that cannot happen changes (from a script
  error to an empty name).
- `ContentPipeline.#functionToRunNext` (1): not neutral, and it waits on the owner's list
  of menu steps. Keep the allowed names in one `as const` array, type `Route.action` as
  its union, check the button value against it in `NavigationManager.routeToFunction`
  (showing an error for an unknown name instead of the current script error), and call
  through a table of those methods.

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
| Fakes against the typed BVR dependencies (2026-12-04) | 9 | Partial fakes now meet typed parameters and setters: `game-cancellation-test.js` and `team-email-test.js` pass `{ bvr: { ui }, team, tmplSettings }` objects with only what the code under test reads (4), `season-storage-test.js` (3) and `team-actions-test.js` (1) assign a stub to `team.season`, and `attendance-form-test.js` assigns a fake draft to `attendance.attendanceDraft` (1). A fake object cannot match a class with `#private` fields, so only Phase 7 typed doubles clear them. |
| Fakes and mocks against the typed Content Pipeline (2026-12-04) | 12 | Left after type-only annotations, because clearing them would change what the test does. Six `/** @type {MockX} */` casts on a mock taken back from the container (`drafts-document-lifecycle-test.js`, `pipeline-workflow-test.js`, `document-factory-test.js`, `recent-records-test.js` twice, `ulysses-document-lifecycle-test.js`): the mocks lack members of `UIService`, `PipelineDatabase`, `PipelineFileSystem` and `UlyssesService`, and Phase 7 closes that. Three that break the contract on purpose to test the guard: `servicecontainer-test.js:140` (a string as factory) and `recent-records-test.js:156,178` (a document without `docID`, one without `title`). Three partial fakes: `document-delete-test.js` and `pipeline-add-test.js` (a `ManagerContext` with only what the method touches), `recent-records-match-test.js` (dependencies without `database`) |
| Other | 8 | `settings-test.js` reads dynamic `Settings` fields (3). `servicecontainer-test.js` adds an undeclared `dependency` field (2). `mocks.js:401` passes a number to `parseInt`. `pipeline-workflow-test.js:260` compares `false === true`. `text-utilities-test.js` reads a variable before assignment. |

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
