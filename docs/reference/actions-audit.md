# Actions Audit

Which Drafts actions exist, which run code from this repo, which are broken, and what evidence there is of use. It is written for the owner, who decides what gets deleted or archived. Nothing in the repo or in Drafts was changed to make it; this page is the only file it adds.

**What it ran against.** The Drafts action backup in `~/Downloads/2026-12-03-16-41-30/`: 27 `.draftsActionGroup` files (188K), one per action group, exported from Drafts on 2026-12-03 at 16:41. The repo at `55e54dc` (2026-12-05). That commit is test-audit round 1, which landed during this audit and deleted four test files that Drafts actions still require (section 6). **The backup sits in Downloads and is not durable.** This page is the lasting record of what it held. To repeat the audit, export the action groups from Drafts again.

**How it was done.** Each `.draftsActionGroup` file is zlib-compressed JSON. Throwaway Bun scripts inflated the files, listed every action and its steps, pulled each `require()` out of the Script steps, resolved it against `Library/Scripts/` the way Drafts does (`../Actions/x.js` maps to `src/Actions/x.js`, anything else to `src/Scripts/`, `.js` falling back to the `.ts` source), and checked the result against `git ls-tree HEAD`. Git history was followed through renames for each missing path. Scripts were scanned for credentials, email addresses and phone numbers, and the hits were read with their values masked. No Drafts action was run and Drafts' own data store was not read.

**Classes.** Every action that is not a separator gets one:

- **a**: a Script step requires a repo file that exists, and the step holds nothing else but comments or a list of action names for a menu.
- **b**: a Script step requires a path that does not exist in the repo. Since `bun run sync` pushes `Library/` to iCloud with `rsync --delete`, the file is gone from Drafts too after the next sync, so the action fails when run.
- **c**: inline script only, no `require`.
- **d**: no enabled Script step: templates, Include Action, URL, share, mail, file and service steps, or no steps at all (tag-and-archive actions).
- **e**: mixed: requires a repo library and also carries its own logic inline.

## 1. Summary

| Group | Entries | a | b | c | d | e | Sep | Created | Modified | Visibility |
|---|---|---|---|---|---|---|---|---|---|---|
| Action Scripting | 25 | 0 | 0 | 10 | 14 | 0 | 1 | 2020-02-28 | 2024-09-11 | 0 |
| Archived | 10 | 0 | 1 | 4 | 4 | 1 | 0 | 2023-11-08 | 2026-11-16 | 0 |
| BVR Actions | 42 | 27 | 3 | 1 | 3 | 1 | 7 | 2021-09-15 | 2026-12-01 | 1696 |
| Bear Actions | 7 | 3 | 0 | 0 | 4 | 0 | 0 | 2024-09-11 | 2026-10-27 | 1536 |
| Beta Scripts | 25 | 0 | 3 | 13 | 8 | 0 | 1 | 2020-02-27 | 2024-09-18 | 0 |
| Cabin23 | 2 | 1 | 0 | 1 | 0 | 0 | 0 | 2024-09-11 | 2025-10-05 | 2016 |
| Content Pipeline | 42 | 13 | 18 | 1 | 4 | 0 | 6 | 2023-10-10 | 2026-11-25 | 1696 |
| Coto.Studio | 2 | 0 | 0 | 0 | 2 | 0 | 0 | 2024-09-11 | 2026-10-31 | 2016 |
| Day One Actions | 3 | 0 | 0 | 1 | 2 | 0 | 0 | 2024-09-11 | 2024-09-22 | 1536 |
| Email | 6 | 3 | 0 | 0 | 3 | 0 | 0 | 2024-09-11 | 2026-10-31 | 1696 |
| Examples: Mustache | 8 | 0 | 0 | 3 | 3 | 0 | 2 | 2025-04-21 | 2025-04-21 | 480 |
| Favorites | 33 | 6 | 0 | 18 | 3 | 2 | 4 | 2018-06-02 | 2026-11-23 | 1856 |
| File As Actions | 9 | 0 | 0 | 0 | 9 | 0 | 0 | 2024-09-22 | 2026-05-21 | 1536 |
| Keyboard - Cursor | 12 | 0 | 0 | 12 | 0 | 0 | 0 | 2020-10-26 | 2024-09-11 | 1536 |
| Keyboard-Tools | 20 | 0 | 0 | 15 | 2 | 0 | 3 | 2018-06-01 | 2026-11-19 | 1856 |
| Kutt Actions | 4 | 4 | 0 | 0 | 0 | 0 | 0 | 2026-11-15 | 2026-11-15 | 2016 |
| Link Actions | 6 | 0 | 0 | 5 | 1 | 0 | 0 | 2024-04-23 | 2025-07-14 | 1536 |
| Markdown Actions | 26 | 2 | 0 | 11 | 8 | 0 | 5 | 2020-02-28 | 2026-11-24 | 1536 |
| My Scripts | 28 | 8 | 0 | 3 | 12 | 0 | 5 | 2020-10-02 | 2026-12-03 | 1696 |
| NextCloud Actions | 4 | 0 | 2 | 0 | 2 | 0 | 0 | 2024-09-11 | 2025-08-25 | 1536 |
| Other Servies | 28 | 1 | 0 | 3 | 24 | 0 | 0 | 2018-06-01 | 2026-11-16 | 1696 |
| Personal | 3 | 0 | 1 | 0 | 2 | 0 | 0 | 2024-09-11 | 2024-11-04 | 2016 |
| Query Actions | 3 | 1 | 0 | 1 | 1 | 0 | 0 | 2026-10-17 | 2026-10-31 | 2016 |
| Send To Actions | 7 | 3 | 1 | 1 | 2 | 0 | 0 | 2024-09-11 | 2026-11-25 | 1536 |
| Social Media | 4 | 0 | 0 | 2 | 2 | 0 | 0 | 2024-09-11 | 2024-09-11 | 2016 |
| Template Actions | 9 | 2 | 4 | 0 | 3 | 0 | 0 | 2024-09-22 | 2025-10-04 | 1536 |
| Things | 7 | 7 | 0 | 0 | 0 | 0 | 0 | 2026-10-28 | 2026-11-22 | 1856 |
| **Total** | **375** | **81** | **33** | **105** | **118** | **4** | **34** | | | |


"Entries" counts everything in the group, separators included. Dates are the group's own `createdAt` and `modifiedAt`; actions carry no dates. Visibility is the group's raw value (section 2).

Of the 81 class-a actions, 76 require one file each under `src/Actions` (76 of the 83 files there) and 5 require test files under `Library/Tests`. Of the 33 class-b actions, 29 were already broken when the backup was taken. The other 4 are Content Pipeline test actions whose files test-audit round 1 deleted on 2026-12-05.

**Headline findings.**

- **341 actions in 27 groups, plus 34 separators.** 81 run repo code, 105 carry their own script (about 2,950 non-blank lines), 118 have no script step, 4 mix the two, and 33 require a path that no longer exists.
- **The export holds no usage data.** No action has a created, modified or last-run date, a run count or a log. Only groups carry dates. What can be shown today is indirect: 20 keyboard shortcuts, membership in menus and Include Action wrappers, names that code queues, flows that run the code, and git history. Drafts' scripting API does have per-draft action logs (`draft.actionLogs`, with `executedAt`, the action, device and status) and `Action.recent()`, so a one-off probe could count runs per action (section 7).
- **Broken actions sit in menus the owner opens.** Send to... lists "My Notebook", whose file was renamed `nr/bear-new-and-file.js` on 2026-10-27 (Bear: New & File replaced it). Template Actions, the group Insert Template shows, has four broken actions: Thoughts for..., Things Project Template and New Script still require `nr.js`, moved to `vendor/nr.js` on 2025-10-02, and Online Application requires a wrapper path removed on 2025-10-11 although its code is still in the repo as `nr/insert-template-application.js`. Personal's "Meat Reminders" points at a file deleted as unused on 2026-10-28. NextCloud's two script actions require `nr.js`. Content Pipeline's "Reapply Default Notes" requires `cp/contentpipline.js`, which was never in git.
- **Three menu launchers probably do not parse.** The Script steps of Insert Template (My Scripts), and of Bear and NextCloud (Send To Actions), begin with `# Action Group: ...` where their siblings use `//`. JavaScriptCore rejects a line that starts with `#` ("Invalid character: '#'", checked with Bun's runtime, which is also JavaScriptCore). Not checked in the app. If they fail, the whole Template Actions group is unreachable through Insert Template, which would also explain why its broken actions went unnoticed.
- **Content Pipeline is half broken: 18 of its 36 actions.** 13 in its "Other" section require `cp/tests/` and other wrapper paths removed on 2025-10-11. Four test actions require files that test-audit round 1 deleted (expected; that audit's open question 2). The group also has two actions named "Welcome" and two named "Add Draft to Pipeline". The second "Add Draft to Pipeline" is broken, and the Author Update and Beyond the Book templates queue that name through `Action.find`, which returns the first match.
- **Seven repo action files have no Drafts action.** Five are the CriticMarkup toggles added on 2026-11-19 (`addition`, `comment`, `delete`, `highlight`, `substitution`), never installed. `bvr/edit-season.js` is bypassed: the Edit Season action carries its two lines inline. `nr/insert-template-application.js` is the code the broken Online Application should run. No file under `src/Actions` was created after the backup.
- **Favorites repeats four Markdown Actions by name, with different scripts, and both "Markdown Emphasis (_)" actions are bound to `Cmd-I`.** Favorites' Bold and Emphasis require `nr/bold.js` and `nr/italic.js`; the Markdown Actions copies are the older inline versions.
- **Several groups look retired.** Action Scripting, Archived and Beta Scripts have group visibility 0, where every other group is non-zero, and Action Scripting and Beta Scripts were last modified in September 2024. Examples: Mustache has not changed since it was installed on 2025-04-21. Social Media (Twitter steps, last modified 2024-09-11) and NextCloud Actions (2025-08-25, two of four broken) look unused too. Day One Actions is as old, but Morning Pages queues its "DayOne" action by name.
- **No hard-coded credentials were found.** One action holds personal data: Archived's "Dentist Postcard" has an email address in its script and URL step. "Add To Notion" (Other Servies) has Notion page and database IDs in commented-out lines, and the Ulysses actions in Beta Scripts have Ulysses group IDs. Those are identifiers, not credentials.

## 2. What the export holds

| Field | Level | What it holds |
|---|---|---|
| `name`, `uuid` | group, action | Display name and identifier. Include Action steps point at an action by `uuid` or by `name` |
| `createdAt`, `modifiedAt` | group only | Dates. The export does not say what changes `modifiedAt` (an edit to any action, a reorder, a sync). My Scripts reads 2026-12-03, the export day |
| `changeTag` | group | A sync token, not a date |
| `hidden` | group | `false` on all 27 |
| `visibility` | group, action | An integer: 0, 480, 1536, 1696, 1856 or 2016. They look like bit masks for where the group or action shows (action list, action bar, devices), but the export does not label the bits. 331 of the 341 actions are 2016 |
| `disposition`, `groupDisposition` | action, group | After Success, 0 to 3. The Archive action is 1 and Trash is 2; 0 and 3 are not labeled |
| `keyCommand` | action | Keyboard shortcut: modifier flags, key and menu title. 20 actions have a key |
| `logLevel` | action | 0, 1 or 2 (20, 93 and 228 actions). Not labeled. If one level turns logging off, the probe in section 7 cannot see those actions |
| `backingPlatforms`, step `platforms` | action, step | 3 wherever set (presumably iOS and Mac) |
| `actionDescription`, `icon`, `tintColor`, `shortName`, `assignTags`, `shouldConfirm`, `notificationType`, `keyUseIcon` | action | Description and options. 184 actions have a description |
| `backingIsSeparator`, `backingActionType` | action | Separator flags. Older separators use the first, newer ones the second (`"separator"`) |
| `steps[]` | action | Type, `isEnabled`, and `data`: the script text, templates, URLs, include targets, service settings |

**Not in the export:** when an action was created or last edited, when it last ran, how often, on which device, whether it succeeded, any action log, or a readable "shown in action list / action bar" setting. Nothing in it measures use.

## 3. Actions by group

The Steps column uses Drafts' internal step names: `script`, `includeAction` (Include Action), `insertText`, `defineTemplateTag`, `callbackUrl`, `url`, `htmlpreview`, `runShortcut`, `createDraft`, `file`, `export`, `clipboard`, `mail`, `prompt`, `configure` (Configure Drafts), and service steps such as `evernote`, `dropbox`, `webDAV` and `ghost`. "(off)" marks a disabled step. Require paths are as written in the action, relative to `Library/Scripts/`; `(.ts)` means the source is TypeScript. "Lines" for class c counts non-blank lines in the enabled Script steps. Visibility is shown only where it is not 2016. Credits name what the description or header comment says about where an inline script came from; an inline script with no credit may still be a Drafts default or directory action, which the export cannot tell apart from the owner's own.

### Action Scripting

Created 2020-02-28, modified 2024-09-11, visibility 0. Separators: a dashed line.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | New Code Draft | script | c |  |  | 8 lines |
| 2 | Go to Line | script | c |  |  | 19 lines |
| 3 | ⸁ Smart Braces | includeAction | d | includes Keyboard-Tools / Smart Braces |  |  |
| 4 | ⸁ Smart Code | includeAction | d | includes "Smart Code": not in the backup |  |  |
| 5 | ⸁ Smart Brackets | includeAction | d | includes Keyboard-Tools / Smart Brackets |  |  |
| 6 | ⸁ Smart Parentheses | includeAction | d | includes Keyboard-Tools / Smart Parentheses |  |  |
| 7 | if | insertText | d |  |  |  |
| 8 | else | insertText | d |  |  |  |
| 9 | prompt | insertText | d |  |  |  |
| 10 | ⸁ Indent | includeAction | d | includes Favorites / Indent |  |  |
| 11 | ⸁ Outdent | includeAction | d | includes Favorites / Outdent |  |  |
| 12 | Comment | script | c |  | `Cmd-/` | 27 lines |
| 13 | ⸁ Time/Date… | includeAction | d | includes "Time/Date…": not in the backup |  |  |
| 14 | Encode/Decode | script | c |  |  | 20 lines |
| 15 | ⸁ Clipboard… | includeAction | d | includes "Clipboard…": not in the backup |  |  |
| 16 | Save to Files as... | script, export | c |  |  | 13 lines |
| 17 | Save All Scripts | script | c |  |  | 12 lines |
| 18 | Action Directory | url | d |  |  |  |
| 19 | Drafts Documentation | url | d |  |  |  |
| 20 | Drafts Scripting Wiki | url | d |  |  |  |
| 21 | Text View and Switch Prompt | script | c |  |  | 17 lines |
| 22 | Select Prompt | script | c |  |  | 17 lines |
| 23 | Date Prompt | script | c |  |  | 24 lines |
| 24 | Drafts 5 JavaScript API list | script | c |  |  | 52 lines |

### Archived

Created 2023-11-08, modified 2026-11-16, visibility 0.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Cold Brew | callbackUrl | d |  |  |  |
| 2 | Dentist Postcard | script, mail (off), defineTemplateTag, url | c |  |  | 28 lines; has disabled steps |
| 3 | Note Card | insertText | d |  |  |  |
| 4 | Footnote 2 | script | c |  |  | 23 lines |
| 5 | Paprika Recipe | script, insertText | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  | 45 lines in all, most of them inline; links Paprika's help page |
| 6 | IP Lookup | runShortcut, insertText | d |  |  |  |
| 7 | Pay A Bill | script | c |  |  | 44 lines; versioned (v1.0) |
| 8 | Send to Gmail | defineTemplateTag, defineTemplateTag, url, url | d |  |  | visibility 480 |
| 9 | Daily Attestation | script | c |  |  | 35 lines |
| 10 | Things Parser (old) | script, script, script | e | `vendor/birchoutline.js` (variable path) |  | Inline Things Parser 3 (credits a blog post). The library path is built from a variable; the file exists. The repo's `nr/things-parser.js` replaced it; 297 lines in all, most of them inline |

### BVR Actions

Created 2021-09-15, modified 2026-12-01, visibility 1696. Separators: "Attendace Actions", "Game Day Actions", "Practice Plan Actions", "Email Actions", "Season Actions", "Other", "Tests".

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | ~Send to... | includeAction | d | includes My Scripts / Send to... |  |  |
| 2 | BVR | script | a | `../Actions/bvr/bvr-action-menu.js` |  | visibility 1696 |
| 3 | Record Attendance | script | a | `../Actions/bvr/record-attendance.js` |  |  |
| 4 | Copy Player Name | script | a | `../Actions/bvr/copy-player-names.js` |  |  |
| 5 | Bus Home | script | a | `../Actions/bvr/bus-ride-home.js` |  |  |
| 6 | Shortcut: Attendance Taken | runShortcut | d |  |  |  |
| 7 | Clear Attendance | script | a | `../Actions/bvr/clear-attendance.js` |  |  |
| 8 | Game Day Tasks | script | a | `../Actions/bvr/create-game-day-tasks.js` |  |  |
| 9 | Record Game Score | script | a | `../Actions/bvr/record-score.js` |  |  |
| 10 | Edit Game Score | script | a | `../Actions/bvr/edit-game.js` |  |  |
| 11 | Insert Player Name | script | a | `../Actions/bvr/insert-player-name.js` |  |  |
| 12 | Submit Game Report | script | a | `../Actions/bvr/submit-game-report.js` |  |  |
| 13 | Load Practice Plan | script | a | `../Actions/bvr/practice-plan-load.js` |  |  |
| 14 | Create Practice Plan | script | a | `../Actions/bvr/practice-plan-create.js` |  |  |
| 15 | Delete Practice Plan | script | a | `../Actions/bvr/practice-plan-delete.js` |  |  |
| 16 | Email Team | script | a | `../Actions/bvr/email-team.js` |  |  |
| 17 | Game Canceled | script | a | `../Actions/bvr/cancel-game.js` |  |  |
| 18 | Weekly Email | script | a | `../Actions/bvr/create-weekly-schedule.js` |  |  |
| 19 | Welcome Letter | script | a | `../Actions/bvr/create-welcome-letter.js` |  |  |
| 20 | Clean Emails | script | a | `../Actions/bvr/clean-team-emails.js` |  |  |
| 21 | ~Draft in Gmail | includeAction | d | includes Email / Draft in Gmail |  |  |
| 22 | Start New Season | script | a | `../Actions/bvr/start-new-season.js` |  |  |
| 23 | Edit Season | script | e | `modules/bvr/core/BVR.js` (`.ts`) |  | Then carries the two lines of `bvr/edit-season.js` inline, so that file is not used |
| 24 | Archive Notes | script | a | `../Actions/bvr/archive-notes.js` |  |  |
| 25 | Update Roster | script | a | `../Actions/bvr/update-roster.js` |  |  |
| 26 | End of Season Items | script | a | `../Actions/bvr/create-end-of-season-tasks.js` |  |  |
| 27 | What's for lunch? | script | a | `../Actions/nr/whats-for-lunch.js` |  |  |
| 28 | Lunch Reminders | script | a | `../Actions/nr/lunch-reminders.js` |  |  |
| 29 | YouTube Links | script | c |  |  | 33 lines |
| 30 | Load workspace | script | b | `bvr/tests/load-workspace-test.js`: missing, never in git |  |  |
| 31 | Mustache Template Test | script | b | `bvr/tests/mustache-template-test.js`: missing, never in git |  |  |
| 32 | Get Season Data | script | b | `bvr/tests/current-season-test.js`: missing, never in git |  |  |
| 33 | Addendance Dry Run | script | a | `../Actions/bvr/record-attendance-dry-run.js` |  |  |
| 34 | Clean Up Coaching Document | script | a | `../Actions/bvr/clean-up-coaching-document.js` |  |  |
| 35 | Test: Create Practice Plan | script | a | `../Actions/bvr/practice-plan-create-test.js` |  |  |

### Bear Actions

Created 2024-09-11, modified 2026-10-27, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Bear: Compost | prompt, defineTemplateTag, callbackUrl | d |  |  |  |
| 2 | Bear: Spark Note | script | a | `../Actions/nr/bear-spark-note.js` |  |  |
| 3 | Bear: Docker Log | defineTemplateTag, defineTemplateTag, defineTemplateTag, callbackUrl | d |  |  |  |
| 4 | Bear: Linux Log | defineTemplateTag, defineTemplateTag, defineTemplateTag, callbackUrl | d |  |  |  |
| 5 | Bear: New & File | script | a | `../Actions/nr/bear-new-and-file.js` |  |  |
| 6 | Bear: New & Return | script | a | `../Actions/nr/bear-new-and-return.js` |  |  |
| 7 | Bear: Quote | defineTemplateTag, callbackUrl | d |  |  |  |

### Beta Scripts

Created 2020-02-27, modified 2024-09-18, visibility 0. Separators: "Archived Scrpits".

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Respond to Email | script (off), prompt, insertText, export, file | d |  |  | has disabled steps |
| 2 | iPhone only | script, medium | c |  |  | 11 lines |
| 3 | Post Meta | export | d |  |  |  |
| 4 | View as HTML | htmlpreview | d |  |  |  |
| 5 | Journal Choser | script | c |  |  | 18 lines |
| 6 | Dentist Bill | script | c |  |  | 26 lines |
| 7 | Convert Makdown | script | c |  |  | 5 lines |
| 8 | Add Documentation Comment | insertText | d |  |  |  |
| 9 | Eval Draft | script | c |  |  | 11 lines; Agile Tortoise example |
| 10 | Evernote: Spark Note | evernote | d |  |  |  |
| 11 | Evernote: New Note | evernote | d |  |  |  |
| 12 | Ulysses: With Tags | script, callbackUrl, callbackUrl | c |  |  | 18 lines |
| 13 | Ulysses: Without Tags | script, callbackUrl, callbackUrl (off) | c |  |  | 18 lines; has disabled steps |
| 14 | Ulysses: Newsletter | script, includeAction | c | includes Send To Actions / Ulysses |  | 7 lines |
| 15 | Global script check | script | c |  |  | 88 lines |
| 16 | Prompt 1 | defineTemplateTag, script, script, prompt | c |  |  | 25 lines |
| 17 | Prompt 2 | script, script | c |  |  | 14 lines |
| 18 | META Data | script, insertText | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  |  |
| 19 | Derek's Script | insertText | d |  |  |  |
| 20 | Airtable API | script | c |  |  | 409 lines; install instructions from the Drafts directory |
| 21 | openContent | script | b | `contentpipline.js`: missing, never in git |  |  |
| 22 | HTML > Markdown | htmlpreview, script | c |  |  | 20 lines; uses Turndown (GitHub link) |
| 23 | Auible Scrapper | script | b | `audibleScrapper.js`: missing, moved to `vendor/` on 2025-10-02, deleted 2026-12-04 (`2606013`) |  |  |
| 24 | Fastmail Test | runShortcut | d |  |  |  |

### Cabin23

Created 2024-09-11, modified 2025-10-05, visibility 2016.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | ITJ Update Show URLs | script | c |  |  | 67 lines |
| 2 | ITJ Create Episode Dict | script | a | `../Actions/cabin23/itj-generate-show-links.js` |  |  |

### Content Pipeline

Created 2023-10-10, modified 2026-11-25, visibility 1696. Separators: "Actions", "Templates", "Tests", "Unit", "Integration", "Other".

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | ~Send to... | includeAction | d | includes My Scripts / Send to... |  |  |
| 2 | Welcome | script | a | `../Actions/cp/welcome.js` |  |  |
| 3 | Add Draft to Pipeline | script | a | `../Actions/cp/add-draft-to-pipeline.js` |  |  |
| 4 | Add Sheet to Pipeline | script | a | `../Actions/cp/add-sheet-to-pipeline.js` |  |  |
| 5 | Update Status of Current Draft | script | a | `../Actions/cp/update-status-of-draft.js` |  |  |
| 6 | Get URL of Published Post | script | a | `../Actions/cp/get-url.js` |  |  |
| 7 | Reapply Default Notes | script | b | `cp/contentpipline.js`: missing, never in git |  |  |
| 8 | updateStatusWithUlyssesID | script | a | `../Actions/cp/update-status-with-ulysses-id-v2.js` |  |  |
| 9 | syncStatusWithUlyssesID | script | a | `../Actions/cp/sync-status-with-ulysses-id.js` |  |  |
| 10 | ~Author Update | includeAction | d | includes Template Actions / Author Update |  |  |
| 11 | ~Beyond The Book | includeAction | d | includes Template Actions / Beyond The Book |  |  |
| 12 | ~Book Review | includeAction | d | includes Template Actions / Book Review |  |  |
| 13 | Welcome | script | a | `../Actions/cp/test-pipeline.js` |  |  |
| 14 | Destinations Tests | script | a | `../Tests/unit/cp/destinations-test.js` |  |  |
| 15 | Statuses Test | script | b | `../Tests/unit/cp/statuses-test.js`: missing, deleted 2026-12-05 by test-audit round 1 (`55e54dc`) |  |  |
| 16 | Text Utilities | script | a | `../Tests/unit/cp/text-utilities-test.js` |  |  |
| 17 | Document Factory | script | a | `../Tests/unit/cp/document-factory-test.js` |  |  |
| 18 | Drafts Document Lifecycle | script | b | `../Tests/integration/cp/drafts-document-lifecycle-test.js`: missing, deleted 2026-12-05 by test-audit round 1 (`55e54dc`) |  |  |
| 19 | Convert Draft To Sheet | script | b | `../Tests/integration/cp/convert-draft-to-sheet-test.js`: missing, deleted 2026-12-05 by test-audit round 1 (`55e54dc`) |  |  |
| 20 | Pipeline Workflow | script | b | `../Tests/integration/cp/pipeline-workflow-test.js`: missing, deleted 2026-12-05 by test-audit round 1 (`55e54dc`) |  |  |
| 21 | Recent Records | script | a | `../Tests/integration/cp/recent-records-test.js` |  |  |
| 22 | Ulysses Document Lifcycle | script | a | `../Tests/integration/cp/ulysses-document-lifecycle-test.js` |  |  |
| 23 | NocoDB Connection Test | script | b | `cp/tests/nocodb-connect.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  |
| 24 | Migrate Current Season | script | b | `bvr/actions/migrate-current-season.js`: missing, wrapper removed 2025-10-11 (`3635a69`); the action file was deleted 2026-10-19 (`e9f142b`) |  |  |
| 25 | tittleCase | script | b | `cp/tests/titleCase.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  |
| 26 | Convert drafts to sheet | script | b | `cp/tests/convert-draft-to-sheet.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  |
| 27 | Ulysses Doc | script | b | `cp/tests/ulysses-doc.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  |
| 28 | In Pipeline | script | b | `cp/tests/in-pipeline.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  |
| 29 | Add Draft to Pipeline | script | b | `cp/tests/add-draft-to-pipeline.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  |
| 30 | AirTable Extend ATRecord | script | b | `cp/tests/airtable-extend-ATRecord.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  |
| 31 | AirTable Connect | script | b | `cp/tests/airtable-connect.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  |
| 32 | Show Alert | script | c |  |  | 3 lines |
| 33 | Save Recent Docs | script | b | `cp/tests/save-recent-documents.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  |
| 34 | New Document (Ulysses) | script | b | `cp/tests/new-document-ulysses.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  |
| 35 | New Document (Drafts) | script | b | `cp/tests/new-document-drafts.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  |
| 36 | Open Document | script | b | `cp/tests/open-documents.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  |

### Coto.Studio

Created 2024-09-11, modified 2026-10-31, visibility 2016.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | ~Send to... | includeAction | d | includes My Scripts / Send to... |  |  |
| 2 | Website Questionare | prompt, insertText | d |  |  |  |

### Day One Actions

Created 2024-09-11, modified 2024-09-22, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | DayOne | script, url | c |  |  | 20 lines |
| 2 | DayOne: Inspirasion | defineTemplateTag, includeAction | d | includes "DayOne: New Entry": not in the backup |  |  |
| 3 | Append to DayOne | runShortcut | d |  |  |  |

### Email

Created 2024-09-11, modified 2026-10-31, visibility 1696.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | New Email | script | a | `../Actions/nr/new-email.js` |  |  |
| 2 | Draft in Gmail | script | a | `../Actions/nr/send-to-gmail.js` |  |  |
| 3 | Send to Fastmail | script | a | `../Actions/nr/send-to-fastmail.js` |  |  |
| 4 | Mail | mail | d |  |  |  |
| 5 | Markdown Mail | mail | d |  |  |  |
| 6 | Markdown Mail (w/ Mail Assistant) | defineTemplateTag, mail, callbackUrl | d |  |  |  |

### Examples: Mustache

Created 2025-04-21, modified 2025-04-21, visibility 480. Separators: "Formatting", "Debugging".

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Workspace Table of Contents | defineTemplateTag, htmlpreview | d |  |  | visibility 480 |
| 2 | DEMO: Pass Data to Mustache | script | c |  |  | 22 lines; visibility 480 |
| 3 | DEMO: Layout Example | defineTemplateTag, defineTemplateTag, script | c |  |  | 7 lines; visibility 480 |
| 4 | Mustache: Formatting | insertText | d |  |  | visibility 480 |
| 5 | Mustache: Misc Tags | insertText | d |  |  | visibility 480 |
| 6 | Debug: Current Draft as Template | script | c |  |  | 15 lines; visibility 480 |

### Favorites

Created 2018-06-02, modified 2026-11-23, visibility 1856. Separators: "Markdown", "Insert", "Modify Text", "Export".

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Markdown Header (#) | script | c |  | `Ctrl-Opt-Shift-Cmd-3` | 10 lines |
| 2 | Markdown Bold (**) | script | a | `../Actions/nr/bold.js` | `Cmd-B` |  |
| 3 | Markdown Emphasis (_) | script | a | `../Actions/nr/italic.js` | `Cmd-I` |  |
| 4 | Markdown Quotation (>) | script | c |  |  | 43 lines |
| 5 | List tools | script | e | `vendor/nr.js` | `Opt-Shift-Cmd-L` | Requires `vendor/nr.js` and calls its `actionMenu()` with four action names (all exist); 8 lines in all, most of them inline |
| 6 | Link tools | script | a | `../Actions/nr/link-tools.js` | `Cmd-K` |  |
| 7 | Insert MD Characters | script | a | `../Actions/nr/insert-md-characters.js` |  |  |
| 8 | Colon | insertText | d |  |  |  |
| 9 | Date | insertText | d |  |  |  |
| 10 | Insert dictation | script | c |  |  | 10 lines |
| 11 | Undo | script | c |  |  | 2 lines |
| 12 | Redo | script | c |  |  | 2 lines |
| 13 | Indent | script | c |  | `Cmd-]` | 26 lines |
| 14 | Outdent | script | c |  | `Cmd-[` | 32 lines |
| 15 | Move Lines Up | script (off), script | a | `../Actions/nr/move-lines-up.js` | `Opt-Cmd-UP` | has disabled steps |
| 16 | Move Lines Down | script (off), script | a | `../Actions/nr/move-lines-down.js` | `Opt-Cmd-DOWN` | has disabled steps |
| 17 | Delete Line | script | c |  |  | 2 lines |
| 18 | New from selection | script | c |  |  | 8 lines |
| 19 | Split Text | script | c |  | `Shift-Cmd-B` | 12 lines |
| 20 | Copy | script | c |  |  | 3 lines |
| 21 | Copy as Rich Text - V2 | script | c |  |  | 17 lines; "Changes from original" |
| 22 | Stats | script, script, script, htmlpreview | c |  |  | 239 lines; author credit and GitHub link |
| 23 | Preview Text | script | e | `shared/libraries/ActionMenu.js` (`.ts`) |  | Requires `shared/libraries/ActionMenu.js` (`.ts`) and builds a menu of five preview actions inline (all exist); 10 lines in all, most of them inline |
| 24 | Paste | script | c |  |  | 3 lines |
| 25 | Toggle Focus Mode | script, script (off) | c |  |  | 5 lines; has disabled steps |
| 26 | Toggle Theme | script | c |  |  | 7 lines |
| 27 | Word-count of selection | script | c |  | `Ctrl-Opt-Shift-Cmd-W` | 12 lines |
| 28 | Duplicate Line | script | c |  | `Opt-Shift-DOWN` | 7 lines; visibility 480 |
| 29 | Open Marked Streaming Preview | url, prompt | d |  |  |  |

### File As Actions

Created 2024-09-22, modified 2026-05-21, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | US Ultimate | none | d |  |  |  |
| 2 | MSGS | none | d |  |  |  |
| 3 | MS Ultimate | none | d |  |  |  |
| 4 | WFID | none | d |  |  |  |
| 5 | Authoring | none | d |  |  |  |
| 6 | Cabin23 | none | d |  |  |  |
| 7 | Coto.Studio | none | d |  |  |  |
| 8 | Personal | none | d |  |  |  |
| 9 | E-Mail | none | d |  |  |  |

### Keyboard - Cursor

Created 2020-10-26, modified 2024-09-11, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Up | script | c |  |  | 13 lines |
| 2 | Down | script | c |  |  | 15 lines |
| 3 | Left | script | c |  |  | 5 lines |
| 4 | Right | script | c |  |  | 3 lines |
| 5 | Previous word | script | c |  |  | 26 lines |
| 6 | Next word | script | c |  |  | 26 lines |
| 7 | Beginning of line | script | c |  |  | 3 lines |
| 8 | End of line | script | c |  |  | 3 lines |
| 9 | toggle begin / end of line | script | c |  |  | 5 lines |
| 10 | Beginning of draft | script | c |  |  | 2 lines |
| 11 | End of draft | script | c |  |  | 2 lines |
| 12 | Toggle beginning and end of draft | script | c |  |  | 4 lines |

### Keyboard-Tools

Created 2018-06-01, modified 2026-11-19, visibility 1856. Separators: "Processing", "Formatting", "Insert".

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Find | script | c |  |  | 2 lines |
| 2 | Inbox | script | c |  |  | 3 lines |
| 3 | Archive | none | d |  |  |  |
| 4 | Update tags... | script | c |  |  | 30 lines |
| 5 | Flag | script | c |  |  | 3 lines |
| 6 | Unflag | script | c |  |  | 3 lines |
| 7 | Trash | none | d |  |  |  |
| 8 | UPPER | script | c |  |  | 3 lines |
| 9 | lower | script | c |  |  | 3 lines |
| 10 | Title | script | c |  |  | 23 lines; "Adapted from sample" |
| 11 | Sort List | script | c |  |  | 5 lines |
| 12 | Strip Line Feed | script | c |  |  | 6 lines |
| 13 | Smart Parentheses | script | c |  |  | 29 lines |
| 14 | Smart Brackets | script | c |  |  | 27 lines |
| 15 | Smart Braces | script | c |  |  | 27 lines |
| 16 | Dictate new draft | script | c |  |  | 9 lines |
| 17 | Draft Modifier… | script | c |  |  | 45 lines |

### Kutt Actions

Created 2026-11-15, modified 2026-11-15, visibility 2016.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Shorten Link | script | a | `../Actions/nr/kutt-shorten-link.js` |  |  |
| 2 | Search Link | script | a | `../Actions/nr/kutt-find-link.js` |  |  |
| 3 | Edit Link | script | a | `../Actions/nr/kutt-edit-link.js` |  |  |
| 4 | Sync Kutt Links | script | a | `../Actions/nr/kutt-sync.js` |  |  |

### Link Actions

Created 2024-04-23, modified 2025-07-14, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Markdown Link | script | c |  |  | 35 lines |
| 2 | Insert Website Title | script | c |  |  | 39 lines |
| 3 | Markdown Image | script | c |  |  | 30 lines |
| 4 | Markdown Footnote | script | c |  | `Opt-Shift-Cmd-K` | 54 lines |
| 5 | Wiki Wrapper | script | c |  | `Opt-Cmd-[` | 29 lines; "Based on AgileTortoise's Smart Brackets" |
| 6 | ~Get URL of Published Post | includeAction | d | includes Content Pipeline / Get URL of Published Post |  |  |

### Markdown Actions

Created 2020-02-28, modified 2026-11-24, visibility 1536. Separators: "Basic Formatting", "Lists", "Extra Formatting", "Preview", "Export".

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Markdown Header (#) | script | c |  | `Ctrl-Cmd-H` | 10 lines |
| 2 | Markdown Bold (**) | script | c |  |  | 12 lines |
| 3 | Markdown Emphasis (_) | script | c |  | `Cmd-I` | 12 lines |
| 4 | Markdown Quotation (>) | script | c |  |  | 39 lines |
| 5 | Markdown List | script | c |  |  | 92 lines |
| 6 | Markdown Numbered | insertText | d |  |  |  |
| 7 | Markdown Task | script | c |  |  | 92 lines |
| 8 | Select Around | script | a | `../Actions/nr/select-around.js` | `Shift-Cmd-S` |  |
| 9 | CriticMarkup | script | a | `../Actions/nr/critic-markup.js` | `Shift-Cmd-M` |  |
| 10 | Inline Code (`) | script | c |  |  | 13 lines |
| 11 | Code Block (```) | script | c |  |  | 22 lines |
| 12 | Markdown Code | insertText | d |  |  |  |
| 13 | Markdown Table | script | c |  |  | 36 lines |
| 14 | Markdown Horizontal | insertText | d |  |  |  |
| 15 | Standard Preview | htmlpreview | d |  | `Opt-Cmd-P` |  |
| 16 | Preview (with MathJax Support) | htmlpreview | d |  |  |  |
| 17 | Swiss Preview | htmlpreview | d |  |  |  |
| 18 | Foghorn Preview | htmlpreview | d |  |  |  |
| 19 | Dark-Light Preview | script, htmlpreview | c |  |  | 9 lines |
| 20 | Copy as HTML | clipboard | d |  |  |  |
| 21 | Copy as Rich Text | script | c |  |  | 15 lines |

### My Scripts

Created 2020-10-02, modified 2026-12-03, visibility 1696. Separators: "Send to", "Pensives", "Scripts", "BETA Scripts", "Other".

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Send to... | script | a | `../Actions/nr/send-to.js` |  |  |
| 2 | File As... | script | a | `../Actions/nr/file-as.js` |  |  |
| 3 | Insert Template | script | a | `../Actions/nr/insert-template.js` |  | first line starts with `#`, a syntax error in JavaScriptCore |
| 4 | Content Pipeline | script (off), configure | d |  |  | disabled step requires `cp/actions/welcome.js` (missing) |
| 5 | Share | share | d |  |  |  |
| 6 | Project Manager | file | d |  |  |  |
| 7 | WFID | file | d |  |  |  |
| 8 | LLM Essay | file | d |  |  |  |
| 9 | Feature Plan | file | d |  |  |  |
| 10 | El Archivo | file | d |  |  |  |
| 11 | Morning Pages | script | a | `../Actions/nr/morning-pages.js` |  |  |
| 12 | Review Spark Notes | script | a | `../Actions/nr/bear-review-spark-notes.js` |  |  |
| 13 | Record Frisbee Score | script, prompt, prompt, prompt (off), script, prompt (off), prompt (off), insertText | c |  |  | 32 lines; has disabled steps |
| 14 | Send To-do’s to things | script, script (off) | a | `../Actions/nr/send-todos-to-things.js` |  | has disabled steps |
| 15 | I need to pack! | script | a | `../Actions/nr/items-to-pack.js` |  |  |
| 16 | Update Good Night Message | file | d |  |  |  |
| 17 | NR.com (Los Testigos) | ghost | d |  |  |  |
| 18 | Publish on NR.com | ghost | d |  |  |  |
| 19 | Bold List Items | script (off), script | a | `../Actions/nr/bold-list-items.js` |  | has disabled steps |
| 20 | Edit Markdown Table | script, script | c |  |  | 139 lines; Table Magic demo (GitHub link) |
| 21 | ~What's for lunch? | includeAction | d | includes BVR Actions / What's for lunch? |  |  |
| 22 | Clear Clipboard | clipboard | d |  |  |  |
| 23 | Write Good | script, htmlpreview | c |  |  | 77 lines; write-good by Brian Ford (GitHub link) |

### NextCloud Actions

Created 2024-09-11, modified 2025-08-25, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | NextCloud: Spark Note | webDAV | d |  |  |  |
| 2 | NextCloud: New Note | script, webDAV | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  |  |
| 3 | NextCloud: Derek | script, webDAV | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  | 31 lines in all, most of them inline |
| 4 | NextCloud: John | webDAV | d |  |  |  |

### Other Servies

Created 2018-06-01, modified 2026-11-16, visibility 1696.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Share | share | d |  |  |  |
| 2 | Copy | clipboard | d |  |  |  |
| 3 | Copy as HTML | clipboard | d |  |  |  |
| 4 | Message | message | d |  |  |  |
| 5 | Google Search | url | d |  |  |  |
| 6 | List in Reminders | reminderList | d |  |  |  |
| 7 | Reminder | reminder | d |  |  |  |
| 8 | Save to Files | export | d |  |  |  |
| 9 | Save to Files as... | script, export | c |  |  | 13 lines |
| 10 | Append to iCloud Journal | file | d |  |  |  |
| 11 | Save to Dropbox | dropbox | d |  |  |  |
| 12 | Append to Dropbox Journal | dropbox | d |  |  |  |
| 13 | New Note in Evernote | callbackUrl | d |  |  |  |
| 14 | Append to Evernote Journal | evernote | d |  |  |  |
| 15 | Evernote as Todos | script, evernote | c |  |  | 8 lines |
| 16 | Save to OneDrive | onedrive | d |  |  |  |
| 17 | Append to OneDrive Journal | onedrive | d |  |  |  |
| 18 | Save to Google Drive | googleDrive | d |  |  |  |
| 19 | Append to Google Drive Journal | googleDrive | d |  |  |  |
| 20 | Save to Box | box | d |  |  |  |
| 21 | Append to Box Journal | box | d |  |  |  |
| 22 | Print | print | d |  |  |  |
| 23 | Task in Things | callbackUrl | d |  |  |  |
| 24 | Task in Things | callbackUrl | d |  |  |  |
| 25 | Sheet in Ulysses | callbackUrl | d |  |  |  |
| 26 | Copy to Notion | clipboard, url | d |  |  |  |
| 27 | Add To Notion | script, script | c |  |  | 134 lines; directory-style description |
| 28 | Pushover Message | script | a | `../Actions/nr/pushover-message.js` |  |  |

### Personal

Created 2024-09-11, modified 2024-11-04, visibility 2016.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | ~Send to... | includeAction | d | includes My Scripts / Send to... |  |  |
| 2 | ~Thoughts for... | includeAction | d | includes Template Actions / Thoughts for... |  |  |
| 3 | Meat Reminders | script | b | `nr/actions/meat-remiders.js`: missing, wrapper removed 2025-10-11 (`3635a69`); the action was deleted as unused 2026-10-28 (`9434618`) |  |  |

### Query Actions

Created 2026-10-17, modified 2026-10-31, visibility 2016.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Genreate Query Letter | script | a | `../Actions/nr/query-letter.js` |  |  |
| 2 | ~Send to Fastmail | includeAction | d | includes Email / Send to Fastmail |  |  |
| 3 | Copy to Query Manager | script | c |  |  | 18 lines; same description as Copy as Rich Text - V2 |

### Send To Actions

Created 2024-09-11, modified 2026-11-25, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | ~Morning Pages | includeAction | d | includes My Scripts / Morning Pages |  |  |
| 2 | Add to Spark Notes | includeAction | d | includes Bear Actions / Bear: Spark Note |  |  |
| 3 | My Notebook | script | b | `../Actions/nr/add-to-my-notebook.js`: missing, renamed `nr/bear-new-and-file.js` on 2026-10-27 (`dc6c940`) |  |  |
| 4 | Ulysses | script | a | `../Actions/cp/send-to-ulysses.js` |  |  |
| 5 | Bear | script | a | `../Actions/nr/send-to-bear.js` |  | first line starts with `#`, a syntax error in JavaScriptCore |
| 6 | NextCloud | script | a | `../Actions/nr/send-to-nextcloud.js` |  | first line starts with `#`, a syntax error in JavaScriptCore |
| 7 | iMessage | script | c |  |  | 5 lines |

### Social Media

Created 2024-09-11, modified 2024-09-11, visibility 2016.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Twitter Splitter | script | c |  |  | 30 lines |
| 2 | Hashtags | script, url | c |  |  | 20 lines |
| 3 | Tweet | twitter | d |  |  |  |
| 4 | Tweet with Twitter app | url | d |  |  |  |

### Template Actions

Created 2024-09-22, modified 2025-10-04, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | Author Update | script | a | `../Actions/nr/author-update.js` |  |  |
| 2 | Beyond The Book | script | a | `../Actions/cp/beyond-the-book.js` |  |  |
| 3 | Docker Log | createDraft | d |  |  |  |
| 4 | Book Review | createDraft, insertText (off) | d |  |  | has disabled steps |
| 5 | Thoughts for... | script, script | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  | 83 lines in all, most of them inline |
| 6 | Things Project Template | script | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  |  |
| 7 | New Script | script | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  | 7 lines in all, most of them inline |
| 8 | Family Finances | createDraft | d |  |  |  |
| 9 | Online Application | script | b | `nr/actions/insert-template-application.js`: missing, wrapper removed 2025-10-11 (`3635a69`); the code is now `src/Actions/nr/insert-template-application.js` |  |  |

### Things

Created 2026-10-28, modified 2026-11-22, visibility 1856.

| # | Action | Steps | Class | Script, file or target | Key | Notes |
|---|---|---|---|---|---|---|
| 1 | @date | script | a | `../Actions/nr/things-insert-date.js` |  | visibility 1856 |
| 2 | @area | script | a | `../Actions/nr/things-insert-area.js` |  |  |
| 3 | @project | script | a | `../Actions/nr/things-insert-project.js` |  |  |
| 4 | @tags | insertText (off), script | a | `../Actions/nr/things-insert-tags.js` |  | has disabled steps |
| 5 | @note | script | a | `../Actions/nr/add-note.js` |  |  |
| 6 | Things Format Helper | script | a | `../Actions/nr/things-format-help.js` |  |  |
| 7 | Things Parser | script | a | `../Actions/nr/things-parser.js` |  |  |


## 4. Repo action files

Every file under `src/Actions`, with the Drafts action that requires it. "Also reached by" lists Include Action wrappers and code that queues the action by name. "Flow" means a flow under `Library/Tests/flows/` runs the file in the simulator. "First commit" follows renames back to the file's first appearance. "Last own change" is the last commit that touched it, leaving out the bulk sweeps that touched more than 15 action files at once (the 2026-12-04 move to `src/`, the 2026-12-01 comment removal, the October 2025 and October 2026 refactors). Most action files are four or five lines that call into `src/Scripts/modules/`, so their dates say little about how much the feature changes.

No file is required by two Drafts actions directly; files reach more than one action only through Include Action wrappers. `git log --since=2026-12-03 --diff-filter=A -- src/Actions` lists every file, but only because the move commit `2853d13` (2026-12-04) shows renames as additions under that path. All 87 were pure renames (`R100`), and following them, every file predates the backup. So none of the seven files without an action is explained by being newer than the export.

| File | Drafts action | Also reached by | Flow | First commit | Last own change | Lines |
|---|---|---|---|---|---|---|
| `bvr/archive-notes.js` | BVR Actions / Archive Notes |  |  | 2024-06-11 | 2024-07-02 | 4 |
| `bvr/bus-ride-home.js` | BVR Actions / Bus Home |  |  | 2024-06-11 | 2026-10-27 | 4 |
| `bvr/bvr-action-menu.js` | BVR Actions / BVR |  |  | 2024-09-22 | 2026-11-22 | 4 |
| `bvr/cancel-game.js` | BVR Actions / Game Canceled |  | yes | 2024-06-11 | 2026-12-01 | 4 |
| `bvr/clean-team-emails.js` | BVR Actions / Clean Emails |  |  | 2026-12-01 | 2026-12-01 | 4 |
| `bvr/clean-up-coaching-document.js` | BVR Actions / Clean Up Coaching Document |  |  | 2026-11-20 | 2026-11-20 | 4 |
| `bvr/clear-attendance.js` | BVR Actions / Clear Attendance |  |  | 2024-06-11 | 2026-11-13 | 4 |
| `bvr/copy-player-names.js` | BVR Actions / Copy Player Name |  |  | 2024-06-11 | 2026-11-04 | 4 |
| `bvr/create-end-of-season-tasks.js` | BVR Actions / End of Season Items |  |  | 2024-06-11 | 2026-10-20 | 4 |
| `bvr/create-game-day-tasks.js` | BVR Actions / Game Day Tasks |  |  | 2024-05-27 | 2024-05-27 | 4 |
| `bvr/create-weekly-schedule.js` | BVR Actions / Weekly Email |  | yes | 2024-06-11 | 2026-11-06 | 4 |
| `bvr/create-welcome-letter.js` | BVR Actions / Welcome Letter |  |  | 2024-05-27 | 2025-03-22 | 4 |
| `bvr/edit-game.js` | BVR Actions / Edit Game Score |  |  | 2024-06-11 | 2026-10-21 | 4 |
| `bvr/edit-season.js` | none: Edit Season carries these two lines inline instead |  |  | 2024-06-11 | 2026-10-18 | 4 |
| `bvr/email-team.js` | BVR Actions / Email Team |  | yes | 2024-06-11 | 2026-12-01 | 4 |
| `bvr/insert-player-name.js` | BVR Actions / Insert Player Name |  |  | 2024-06-11 | 2025-04-08 | 4 |
| `bvr/practice-plan-create-test.js` | BVR Actions / Test: Create Practice Plan |  | yes | 2026-12-01 | 2026-12-01 | 4 |
| `bvr/practice-plan-create.js` | BVR Actions / Create Practice Plan |  | yes | 2024-05-27 | 2024-05-27 | 4 |
| `bvr/practice-plan-delete.js` | BVR Actions / Delete Practice Plan |  |  | 2024-06-11 | 2026-11-15 | 4 |
| `bvr/practice-plan-load.js` | BVR Actions / Load Practice Plan | queued by Record Attendance | yes | 2024-05-27 | 2024-05-27 | 4 |
| `bvr/record-attendance-dry-run.js` | BVR Actions / Addendance Dry Run |  |  | 2026-10-10 | 2026-12-03 | 32 |
| `bvr/record-attendance.js` | BVR Actions / Record Attendance |  | yes | 2024-05-27 | 2026-11-22 | 10 |
| `bvr/record-score.js` | BVR Actions / Record Game Score |  | yes | 2024-05-27 | 2024-11-09 | 4 |
| `bvr/start-new-season.js` | BVR Actions / Start New Season |  | yes | 2024-06-11 | 2026-10-19 | 4 |
| `bvr/submit-game-report.js` | BVR Actions / Submit Game Report |  |  | 2024-05-27 | 2024-05-27 | 4 |
| `bvr/update-roster.js` | BVR Actions / Update Roster |  |  | 2024-06-11 | 2025-06-06 | 4 |
| `cabin23/itj-generate-show-links.js` | Cabin23 / ITJ Create Episode Dict |  |  | 2024-05-27 | 2025-10-02 | 98 |
| `cp/add-draft-to-pipeline.js` | Content Pipeline / Add Draft to Pipeline | queued as `nextAction` by two CP templates | yes | 2024-05-27 | 2025-10-01 | 3 |
| `cp/add-sheet-to-pipeline.js` | Content Pipeline / Add Sheet to Pipeline |  |  | 2024-05-27 | 2024-05-27 | 3 |
| `cp/beyond-the-book.js` | Template Actions / Beyond The Book | Content Pipeline / ~Beyond The Book (include) |  | 2024-09-24 | 2026-12-05 | 4 |
| `cp/get-url.js` | Content Pipeline / Get URL of Published Post | Link Actions / ~Get URL of Published Post (include) | yes | 2024-05-27 | 2026-12-04 | 9 |
| `cp/send-to-ulysses.js` | Send To Actions / Ulysses | Beta Scripts / Ulysses: Newsletter (include) |  | 2026-11-25 | 2026-12-03 | 15 |
| `cp/sync-status-with-ulysses-id.js` | Content Pipeline / syncStatusWithUlyssesID | called from Ulysses through a `runAction` URL in CP settings |  | 2024-05-27 | 2024-05-27 | 3 |
| `cp/test-pipeline.js` | Content Pipeline / Welcome |  |  | 2026-11-15 | 2026-11-15 | 5 |
| `cp/update-status-of-draft.js` | Content Pipeline / Update Status of Current Draft |  | yes | 2024-05-27 | 2024-08-19 | 3 |
| `cp/update-status-with-ulysses-id-v2.js` | Content Pipeline / updateStatusWithUlyssesID | called from Ulysses through a `runAction` URL in CP settings |  | 2024-05-27 | 2024-05-27 | 4 |
| `cp/welcome.js` | Content Pipeline / Welcome |  | yes | 2024-05-27 | 2025-10-01 | 4 |
| `nr/add-note.js` | Things / @note |  |  | 2026-10-30 | 2026-10-30 | 9 |
| `nr/addition.js` | none: CriticMarkup toggle added 2026-11-19, not installed |  |  | 2026-11-19 | 2026-11-19 | 3 |
| `nr/author-update.js` | Template Actions / Author Update | Content Pipeline / ~Author Update (include) |  | 2024-05-27 | 2026-12-05 | 4 |
| `nr/bear-new-and-file.js` | Bear Actions / Bear: New & File |  |  | 2026-10-27 | 2026-10-27 | 3 |
| `nr/bear-new-and-return.js` | Bear Actions / Bear: New & Return |  |  | 2026-10-27 | 2026-10-27 | 3 |
| `nr/bear-review-spark-notes.js` | My Scripts / Review Spark Notes |  |  | 2026-10-27 | 2026-10-27 | 4 |
| `nr/bear-spark-note.js` | Bear Actions / Bear: Spark Note | Send To Actions / Add to Spark Notes (include) |  | 2026-10-27 | 2026-10-27 | 3 |
| `nr/bold-list-items.js` | My Scripts / Bold List Items |  |  | 2026-11-15 | 2026-11-15 | 5 |
| `nr/bold.js` | Favorites / Markdown Bold (**) |  |  | 2026-11-20 | 2026-11-20 | 3 |
| `nr/comment.js` | none: CriticMarkup toggle added 2026-11-19, not installed |  |  | 2026-11-19 | 2026-11-19 | 3 |
| `nr/critic-markup.js` | Markdown Actions / CriticMarkup |  |  | 2026-11-19 | 2026-11-19 | 13 |
| `nr/delete.js` | none: CriticMarkup toggle added 2026-11-19, not installed |  |  | 2026-11-19 | 2026-11-19 | 3 |
| `nr/file-as.js` | My Scripts / File As... |  |  | 2024-09-22 | 2024-09-22 | 4 |
| `nr/highlight.js` | none: CriticMarkup toggle added 2026-11-19, not installed |  |  | 2026-11-19 | 2026-11-19 | 3 |
| `nr/insert-md-characters.js` | Favorites / Insert MD Characters |  |  | 2024-09-22 | 2026-11-22 | 4 |
| `nr/insert-template-application.js` | none: Online Application requires the old path `nr/actions/insert-template-application.js` |  |  | 2025-08-19 | 2026-12-05 | 55 |
| `nr/insert-template.js` | My Scripts / Insert Template |  |  | 2024-09-22 | 2024-09-22 | 4 |
| `nr/italic.js` | Favorites / Markdown Emphasis (_) |  |  | 2026-11-20 | 2026-11-20 | 3 |
| `nr/items-to-pack.js` | My Scripts / I need to pack! |  |  | 2024-06-30 | 2026-12-05 | 62 |
| `nr/kutt-edit-link.js` | Kutt Actions / Edit Link |  |  | 2026-11-15 | 2026-11-15 | 10 |
| `nr/kutt-find-link.js` | Kutt Actions / Search Link |  |  | 2026-11-15 | 2026-11-15 | 10 |
| `nr/kutt-shorten-link.js` | Kutt Actions / Shorten Link |  |  | 2026-11-15 | 2026-11-15 | 10 |
| `nr/kutt-sync.js` | Kutt Actions / Sync Kutt Links |  |  | 2026-11-15 | 2026-11-15 | 10 |
| `nr/link-tools.js` | Favorites / Link tools |  |  | 2024-05-27 | 2026-12-03 | 26 |
| `nr/lunch-reminders.js` | BVR Actions / Lunch Reminders |  |  | 2026-11-16 | 2026-11-16 | 6 |
| `nr/morning-pages.js` | My Scripts / Morning Pages | Send To Actions / ~Morning Pages (include) | yes | 2024-05-27 | 2026-12-03 | 47 |
| `nr/move-lines-down.js` | Favorites / Move Lines Down |  |  | 2026-11-13 | 2026-11-13 | 3 |
| `nr/move-lines-up.js` | Favorites / Move Lines Up |  |  | 2026-11-13 | 2026-11-13 | 3 |
| `nr/new-email.js` | Email / New Email |  |  | 2026-10-31 | 2026-10-31 | 6 |
| `nr/pushover-message.js` | Other Servies / Pushover Message |  |  | 2024-05-27 | 2025-10-02 | 6 |
| `nr/query-letter.js` | Query Actions / Genreate Query Letter |  |  | 2026-10-06 | 2026-10-12 | 7 |
| `nr/select-around.js` | Markdown Actions / Select Around |  |  | 2026-11-24 | 2026-11-24 | 3 |
| `nr/send-to-bear.js` | Send To Actions / Bear |  |  | 2024-09-22 | 2024-09-22 | 4 |
| `nr/send-to-fastmail.js` | Email / Send to Fastmail | Query Actions / ~Send to Fastmail (include) | yes | 2026-10-12 | 2026-11-25 | 10 |
| `nr/send-to-gmail.js` | Email / Draft in Gmail | BVR Actions / ~Draft in Gmail (include) | yes | 2026-10-31 | 2026-11-25 | 10 |
| `nr/send-to-nextcloud.js` | Send To Actions / NextCloud |  |  | 2024-09-22 | 2024-09-22 | 4 |
| `nr/send-to.js` | My Scripts / Send to... | BVR Actions / ~Send to... (include); Content Pipeline / ~Send to... (include); Coto.Studio / ~Send to... (include); Personal / ~Send to... (include) |  | 2024-09-22 | 2024-09-22 | 4 |
| `nr/send-todos-to-things.js` | My Scripts / Send To-do’s to things | queued by Morning Pages | yes | 2026-10-27 | 2026-12-03 | 30 |
| `nr/substitution.js` | none: CriticMarkup toggle added 2026-11-19, not installed |  |  | 2026-11-19 | 2026-11-19 | 3 |
| `nr/things-format-help.js` | Things / Things Format Helper |  |  | 2026-10-28 | 2026-10-28 | 9 |
| `nr/things-insert-area.js` | Things / @area |  | yes | 2026-10-28 | 2026-12-03 | 17 |
| `nr/things-insert-date.js` | Things / @date |  |  | 2026-10-28 | 2026-12-03 | 21 |
| `nr/things-insert-project.js` | Things / @project |  |  | 2026-10-30 | 2026-12-03 | 25 |
| `nr/things-insert-tags.js` | Things / @tags |  | yes | 2026-11-15 | 2026-12-03 | 23 |
| `nr/things-parser.js` | Things / Things Parser | queued by name by BVR `Team` and Items to Pack |  | 2026-10-27 | 2026-12-03 | 17 |
| `nr/whats-for-lunch.js` | BVR Actions / What's for lunch? | My Scripts / ~What's for lunch? (include) |  | 2026-11-16 | 2026-11-16 | 6 |

### Names that code finds by name

Every action and group name the repo's code, settings or Drafts-side menu lists look up, and whether the backup has it. All of them resolve; two resolve ambiguously.

| Name | Kind | Looked up by | In the backup |
|---|---|---|---|
| `Things Parser` | action | `Team.ts` (game-day and end-of-season projects), `nr/items-to-pack.js` | Things. Archived's "Things Parser (old)" has a different name, so no clash |
| `Shortcut: Attendance Taken`, `Load Practice Plan` | actions | `Attendance.ts` (Record Attendance) | BVR Actions |
| `Send To-do’s to things` (curly apostrophe), `New from selection`, `DayOne` | actions | `nr/morning-pages.js` | My Scripts, Favorites, Day One Actions |
| `Markdown Link`, `Insert Website Title`, `Clear Clipboard` | actions | `cp/get-url.js`, `nr/link-tools.js` | Link Actions (inline scripts), My Scripts |
| `Add Draft to Pipeline` | action | `nextAction` of the `authorUpdate` and `beyondTheBook` templates in `cp/templates.yaml`, queued by `Template.ts` | Content Pipeline, **twice**: the working one in "Actions" and a broken one in "Other". `Action.find` returns the first it finds |
| `updateStatusWithUlyssesID`, `syncStatusWithUlyssesID` | actions | `runAction` URLs in `cp/settings.yaml.tpl`, called back from Ulysses | Content Pipeline |
| `Template Actions`, `NextCloud Actions`, `File As Actions`, `Send To Actions`, `Bear Actions`, `Link Actions` | groups | `ActionMenu.createFromGroup()` in `insert-template.js`, `send-to-nextcloud.js`, `file-as.js`, `send-to.js`, `send-to-bear.js`, `link-tools.js` | All present |
| The menu lists in BVR (6 names), Insert MD Characters (5), Preview Text (5) and List tools (4) | actions | `actionList` arrays in the Drafts Script steps | All present |
| `Welcome` | action | Nothing queues it, but Content Pipeline has two (`cp/welcome.js` and the test `cp/test-pipeline.js`) | Ambiguous if anything ever does |

The simulator's action registry (`scripts/lib/simulator/action-registry.ts`) and the flows use a few labels that differ from the Drafts names: "Send to Gmail" for Draft in Gmail, "Get URL" for Get URL of Published Post, "Insert Things Area" and "Insert Things Tags" for @area and @tags. Nothing queues those names, so this is harmless, but a future flow that tests queueing should use the Drafts names.

## 5. Duplicates

Same name in more than one place:

| Name | Where | Same steps? |
|---|---|---|
| Markdown Header (#), Markdown Bold (\*\*), Markdown Emphasis (\_), Markdown Quotation (>) | Favorites and Markdown Actions | No. Favorites' Bold and Emphasis require `nr/bold.js` and `nr/italic.js`; the other six are inline variants. Both Emphasis actions are bound to `Cmd-I` |
| Save to Files as... | Action Scripting and Other Servies | Same script, different export settings |
| Copy as HTML | Markdown Actions and Other Servies | Yes |
| Share | My Scripts and Other Servies | Yes |
| Copy | Favorites (script) and Other Servies (clipboard step) | No |
| WFID | File As Actions (tag and archive) and My Scripts (file step) | No, different jobs |
| Task in Things | Other Servies, twice | No |
| Welcome | Content Pipeline, twice | No: `cp/welcome.js` and `cp/test-pipeline.js` |
| Add Draft to Pipeline | Content Pipeline, twice | No: one works, one requires a removed path |
| ~Send to... | BVR Actions, Content Pipeline, Coto.Studio, Personal | Yes, by design: each includes My Scripts' Send to... |

Same script under different names: Ulysses: With Tags and Ulysses: Without Tags (Beta Scripts, differ only in their callback steps); META Data (Beta Scripts) and NextCloud: New Note (both broken on `nr.js`). Swiss Preview and Foghorn Preview (Markdown Actions) have identical steps, so one of them does not show the style its name says.

Inline scripts that do what a repo file already does:

| Inline action | Repo equivalent |
|---|---|
| Markdown Actions: Markdown Bold (\*\*), Markdown Emphasis (\_) | `nr/bold.js`, `nr/italic.js` (Favorites) |
| Archived: Things Parser (old) | `nr/things-parser.js` (Things) |
| Archived: Send to Gmail (URL steps) | `nr/send-to-gmail.js` (Email: Draft in Gmail) |
| BVR Actions: Edit Season (two lines inline) | `bvr/edit-season.js`, unused |
| Beta Scripts: Ulysses: With Tags, Without Tags | `cp/send-to-ulysses.js` (Send To Actions: Ulysses) |
| Favorites: Preview Text, List tools (menus built inline) | The `actionList` pattern of `nr/insert-md-characters.js` and `bvr/bvr-action-menu.js`. List tools still uses `actionMenu()` from `vendor/nr.js`, which nothing in the repo calls |
| Archived: Footnote 2 | Link Actions: Markdown Footnote (also inline) |
| Query Actions: Copy to Query Manager | Favorites: Copy as Rich Text - V2 and Markdown Actions: Copy as Rich Text, which share its description (all inline) |

## 6. Gaps and oddities

**Broken requires, by cause** (33 actions):

| Cause | When | Actions |
|---|---|---|
| Old wrapper files under `Library/Scripts/{bvr,cp,nr}/{actions,tests}/` removed in "Prepare repository for release" (`3635a69`) | 2025-10-11 | Content Pipeline "Other": NocoDB Connection Test, Migrate Current Season, tittleCase, Convert drafts to sheet, Ulysses Doc, In Pipeline, Add Draft to Pipeline, AirTable Extend ATRecord, AirTable Connect, Save Recent Docs, New Document (Ulysses), New Document (Drafts), Open Document. Template Actions: Online Application. Personal: Meat Reminders (its replacement was also deleted, on 2026-10-28) |
| `nr.js` moved to `vendor/nr.js` (`3709f34`) | 2025-10-02 | Template Actions: Thoughts for..., Things Project Template, New Script. NextCloud Actions: NextCloud: New Note, NextCloud: Derek. Beta Scripts: META Data. Archived: Paprika Recipe |
| `audibleScrapper.js` moved to `vendor/` (`3709f34`), then deleted (`2606013`) | 2025-10-02 | Beta Scripts: Auible Scrapper |
| `add-to-my-notebook.js` renamed `bear-new-and-file.js` (`dc6c940`) | 2026-10-27 | Send To Actions: My Notebook |
| Test files deleted by test-audit round 1 (`55e54dc`) | 2026-12-05 | Content Pipeline: Statuses Test, Drafts Document Lifecycle, Convert Draft To Sheet, Pipeline Workflow |
| Never in git | unknown | Content Pipeline: Reapply Default Notes (`cp/contentpipline.js`). BVR Actions: Load workspace, Mustache Template Test, Get Season Data (`bvr/tests/`). Beta Scripts: openContent (`contentpipline.js`) |

Test-audit rounds 2 and 3 landed later the same day (`dd77579`, `384d5d5`) and are not in the counts above. They removed `integration/cp/recent-records-test.js`, `unit/cp/document-factory-test.js` and `integration/cp/ulysses-document-lifecycle-test.js`, so the Recent Records, Document Factory and Ulysses Document Lifcycle actions are broken too. Of Content Pipeline's Unit and Integration test actions, only those for `destinations-test.js` and `text-utilities-test.js` still have a file, and both now run under `bun run test`, so the whole set can go, as that audit planned.

**Other things worth a look:**

- **Script steps that start with `#`.** Insert Template, Send To Actions: Bear, Send To Actions: NextCloud (section 1). A one-character fix in Drafts (`#` to `//`) if they are wanted.
- **Include Action steps whose target is not in the backup.** Action Scripting's ⸁ Smart Code, ⸁ Time/Date… and ⸁ Clipboard…, and Day One's DayOne: Inspirasion (includes "DayOne: New Entry"). Each fails when run.
- **The My Scripts "Content Pipeline" action** loads the Content Pipeline workspace through a Configure step. Its disabled Script step still requires `cp/actions/welcome.js`, removed in 2025.
- **Disabled steps** sit in 12 actions, among them Move Lines Up and Down (an old inline version kept off beside the repo require), Bold List Items, Send To-do’s to things and Record Frisbee Score.
- **Service steps that may no longer work:** Tweet (`twitter` step) and Tweet with Twitter app (Social Media), iPhone only (`medium` step, Beta Scripts), and the Evernote, Dropbox, OneDrive, Google Drive and Box steps in Other Servies and Beta Scripts. Whether Drafts still runs them, and whether the accounts exist, was not checked.
- **Test and probe actions mixed into working groups.** BVR Actions' "Tests" section and Content Pipeline's "Tests" and "Other" sections hold 29 actions, 19 of them broken.
- **Group names with typos** that code does not depend on: "Other Servies", "Archived " (trailing space). Renaming them is safe; renaming a group in the table in section 4 is not.

## 7. What "in use" could mean

| Meaning | Measurable from | What it shows today | Limits |
|---|---|---|---|
| Installed | The export | 341 actions | Says nothing about use |
| Reachable | Group visibility, menus (`createFromGroup`, `actionList`), Include Action wrappers, shortcuts | 20 shortcuts; 6 groups opened through menus; 24 actions that include another. Three groups have visibility 0 | The visibility values are not labeled; a hidden action can still run from a menu, a URL or another action |
| Works | Static checks of requires, include targets and syntax | 33 broken requires, 4 missing include targets, 3 likely syntax errors | Static only. Inline scripts were not run; a service step can fail at run time |
| Wired into other code | `queueAction`, `Action.find`, `runAction` URLs, templates (section 4) | 12 action names queued by code or settings, 20 more in Drafts-side menu lists, and 6 group names, all present | Says the action is needed, not that its caller runs |
| Tested | Flows under `Library/Tests/flows/` | 19 Drafts actions have a flow (BVR 9, Content Pipeline 4, the rest 6) | Shows the code works in the simulator, not that anyone runs it |
| Maintained | Git history of the required file | Last own change per file (section 4) | Action files are thin wrappers, and bulk sweeps touch everything. A recent commit means someone worked on it, often an agent |
| Group activity | Group `modifiedAt` | 15 groups changed since 2026-10-01; 6 not since 2024 | What counts as a modification is not documented; it is not run data |
| Ran, and how often | Drafts' action log, through the scripting API | Not measured | Needs the probe below |

**A probe that could measure runs.** `types/drafts.d.ts` has no last-run or run-count property on `Action`, but it exposes two things a script can read. `Action.recent()` returns recently used actions, newest first. Each draft's `actionLogs` returns `ActionLog` entries with `executedAt`, `action` (undefined if the action was deleted), `status` (completed, failed, cancelled and so on) and `executedDevice`. A read-only script run once through Eval Draft (`drafts-runtime.md`, "Testing inside Drafts") could:

1. Query drafts with `Draft.query("", "all", [])` and again with `"trash"`.
2. For each log entry, tally by `action.uuid`: name, run count, first and last `executedAt`, counts by status and by device.
3. Add the order from `Action.recent()`.
4. End with the tally as text (or write it to one new draft), with no draft content in it.

The result joins to this audit by action UUID. It cannot see runs whose draft was deleted and emptied from the trash, runs of actions whose log level turns logging off (if one of the three `logLevel` values does), or entries Drafts has pruned, if it prunes. Whether action logs sync between devices is not in the types, so run it on the Mac and the iPhone and compare `executedDevice`. Each draft's logs are read in memory, with no iCloud file access, so it should be quick, but it has not been tried.

## 8. Open questions for the owner

1. **The broken actions in menus you open.** My Notebook (Send to...), Thoughts for..., Things Project Template, New Script and Online Application (Insert Template), Meat Reminders (Personal), NextCloud: New Note and NextCloud: Derek. Default: delete My Notebook and Meat Reminders, whose code was removed on purpose. Repoint Online Application at `../Actions/nr/insert-template-application.js`. For the five `nr.js` actions, change `require("nr.js")` to `require("vendor/nr.js")` only for those you still use, and delete the rest.
2. **The three Script steps that start with `#`.** Default: change `#` to `//` in Insert Template, Send To: Bear and Send To: NextCloud, then run Insert Template once to confirm it opens.
3. **Content Pipeline's "Other" section and broken test actions.** Default: delete the 13 broken "Other" actions and Show Alert, and the four test actions whose files are gone. Delete Reapply Default Notes as well; if you want that feature, ask for it as new work. Delete the remaining Unit and Integration actions as test-audit rounds 2 and 3 remove their files. Rename the test "Welcome" to "Welcome (Test)" so the group has no duplicate names.
4. **Groups that look retired:** Beta Scripts, Action Scripting, Examples: Mustache, Social Media, NextCloud Actions, and the service actions in Other Servies. Default: run the probe (question 7) first. Then export each group you do not use to a file outside the repo and delete it from Drafts. Keep Archived as the parking place, and move single actions there rather than deleting them when unsure.
5. **Favorites against Markdown Actions.** Default: point Markdown Actions' Bold and Emphasis at `nr/bold.js` and `nr/italic.js` (or include the Favorites ones), and drop `Cmd-I` from the Markdown Actions copy so only Favorites' Emphasis has it.
6. **The seven repo files with no action.** Default: point Edit Season at `../Actions/bvr/edit-season.js` so the file is the one that runs. Install the five CriticMarkup toggles in Markdown Actions if you want them as separate keys, and delete them otherwise (the CriticMarkup action already resolves marks).
7. **Measure use with the action-log probe.** Default: yes, as a small read-only script added to the repo in a later change, run once on the Mac and once on the iPhone, with its counts joined to this audit before any group is deleted.
8. **Keeping the backup.** It holds an email address and Notion identifiers, so it should not go into git. Default: copy the folder somewhere durable outside the repo, and take a fresh export after the cleanup to compare.
