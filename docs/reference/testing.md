# Testing

How the tests are organized, how to run them, and how to write one that earns its place. The runner and the Drafts simulator are described in [Build and Tooling](build-tooling.md#test-runner). This page does not repeat them.

## Kinds of test

| Kind | Where | Runs with | What it is for |
|---|---|---|---|
| Unit | `Library/Tests/unit/<area>/<subject>-test.js` | `bun run test` | One class or function, built for real, through the branches and edge cases no flow reaches |
| Flow | `Library/Tests/flows/<area>/<flow>-flow-test.js`, with its recording `<flow>.events` beside it | `bun run test` | A whole production action run in the Drafts simulator, compared line for line with its recording |
| Tooling | `scripts/**/*.test.ts` | `bun run test:scripts` | The Bun tooling itself, the simulator included. Written with `bun:test` |

The areas are `bvr`, `cabin23`, `cp`, `nr` and `shared`. Shared fakes and simulator worlds live in `Library/Tests/fixtures/`.

Flows and unit tests do different jobs. A flow shows the main path of an action and every flow a change to shared code reaches. Unit tests catch what a flow does not run: error paths, cancels, odd input, other settings.

## Running

- `bun run test` runs every file ending in `-test.js` under `unit/` and `flows/`. Each file runs in its own fresh context, so globals never leak between files.
- `bun run test <filter>...` runs only the files whose path contains one of the filters, such as `bun run test recent-records cp/update-status`.
- `bun run test --record <filter>` writes the recordings of the matched flow tests instead of comparing them. Read the diff before committing: a recording of wrong behavior makes the bug the expected result.
- `bun run test:scripts` runs `bun test` over `scripts/`.

`bun run test` prints one line per file, marked as passed, failed (with the failing assertions under it) or "needs Drafts", then the count of each. It exits with 1 only when a file failed.

**"Needs Drafts"** means the file threw a `ReferenceError`, or an error reading "`<name>` is not defined". The test used a Drafts global nothing stands in for (`app`, `Draft`, `editor`, ...), or tried to write through the runner's read-only `FileManager`. The file stops at that line, never reaches its assertions, and does not fail the run. No test reports it today, and none should. Give the test the fake it lacks, or test the code through a flow.

To check how Drafts itself behaves, use the Eval Draft probe in [Drafts Runtime Behavior](drafts-runtime.md#testing-inside-drafts-with-the-eval-draft-action). It is not a place to keep tests.

## Where a new test goes

- Add to the file that already tests the class when there is one. Otherwise create `unit/<area>/<subject>-test.js`. The runner only picks up names ending in `-test.js`.
- A new or changed production workflow gets a flow: `flows/<area>/<flow>-flow-test.js`.
- Require paths are relative to `Library/Scripts/`, from every file, because Drafts resolves them from there. Name the `.js` file even when the source is `.ts`. The runner reads `src/`, never the build output.

| Requiring | Write |
|---|---|
| A fixture | `require("../Tests/fixtures/assertions.js")` |
| A module | `require("modules/cp/core/RecentRecords.js")` |
| A shared library | `require("shared/libraries/ulysses-v2.js")` |
| An action | `require("../Actions/nr/<file>.js")` |

The runner falls back to the requiring file's own folder, so `../../fixtures/assertions.js` can pass locally and fail in Drafts. `bun run lint` reports it (`drafts/require-path` in [Lint Rules](lint-rules.md)). Tests are also type-checked by `bun run typecheck`.

## Writing a unit test

`unit/cp/recent-records-match-test.js`, `unit/nr/email-draft-test.js`, `unit/cp/destinations-test.js` and `unit/cp/ulysses-document-test.js` are good models. In short:

```javascript
require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("modules/cp/core/RecentRecords.js");

const test = new TestAssertions("RecentRecords");

function recentWith(entries) {
  return new RecentRecords({
    ui: createMockUI(),
    fileSystem: { read: () => ({ Content: entries }), write: () => true },
    tableName: "Content",
    settings: { recentDocsFile: "recentRecords.json" },
  });
}

const doc = { title: "Essay", scrubbedTitle: "Essay", recordID: 1, docID: "doc-1", docIDType: "DraftsID", destination: "Coto.Studio", status: "Writing" };

test.section("save()");

const recent = recentWith([]);
test.assertEqual(recent.save(doc), true, "save() reports the write");
test.assertEqual(recent.records[0].fields.Destination, "coto.studio", "the destination is saved in lowercase");
test.assertEqual(recentWith([]).save({ ...doc, title: undefined }), false, "a document with no title is not saved");

test.summary();
```

- **Build the real class.** Call its constructor with its dependencies, as a plain object or through `DependencyProvider`. Do not build `ContentPipeline` or `BVR` to reach a class: their constructors load a workspace through `DraftsRuntime`, which reads `app`.
- **Errors make an error draft.** Every error shown through the real `DraftsUI` goes to `ErrorDraft`, which needs `Draft`, `strftime` and `/Library/Data/error-draft.json`, and queues Open Error Draft through `Action` and `app`. A unit test that lacks one of those globals gets the banner, clipboard and cancel with no error draft, and a line in the console. The runner's `FileManager` serves `/Library/Data/error-draft.json` from the tracked `error-draft.yaml`, so the result is the same with or without a sync. `unit/shared/error-draft-test.js` fakes `FileManager` with its own settings, so its assertions do not depend on the owner's wording. In flows, every world seeds the settings, so an error shows as the error draft being saved, its opener queued, and the opener's run.
- **Fake only Drafts and outside services.** Install a missing Drafts global with `setDraftsGlobals()` from `fixtures/drafts-globals.ts` before the code calls it, as `unit/nr/fastmail-sender-test.js` does: `setDraftsGlobals({ app: new RecordingApp(), context: new RecordingContext() })`. Fake a service such as Ulysses, NocoDB or Fastmail at the class the code calls, and let everything between the test and that fake be real.
- **Read settings from tracked sources.** `loadRepoYAML("cp/destinations.yaml")` parses a committed YAML file under `Library/Data/` the way the build does. It refuses a `.yaml` that has a `.yaml.tpl` beside it. Settings with secrets or contact details come from fictional copies in `fixtures/`, read with `FileManager.createCloud().readString("Library/Tests/fixtures/...")` or `readJSON`. `unit/cp/settings-test.js` points the code's `FileManager` at fixture files this way.
- **Never read rendered settings.** Do not read a `.json` under `Library/Data/`, or a `.yaml` with a `.yaml.tpl` beside it. Those files hold secrets and personal data, and they do not exist in a fresh clone.
- **End with `test.summary()`.** It throws when any assertion failed, and that is what fails the file. A file without it passes whatever happens.
- **Name the behavior.** Each message says what should be true ("a document with no title is not saved"), so a failure reads as a sentence.

| `TestAssertions` method | Passes when |
|---|---|
| `assert(condition, message)` | `condition` is truthy |
| `assertEqual(actual, expected, message)` | `actual === expected` |
| `assertDeepEqual(actual, expected, message)` | Both give the same `JSON.stringify` |
| `assertLines(actual, expected, message)` | Two lists of lines match. A failure prints a line diff |
| `assertTruthy`, `assertFalsy`, `assertNullish`, `assertNotNullish` | The value is truthy, falsy, `null` or `undefined`, or neither |
| `assertThrows(fn, message, expectedError)` | `fn` throws, with `expectedError` in the message when given |
| `assertDoesNotThrow(fn, message)` | `fn` does not throw |
| `assertIncludes(array, value, message)`, `assertArrayLength(array, length, message)` | The array holds the value, or has that length |
| `assertHasProperty(object, property, message)` | The object has that own property |
| `assertType(value, type, message)` | `typeof value`, or `value.constructor.name` for an object, equals `type` |

`section(name)` and `info(message)` only print. An `info()` line is not an assertion.

## Shared fakes

Check here, and in the tests beside yours, before writing a new fake.

The fakes are `.ts` and the tests stay `.js`: as TypeScript scripts the fakes share one global scope with the tests, so the language server sees their types and finds the tests that call production code, while tests renamed to `.ts` would collide in that scope. Require a fake by its `.js` name, like any `.ts` source.

`FakeHTTP` and `FakeCallbacks` are kept apart from the simulator's reply fakes in `scripts/lib/simulator/services.ts` on purpose. The simulator matches a reply to its request by URL. A unit test queues replies in order and asserts on whole requests.

| File | Gives | Use it for |
|---|---|---|
| `assertions.ts` | `TestAssertions` | Every test |
| `mocks.ts` | `createMockUI({ answers, answersByTitle, settings })`: a `MockUI` that implements `UIService`. A prompt takes its answer by menu title, otherwise the next one in `answers`; each answer is `{ shown, button, fieldValues }`. An unanswered menu is cancelled and an unanswered yes/no is "no". It records `menus`, `yesNos`, `pages`, `inserted` and `allMessages`, `messages(type)` lists the messages of one type, and `cancels` counts `displayErrorMessage` calls, which stop a real run | Any class that takes a `ui` |
| `mocks.ts` | `createMockDatabase(records, { shouldFail })`: keeps records by `docID` and records each query | A CP class that takes a database |
| `bvr-stubs.ts` | `bvrTeam(teamID, { ui, bvr, season, file, openDraft })`: a real `Team` from `fixtures/bvr/teams-levels.json`, with the real `Season` over a team file from `teamFileWith(teamID, season)`, so `team.dependencies` is what production code receives. `mockBVRUI(answersByTitle, yesNo)`: a `MockUI` whose `settings()` reads `bvr/ui.yaml`. `savable(data)`: a copy of `data` whose `save()` counts into `saves`. `fakeDraft(uuid, content, tags)`: a draft with `lines`, `hasTag()`, `append()` and an `update()` counter. `seasonTestBVR(teamFilePath, ui)` and `seasonTestTeam(bvr, overrides)`: a plain BVR and team around the real `Season`, with known staff initials, a `pinned` list and a `linksFile` that counts its saves; `seasonTeamFile()` is the savable `fixtures/bvr/team-file.json`; `SeasonRecordingTemplate`, assigned to the `Template` global, gives the roster and season record drafts fixed IDs | BVR classes; the season fakes are for `Season`, Start New Season and Edit Season (`season-storage-test.js`, `season-setup-test.js`) |
| `mocks.ts` | `RecordingTemplate`: assign it to the `Template` global. Each template made is kept in `RecordingTemplate.made` with its `settings`, a `draftID`, and the `steps` called on it (archive, flag, save, activate) | Code that makes a draft from a template |
| `drafts-globals.ts` | `setDraftsGlobals({ name: fake })`: assigns Drafts globals through `globalThis` in one place. `useEditor(text, [start, length])`: installs a `RecordingEditor` that holds `text` and the selection and edits them as the editor does. `RecordingApp`: records `opened` URLs, `queued` actions, `copied` clipboard writes and messages. `RecordingContext`: records `stops` as cancel or fail. `useWorkspaces(saved, showing)`: installs workspaces and a recording window for code that loads a workspace. `FakeCredentials(values)`, `FakeHTTP(replies)` (answers each request with the next queued reply and records `requests`) and `FakeCallbacks({ responses, succeeds, failsWith })` (records every callback `opened`; with `succeeds: false` each one ends with the `failsWith` status, `"error"` unless given) | Any Drafts global a test fakes: editor actions, service libraries, code that cancels or queues |
| `things-fakes.ts` | `useThingsFakes()`: typed `TJSProject`, `TJSTodo`, `TJSHeading`, `TJSChecklistItem` and `TJSContainer` fakes plus `strftime`. `thingsProject(item)` and `thingsTodo(item)` narrow an item and throw on the wrong kind | `ThingsParser` and anything that builds Things items |
| `bvr-stubs.ts` | `calendarEvent(title, start, options)`, `FakeCalendar` and `useCalendars({ name: events })`: typed events and calendars whose `events(start, end)` returns what overlaps the window | BVR code that reads a calendar |
| `cp-fakes.ts` | `managerContextWith({ ui, settings, database, statuses, destinations, recentRecords, documentFactory, activeDoc })`: a `ManagerContext` for a CP manager. Each member you pass is used as it is and is checked against its `Manager*` type in `cp.d.ts`; a member you leave out does nothing (a `MockUI`, `cp/ui.yaml`, an empty `MockDatabase`, menus that cancel). To change one method of a default, spread it: `{ ...context.statuses, select: () => "Editing" }`. `pipelineDocWith(fields)`: a document with every `ManagedDoc` member, `fields` laid over it with getters and setters kept, so a test can record what the manager sets | The CP managers |
| `ulysses-fake.ts` | `ulyssesWith({ newSheet, readSheet, error })`: a Ulysses service that returns real `UlyssesSheet` objects and records every call in `calls` | Content Pipeline documents that talk to Ulysses |
| `bvr-sim.ts`, `cp-sim.ts`, `nr-sim.ts` | `bvrSimulation()`, `cpSimulation()`, `nrSimulation()`: simulator worlds with fictional settings, drafts, credentials and clock, from the data in `fixtures/<area>/sim/`. `bvrSimTeamFileWith(seasonFields)` gives the `files` entry for the fixture team file with fields of its current season replaced (`{ files: bvrSimTeamFileWith({ practicePlans: {} }) }`). The BVR world seeds a fictional game-day project for Fixture US, and the CP world the real `cp/author-update.md` and `cp/beyond-the-book.md` templates. `cpSimulation({ now })` starts the clock at another time. An `actions` entry can be `{ callbackApp }`, to stand in an action such as Things Parser as a trip to another app. `bvrSimulation(answers, { calendarEvents })` adds events to Fixture US's calendar for one run | Flow tests, and `bun run drafts` |

## Writing a flow test

A flow builds a world, runs an action by its Drafts name, and compares the run with its recording. `flows/cp/update-status-flow-test.js` is a short model:

```javascript
const sim = cpSimulation({
  drafts: [{ uuid: "SIM-ESSAY", content: cpSimFixture("essay.md"), tags: ["inbox", "Pipeline::Drafting"], isArchived: true }],
  replies: JSON.parse(cpSimFixture("replies/update-status.json")),
  answers: { "Choose New Status": "Editing" },
});
sim.run("Update Status of Current Draft", "SIM-ESSAY");

assertRecordedFlow(test, "cp/update-status", sim);
test.assertDeepEqual(sim.unverified, [], "the run relies only on Drafts behavior verified in the app");
```

After the recording, assert what matters beyond it: what was saved, sent or opened (`sim.readFile()`, `sim.findDraft()`, `sim.entries`). Record a new flow with `bun run test --record <area>/<flow>`, then read the recording against the code and [Drafts Runtime Behavior](drafts-runtime.md). Seeding, answers, replies, results and the action registry are in the [Drafts simulator](build-tooling.md#drafts-simulator) section.

## Rules for a new test

The test audit of 2026-12-05 judged every test by the first four of these, and deleted or rewrote what failed. Write new tests so each one holds.

1. **A flow does not already cover it.** Read the recordings of the flows that run the code. Do not assert again what a recording shows. Test what it does not reach, or extend the flow when the behavior is an action's main path.
2. **It tests the code, not a fake.** Assert on what the real code produced, not on what a fake was told or what a fixture already holds. A fake that does part of the code's job, such as handing over keys already in lowercase, hides the bug it should expose. Never define the logic under test inside the test.
3. **It can fail for a real reason.** It fails when the behavior breaks, and only then. Do not copy values from the owner's settings (form IDs, recipients, area lists): editing them would fail the test with no code broken. When the code needs a setting to have a certain shape, declare it as a type the settings check enforces, as `ThingsDateMenu` in `nr.d.ts` is, instead of asserting it in a test. Do not use `assert(true)`, assertions behind an `if` that skips silently, or cases that cannot tell two outcomes apart, such as a tally with as many losses as draws.
4. **It runs.** It passes under `bun run test` in a fresh clone: no "needs Drafts", no rendered settings.
5. **Prove it can fail.** Break the source line the test guards (flip a comparison, drop a `.toLowerCase()`), run `bun run test <filter>`, and watch the test fail. Then undo the change. If nothing fails, the test does not guard that line. For a bug fix, run the new test before the fix: it should fail.
