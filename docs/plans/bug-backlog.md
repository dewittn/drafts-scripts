# Bug Backlog

Known bugs to fix later, and the paths and tests the suite still gets wrong. Each bug was found while reading the code, not reported from use, so none has been reproduced in Drafts yet. Fix one as an ordinary change through the `drafts-change-workflow` skill, test it in Drafts, and delete its entry in the same commit. Delete a test entry in the commit that covers or fixes it.

The backlog was started from the comment drift audit and the docs validation of 2026-12-01.

## Could lose work or data

| Where | What goes wrong |
|---|---|

## Wrong result

| Where | What goes wrong |
|---|---|
| `Attendance.#loadAttendanceDraft()` in `modules/bvr/core/Attendance.ts`, reached by Record Attendance, Clear Attendance, Bus Home and Copy Player Name | A roster ID that points at a deleted draft stops the run with no message at all. With no roster ID, or no team file, the error reads "attendanceDraftID is undefined!", which does not say what to do. Update Roster already says "has no roster draft" and "Run Start New Season first." This is the failure the owner most wants gone: attendance stopping with no clear explanation. Seen in the simulator, not in Drafts. Found 2026-12-07 while writing the Bus Home and Clear Attendance flows, which leave the silent case out. |
| `Team.createGameDayTasks()` in `modules/bvr/core/Team.ts` | Ignores what `recordDate()` and `recordOpponent()` return, so cancelling Day of Game or Name of Opponent does not stop the run. It asks the remaining questions and queues a Things project with today's date or a blank opponent. Left out of the Game Day Tasks flow. Found 2026-12-07. |
| `Draft.prototype.insertTemplate` in `vendor/nr.js` | Passes `readString()`'s result straight to `processTemplate`, so a missing template file inserts `undefined`'s output instead of stopping with a message naming the file, as `Template` now does. Read, not run. Found 2026-12-06 when nr.js came under the typecheck. |
| `Draft.prototype.activate` in `vendor/nr.js` | Hands `ActionGroup.find(actionGroup)` to `app.loadActionBarGroup` without checking it, so an action group name that does not exist fails without a message. Read, not run. Found 2026-12-06. |
| Opening a draft with no destination tag from a Content Pipeline menu | Saves a blank destination in recent records. That path loads no NocoDB record to restore the destination from, and `RecentRecords.save()` turns away only an `undefined` destination, not an empty one. Read, not run. Found 2026-12-06. |

## Minor

| Where | What |
|---|---|
| `Game.sendMessages()` in `modules/bvr/core/Game.ts`, from Edit Game Score on a submitted game | Ignores what each send returns, so a re-sent text that is cancelled still ends with the success message. Found 2026-12-07. |
| `notFoundMessage` under Edit Game in `Library/Data/bvr/ui.yaml` | Says "Run Edit Game on a game report", but the action in Drafts is named Edit Game Score. `unit/bvr/edit-game-test.js` asserts the text. Found 2026-12-07. |
| `BearDoc.#updateTags()` in `modules/cp/documents/BearDocument.ts` | Appends the new status or destination tag and never removes the old one: `tagToRemove` is unused. Nothing reaches `BearDoc` today (see [integrations.md](../reference/integrations.md#bear-in-the-content-pipeline-remaining-work)), so it matters once Bear joins the pipeline. Found 2026-12-06. |
| `fs` and `text` getters in `modules/cp/managers/BaseManager.ts` | No manager reads them, yet they keep `fileSystem` and `textUtilities` in `ManagerDependencies`, which widens `ManagerContext` and every fake of it for nothing. Delete them and the two members. Found 2026-12-06. |
| `Bear.grabUrl()` in `shared/libraries/bear.ts` | Sends `id` or `title` to Bear's `grab-url`, which makes a new note from a web page and takes a `url` (see [integrations.md](../reference/integrations.md)), so it cannot do what its signature suggests. Nothing calls it. Delete it, or rewrite it to take a URL. Read, not run, and not checked against Bear's own documentation. Found 2026-12-01 by the comment drift audit. |

## Tests

Left over from the test audit of 2026-12-05. The rules a new test follows are in [Testing](../reference/testing.md#rules-for-a-new-test).

| Where | What is missing or wrong |
|---|---|
| `Ulysses.#authorize()` in `shared/libraries/ulysses-v2.ts` | No test or flow runs a successful authorization: Ulysses replies with a token, the code copies it to the clipboard, shows a prompt, asks for the credential and clears the clipboard. `unit/shared/ulysses-test.js` covers only an authorization that returns no token, and the simulator always has a stored token. |
| `unit/nr/query-letter-test.js` ("choice tags from nr-settings.yaml"), `unit/nr/things-parser-test.js` (`todoHeading`), and the `bvr/attendance` flow | They read the owner's real settings, so editing `nr-settings.yaml` or `bvr/forms.yaml` fails them with no code broken. The attendance recording holds the real form entry IDs, because `bvrSimulation()` loads `bvr/forms.yaml`. The owner decided on 2026-12-05: a check that guards a shape the code needs moves into the settings check, and one that only copies a value is deleted. |
| `seasonTestTeam()` in `fixtures/bvr-stubs.ts`, used by `season-storage-test.js` and `season-setup-test.js` | Lists one form name but two `googleFormSettings`. A real `TeamConfig` builds one setting per name, so the fake supplies a team production cannot. Build the team with `bvrTeam()`, or make the fake match. |
| `MockDatabase` in `fixtures/mocks.ts` | Its `retrieveRecordBy...` methods return `null` where `NocoController` returns `undefined`, so `managerContextWith()` in `fixtures/cp-fakes.ts` passes it with an `as ManagerDatabase` cast. Return `undefined` and drop the cast. |
| Archive Notes | Has no flow. It needs Drafts' built-in template tags in `bear-note.md` filled, which the simulator does not do. It has a unit test. |
| Game Day Tasks, for the teams whose game-day project is a `.mustache` file with `[[game_date]]` and `[[game_description]]` in it | Open Drafts fact: do template tags set with `setTemplateTag()` carry over to an action queued on that draft? If not, those tags reach Things Parser unfilled. The flow uses a fixture project that does not depend on it. Found 2026-12-07. |
| The simulator's Date.js (`scripts/lib/simulator/datejs.ts`), used by the Author Update flow | Open Drafts fact: is the Date.js that Drafts loads the npm `datejs` 1.0.0-rc3 build? Two `format()` results match. The rest is inferred, for example that `Date.parse("2026-10-14")` returns a `Date` and not a number. A probe with no prompts can settle it. Found 2026-12-07. |
| The Another Day path of Game Day Tasks and Record Game Score | Open Drafts fact: what time of day does a date-mode date picker return? The code looks for a calendar game within 12 hours of it. No flow takes this path. Found 2026-12-07. |

