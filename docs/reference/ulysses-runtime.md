# Ulysses Runtime Behavior

How Ulysses answers the x-callback-url calls these scripts make. The first section holds what was verified in the app. The second is a reference to the API, written from an archived copy of Ulysses' own documentation.

Ulysses no longer supports the x-callback-url API officially. It still works (2026-12-06), but the documentation is gone from the Ulysses website. An archive is at <https://github.com/softwarehistorysociety/UlyssesX-Callback-URL> (`x-callback.md`, last changed 2022-10-14, written for Ulysses 2.8 and later). Read it there for the original wording; it is not copied here because it is Ulysses' text and this repo is public. The owner keeps a clone beside this repo, at `../UlyssesX-Callback-URL`, in case the archive goes too (cloned 2026-12-06).

All calls go through `src/Scripts/shared/libraries/ulysses-v2.ts`.

## Verified in the app

Verified 2026-12-06 on the Mac with an Eval Draft probe (see [Drafts Runtime Behavior](drafts-runtime.md)) that created a sheet, read it, removed keywords and trashed it.

- **`new-sheet` answers with the whole sheet.** The archived documentation lists only `targetId` and `targetURL`. The app returns four fields: `targetId`, `targetURL`, `targetName` (the sheet's title) and `sheet`, a JSON string. `Ulysses.newSheet()` relies on `sheet`, and it is there.
- **The `sheet` JSON from `new-sheet`** has `identifier`, `title`, `titleType`, `type`, `keywords`, `notes`, `isMaterial`, `groupName`, `groupId`, `text`, `changeToken`, `hasLifetimeIdentifier`, `creationDate` and `modificationDate`. `groupName`, `groupId` and `isMaterial` are not in the archived documentation. The text comes back even though it was not asked for.
- **A new sheet with no `group` goes to the Inbox**, as documented.
- **`read-sheet` on a new sheet** returns empty `keywords` and `notes` arrays, not missing fields.
- **`remove-keywords` with empty `keywords` succeeds.** Ulysses answers with `targetId`, `targetURL` and `targetName` and no error. Nothing is removed.
- **A call that changes a sheet** (`remove-keywords` here) answers with `targetId`, `targetURL` and `targetName`.
- **`trash` works with a stored access token.** The library does not wait for its answer.
- Dates are seconds since 2001-01-01 00:00:00 UTC, not Unix time.

To verify something new, run a probe the same way: create a scratch sheet with `new-sheet` and no group, do the calls, trash the sheet with `Ulysses.create().trash(id)`, and add the result here with its date.

## Not verified

- `set-sheet-title`: the archived documentation names the sheet parameter `sheet`. `Ulysses.setSheetTitle()` sends `id`. Nothing in the repo calls it today.
- How the app answers on iOS. Everything above was run on the Mac.
- What an `authorize` answer looks like beyond `access-token`.

## API reference

From the archived documentation, in this project's words. "Token" means the call needs `access-token`.

### Calling

- Every call is `ulysses://x-callback-url/<action>?<parameters>`.
- `x-success` receives at least `targetId` and `targetURL` for the sheet or group the action created, changed or revealed. Some actions add more.
- `x-error` receives `errorCode` and `errorMessage`. Most errors are an identifier that cannot be found.
- `silent-mode=YES` stops Ulysses revealing the item the action touched.
- A group can be given as a name (first match anywhere), a path that starts with `/` (`/Books/Huckleberry Finn`), or an identifier.
- Identifiers are 22 characters and URL-safe. In iCloud and local libraries they survive edits, renames and moves. In external folders they can change when an item moves or is renamed (`hasLifetimeIdentifier` is `false` there).

### Authorization

Actions that read content or destroy it need a token. Call `authorize?appname=<name>`; Ulysses asks the user, then answers with `access-token`, or calls `x-error` if the user refuses. Store the token and send it as `access-token`. The library keeps it in the Drafts credential `Ulysses (Mac)` or `Ulysses (iPhone)`.

### Actions

| Action | Parameters | Token | Answers with |
|---|---|---|---|
| `new-sheet` | `text`; optional `group`, `format` (`markdown`, `text`, `html`), `index` | no | The standard fields, plus `sheet` (verified above) |
| `new-group` | `name`; optional `parent`, `index` | no | Standard fields |
| `insert` | `id`, `text`; optional `format`, `position` (`begin`, `end`), `newline` (`prepend`, `append`, `enclose`) | no | Standard fields |
| `attach-note` | `id`, `text`; optional `format` | no | Standard fields |
| `update-note` | `id`, `index` (from 0), `text`; optional `format` | yes | Standard fields |
| `remove-note` | `id`, `index` (from 0) | yes | Standard fields |
| `attach-image` | `id`, `image` (base64, then URL-encoded), and `format` or `filename` | no | Standard fields |
| `attach-keywords` | `id`, `keywords` (comma separated) | no | Standard fields |
| `remove-keywords` | `id`, `keywords` (comma separated) | yes | Standard fields |
| `set-group-title` | `group`, `title` | yes | Standard fields |
| `set-sheet-title` | `sheet`, `title`, `type` (`heading1` to `heading6`, `comment`, `filename`) | yes | Standard fields |
| `move` | `id`; `targetGroup` or `index`, or both | yes | Standard fields |
| `copy` | `id`; `targetGroup` or `index`, or both | no | Standard fields |
| `trash` | `id` | yes | Standard fields |
| `get-item` | `id`; optional `recursive` (`YES`, `NO`, default `YES`) | yes | `item`, a JSON object |
| `get-root-items` | optional `recursive` | yes | `items`, a JSON array of the same objects, one per library section |
| `read-sheet` | `id`; optional `text` (`YES`, `NO`, default `NO`) | yes | `sheet`, a JSON object |
| `get-quick-look-url` | `id` (Mac only) | no | `url`, the sheet's file path |
| `open` | `id` (an identifier, a group name or a path) | no | Standard fields |
| `open-all`, `open-recent`, `open-favorites` | none | no | Standard fields |
| `get-version` | none | no | `apiVersion` and `buildNumber` |

The documentation says "the first note is index 0" for `update-note` and `remove-note`. After a note is removed the ones after it move up, which is why `UlyssesDoc.attachDefaultNotes()` removes index 0 repeatedly.

### What a sheet object holds

`read-sheet` and `get-item` on a sheet: `title` (at most 256 characters), `titleType` (`heading1` to `heading6`, `comment`, `filename`, or `null` with no title), `type` (always `sheet`), `identifier`, `hasLifetimeIdentifier`, `changeToken` (changes whenever the sheet does), `modificationDate`, `creationDate`. `read-sheet` adds `keywords` and `notes` (arrays of strings, notes as Markdown), and `text` when asked.

`get-item` on a group: `title`, `type` (`group`, `filter` or `trash`), `identifier`, `hasLifetimeIdentifier`, `containers` (child groups, empty when `recursive=NO`) and `sheets` (empty for filters).

### API versions

Version 1 is Ulysses 2.6 on iOS only. Version 2 is Ulysses 2.8 on both, and adds everything that needs a token, `copy`, `get-quick-look-url`, `get-version`, `index` on new sheets and groups, and `silent-mode`.
