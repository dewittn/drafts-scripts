# Bug Backlog

Known bugs to fix later, and the paths and tests the suite still gets wrong. Each bug was found while reading the code, not reported from use, so none has been reproduced in Drafts yet. Fix one as an ordinary change through the `drafts-change-workflow` skill, test it in Drafts, and delete its entry in the same commit. Delete a test entry in the commit that covers or fixes it.

The backlog was started from the comment drift audit and the docs validation of 2026-12-01.

## Could lose work or data

| Where | What goes wrong |
|---|---|

## Wrong result

| Where | What goes wrong |
|---|---|
| `Draft.prototype.insertTemplate` in `vendor/nr.js` | Passes `readString()`'s result straight to `processTemplate`, so a missing template file inserts `undefined`'s output instead of stopping with a message naming the file, as `Template` now does. Read, not run. Found 2026-12-06 when nr.js came under the typecheck. |
| `Draft.prototype.activate` in `vendor/nr.js` | Hands `ActionGroup.find(actionGroup)` to `app.loadActionBarGroup` without checking it, so an action group name that does not exist fails without a message. Read, not run. Found 2026-12-06. |
| Opening a draft with no destination tag from a Content Pipeline menu | Saves a blank destination in recent records. That path loads no NocoDB record to restore the destination from, and `RecentRecords.save()` turns away only an `undefined` destination, not an empty one. Read, not run. Found 2026-12-06. |

## Minor

| Where | What |
|---|---|
| `Game.sendMessages()` in `modules/bvr/core/Game.ts`, from Edit Game Score on a submitted game | Ignores what each send returns, so a re-sent text that is cancelled still ends with the success message. Found 2026-12-07. |
| `BearDoc.#updateTags()` in `modules/cp/documents/BearDocument.ts` | Appends the new status or destination tag and never removes the old one: `tagToRemove` is unused. Nothing reaches `BearDoc` today (see [integrations.md](../reference/integrations.md#bear-in-the-content-pipeline-remaining-work)), so it matters once Bear joins the pipeline. Found 2026-12-06. |
| `fs` and `text` getters in `modules/cp/managers/BaseManager.ts` | No manager reads them, yet they keep `fileSystem` and `textUtilities` in `ManagerDependencies`, which widens `ManagerContext` and every fake of it for nothing. Delete them and the two members. Found 2026-12-06. |
| `Bear.grabUrl()` in `shared/libraries/bear.ts` | Sends `id` or `title` to Bear's `grab-url`, which makes a new note from a web page and takes a `url` (see [integrations.md](../reference/integrations.md)), so it cannot do what its signature suggests. Nothing calls it. Delete it, or rewrite it to take a URL. Read, not run, and not checked against Bear's own documentation. Found 2026-12-01 by the comment drift audit. |

## Tests

Left over from the test audit of 2026-12-05. The rules a new test follows are in [Testing](../reference/testing.md#rules-for-a-new-test).

| Where | What is missing or wrong |
|---|---|
| `Ulysses.#authorize()` in `shared/libraries/ulysses-v2.ts` | No test or flow runs a successful authorization: Ulysses replies with a token, the code copies it to the clipboard, shows a prompt, asks for the credential and clears the clipboard. `unit/shared/ulysses-test.js` covers only an authorization that returns no token, and the simulator always has a stored token. |
| `unit/nr/query-letter-test.js` ("choice tags from nr-settings.yaml"), `unit/nr/things-parser-test.js` (`todoHeading`), and the `bvr/attendance` and `nr/clean-up-query-tracker` flows | They read the owner's real settings, so editing `nr-settings.yaml` or `bvr/forms.yaml` fails them with no code broken. The attendance recording holds the real form entry IDs, because `bvrSimulation()` loads `bvr/forms.yaml`. The Clean Up Query Tracker recording holds the whole cleanup prompt, and the test names the model and copies the empty-draft message. The owner decided on 2026-12-05: a check that guards a shape the code needs moves into the settings check, and one that only copies a value is deleted. |
| Ten BVR unit tests: `attendance-form`, `edit-game`, `form-link`, `game-cancellation`, `game-report-test-mode`, `season-setup`, `season-storage`, `team-actions`, `team-email` and `weekly-schedule` | They read rendered `.json` files under `Library/Data/` through the test runner's `FileManager` stub, at least `bvr/teams.json`, so they pass only on a machine that has synced and would fail in a fresh clone (rule 4 in [Testing](../reference/testing.md#rules-for-a-new-test)). Found 2026-12-07 by blocking those reads in the stub: all ten failed, one with `this.teamsData.filter` on undefined. Serve the files from their tracked sources, as `settingsFromSources` in `scripts/lib/simulator/fixture-context.ts` now does for `error-draft.json`, then block the rest. |
| `seasonTestTeam()` in `fixtures/bvr-stubs.ts`, used by `season-storage-test.js` and `season-setup-test.js` | Lists one form name but two `googleFormSettings`. A real `TeamConfig` builds one setting per name, so the fake supplies a team production cannot. Build the team with `bvrTeam()`, or make the fake match. |
| `MockDatabase` in `fixtures/mocks.ts` | Its `retrieveRecordBy...` methods return `null` where `NocoController` returns `undefined`, so `managerContextWith()` in `fixtures/cp-fakes.ts` passes it with an `as ManagerDatabase` cast. Return `undefined` and drop the cast. |
| Archive Notes | Has no flow. It needs Drafts' built-in template tags in `bear-note.md` filled, which the simulator does not do. It has a unit test. |

