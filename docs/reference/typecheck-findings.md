# Type Check Findings

Status: Baseline recorded 2026-10-16, Phase 1 of the TypeScript migration
Checker: `bun run typecheck` (`scripts/typecheck.ts`), TypeScript 5.9.3, `strict: false`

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

| Group | Errors | Meaning |
|-------|--------|---------|
| Real-bug candidates | 19 | Likely wrong at runtime when the line runs. All production-path and action findings were fixed 2026-12-02. What remains is legacy/Airtable and the unused `ulysses.js` |
| Ambiguous, verify in Drafts | 6 | Depends on runtime behavior the definitions do not capture |
| Checker limitations in source | 75 | Valid JavaScript TypeScript cannot follow |
| JSDoc does not match the code | 15 | Comments are wrong, runtime is fine |
| Test-only | 150 | Test patterns TypeScript cannot follow (214 at baseline) |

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
bvr modules must stay correct. Entries tagged **legacy/Airtable** sit on the Airtable
path, which production no longer uses. They are recorded for completeness and need no
action.

### Production paths: Content Pipeline, bvr, NocoDB

All fixed 2026-12-02. See the update note under Error counts.

### Actions

All fixed 2026-12-02.

### Legacy/Airtable

| Location | Error | Interpretation |
|----------|-------|----------------|
| `Library/Scripts/shared/libraries/airtable-v2.js:207` | Cannot find name `value` | **legacy/Airtable.** `view(vaule)` misspells its parameter. Calling `.view()` throws a ReferenceError. |
| `Library/Scripts/shared/libraries/airtable-v2.js:48` | `defaultBaseID` does not exist | **legacy/Airtable.** Reads `this.defaultBaseID`, but the field is private `#defaultBaseID`. Base `"default"` resolves to undefined. |
| `Library/Scripts/modules/cp/databases/AirTableDB.js:22` | Getter must return a value | **legacy/Airtable.** `get debug()` has no `return`. `ContentPipeline` always uses `NocoController`, so this class is not loaded in production. |

### Dead code

| Location | Error | Interpretation |
|----------|-------|----------------|
| `Library/Scripts/shared/libraries/ulysses.js` (14 errors) | Undeclared names, `"cancel"` status | Implicit globals (`targetId`, `callbackAction`, `baseURL`), a status check against `"cancel"` where Drafts reports `"cancelled"`, and JSDoc typing `keywords` as a string. No file requires `ulysses.js`. `ulysses-v2.js` replaced it. |

## Ambiguous, verify in Drafts

These depend on runtime behavior the definitions do not capture. Each can be checked with
the "Eval Draft" action.

| Location | Error | Question |
|----------|-------|----------|
| `Library/Scripts/modules/bvr/core/Team.js:254`, `Library/Scripts/modules/nr/QueryLetter.js:43` | `Draft.query` expects 5-7 arguments, got 3 | Upstream marks `omitTags` and `sort` required. `QueryLetter` is recent, tested code, which suggests Drafts accepts the short form. If so, loosen the definition in `types/drafts-extensions.d.ts`. |
| `Library/Scripts/modules/bvr/core/Game.js:539` | `Shortcut.create` expects 2 arguments, got 1 | Same question for the `text` argument. |
| `Library/Scripts/modules/cp/templates/AuthorUpdate.js:82,85` | `format` does not exist on `Date` | Not declared anywhere. Drafts may bundle a date library that adds it. The upstream docs use `(3).days().fromNow()`, which is Date.js syntax. If it exists, declare it. If not, this template throws. |
| `Library/Scripts/modules/bvr/core/Game.js:568` | `templateTags` does not exist on `TmplSettings` | `TmplSettings` builds its fields dynamically, so this is likely fine. |

## Checker limitations in source

Valid JavaScript that TypeScript cannot follow without annotations. These need types or
JSDoc in Phases 4 and 5. Do not "fix" them now.

| Pattern | Errors | Detail |
|---------|--------|--------|
| `this.constructor.X` | 28 | Three are in `airtable-v2.js` (legacy/Airtable). TypeScript types `this.constructor` as `Function`, so static fields read through it are unknown (TypeScript issue #3841). One instance hides a real gap. `Settings.basePath` at `Library/Scripts/modules/cp/filesystems/CloudFS.js:127` reads a static that `Settings` does not define, so it is always undefined. Nothing reads it today. |
| `Settings` fields | 11 | `Settings` copies keys from JSON with `Object.assign(this, ...)`. The fields exist only at runtime. A typed settings interface fixes this in Phase 4. |
| `airtable-v2.js` responses | 16 | **legacy/Airtable.** JSDoc types the response as `boolean \| {success, data}`, so `.success` is not provable. Ambiguous data shape. No action needed while Airtable is unused. |
| Setters that return a value | 5 | `BearDocument.js:66`, `DraftsDocument.js:63`, `TestDocument.js:24,40`, `UlyssesDocument.js:67`. The return value is discarded. Harmless. |
| Date arithmetic | 4 | `new Date() - draft.createdAt` in `record-attendance.js:2` and `record-attendance-dry-run.js:5`. Valid JavaScript that TypeScript rejects. Separately, `oneSecond = 10000` is ten seconds. |
| `const draft` in actions | 4 | `beyond-the-book.js:4` and `author-update.js:3` declare their own `draft`, shadowing the Drafts global. That works at runtime. The checker then types it as the global `Draft`. |
| `Draft.prototype.isMorningPage` | 2 | `morning-pages.js` extends `Draft` locally. TypeScript ignores prototype assignments on declared classes. |
| Other inference | 2 | `DocumentFactory.js:49` compares a document with `false`. `DraftsDocument.js:260` reads `.draft` after an undefined guard TypeScript cannot see. |

## JSDoc does not match the code

2 errors where a `@returns` or `@param` tag disagrees with what the code does. The
code is the source of truth. Since 2026-11-20, a change that touches one of these files corrects
its tags (see "JSDoc on shared public methods" in the `drafts-change-workflow` skill); the rest
wait for Phase 5 of the migration plan (renumbered 2026-12-03).

- **Menu managers return action objects, not booleans.** Fixed 2026-12-01 in the comment
  sweep: the `@returns` tags in `StatusManager`, `NavigationManager`, `MenuOrchestrator`,
  `DocumentManager` and `PipelineManager` now name the `{ action: ... }` objects and the
  `void` from `context.cancel()`, which cleared 13 baseline errors.
- **`AirTableDB.js:27`** (legacy/Airtable) assigns to a field whose JSDoc type does not match.
- **`PushoverAlert.js:39`** passes `{}` where JSDoc expects a string map.

The two `keywords` errors in `ulysses.js` are the same kind of mismatch. They are counted
with that file's row under real-bug candidates.

## Test-only

| Pattern | Errors | Detail |
|---------|--------|--------|
| Assigned inside a callback | 133 | `let x; test.assertDoesNotThrow(() => { x = ... })`. TypeScript does not see assignments inside callbacks, so `x` stays `undefined` or `never`. This happens even with `strictNullChecks` off. A JSDoc `/** @type {MockUI} */` on the `let` fixes it, as in `mockui-test.js` (was 190). |
| Stubbing Drafts globals | 9 | Tests reassign `Draft`, `HTTP`, `Credential`, `Template`, and `draft` to install stubs. That is valid at runtime but not for declared classes and constants. |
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
- **`Airtable` clash.** Removed the official declaration by patch.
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

- `Library/Scripts/vendor/nr.js:36` sets `this.isAchived`, a misspelling of
  `isArchived`. `draft.archive()` from `nr.js` therefore does not archive. The vendor
  folder is excluded from checking.
