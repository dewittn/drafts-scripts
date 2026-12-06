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

## Minor

| Where | What |
|---|---|

## Tests

Left over from the test audit of 2026-12-05. The rules a new test follows are in [Testing](../reference/testing.md#rules-for-a-new-test).

| Where | What is missing or wrong |
|---|---|
| `Ulysses.#authorize()` in `shared/libraries/ulysses-v2.ts` | No test or flow runs a successful authorization: Ulysses replies with a token, the code copies it to the clipboard, shows a prompt, asks for the credential and clears the clipboard. `unit/shared/ulysses-test.js` covers only an authorization that returns no token, and the simulator always has a stored token. |
| `unit/nr/query-letter-test.js` ("choice tags from nr-settings.yaml"), `unit/nr/things-parser-test.js` (`todoHeading`), and the `bvr/attendance` flow | They read the owner's real settings, so editing `nr-settings.yaml` or `bvr/forms.yaml` fails them with no code broken. The attendance recording holds the real form entry IDs, because `bvrSimulation()` loads `bvr/forms.yaml`. The owner decided on 2026-12-05: a check that guards a shape the code needs moves into the settings check, and one that only copies a value is deleted. |
| `mockTeam()` in `unit/bvr/season-storage-test.js` | Lists one form name but two `googleFormSettings`. A real `TeamConfig` builds one setting per name, so the fake supplies a team production cannot. Build the team with `bvrTeam()`, or make the fake match. |

