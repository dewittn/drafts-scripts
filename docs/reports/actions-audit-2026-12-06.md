# Actions Audit, 2026-12-06

**Report.** A one-time look, not kept up to date. Obsolete once the owner has finished removing actions in Drafts and taken a fresh export of the action groups: remove this page and its data then.

Which Drafts actions the owner does not really run, so the owner can review those scripts directly and decide what to keep or delete. The answer is "Candidates to remove", right after the summary. The rest of the page is the evidence behind it: which actions exist, which run code from this repo, which are broken, and what the action logs show. Nothing is automated, and nothing is done in Drafts for the owner. Nothing in the repo or in Drafts was changed to make it. It adds this page and the run counts in `actions-audit-2026-12-06.json` beside it; the probe that produced them ran in a scratch draft that was trashed afterwards.

**What it ran against.** The Drafts action backup in `~/Downloads/2026-12-03-16-41-30/`: 27 `.draftsActionGroup` files (188K), one per action group, exported from Drafts on 2026-12-03 at 16:41. The repo at `55e54dc` (2026-12-05). That commit is test-audit round 1, which landed during this audit and deleted four test files that Drafts actions still require (section 6). **The backup sits in Downloads and is not durable.** This page is the lasting record of what it held. To repeat the audit, export the action groups from Drafts again. Run counts come from Drafts' action logs, read on 2026-12-06 (section 9).

**How it was done.** Each `.draftsActionGroup` file is zlib-compressed JSON. Throwaway Bun scripts inflated the files, listed every action and its steps, pulled each `require()` out of the Script steps, resolved it against `Library/Scripts/` the way Drafts does (`../Actions/x.js` maps to `src/Actions/x.js`, anything else to `src/Scripts/`, `.js` falling back to the `.ts` source), and checked the result against `git ls-tree HEAD`. Git history was followed through renames for each missing path. Scripts were scanned for credentials, email addresses and phone numbers, and the hits were read with their values masked. No Drafts action was run and Drafts' own data store was not read. The usage figures came later, from one read-only script run through Eval Draft (section 9).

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
| Other Services | 28 | 1 | 0 | 3 | 24 | 0 | 0 | 2018-06-01 | 2026-11-16 | 1696 |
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

- **What this audit is for: finding actions the owner does not run.** "Candidates to remove", next, lists them for review, from the strongest evidence to the weakest: 9 whole groups with no logged run or none in years, 8 groups where only one to three actions run, 75 actions with no run inside groups in active use, and 32 more seen only rarely or long ago. The owner decides what to remove; section 8 holds the facts and notes that go with the list.
- **341 actions in 27 groups, plus 34 separators.** 81 run repo code, 105 carry their own script (about 2,950 non-blank lines), 118 have no script step, 4 mix the two, and 33 require a path that no longer exists.
- **The export holds no usage data, so run counts come from Drafts' action logs (section 9).** No action in the export has a date, a run count or a log. A read-only probe on 2026-12-06 read the action log of every draft, kept and trashed. 97 of the 341 actions have at least one logged run (71 of them since 2026-10-01) and 244 have none. The counts are a floor: a log goes when its draft is emptied from the trash, and the owner uses Drafts as a notepad. A logged run proves use; no run does not prove disuse. 106 of the 244 are set to log level 0 or 1, which appear to keep few or no entries, so for them no run says almost nothing.
- **The most-run actions are Eval Draft (620 runs), Record Game Score (268), Content Pipeline (131, the My Scripts action that opens the workspace), Game Day Tasks (81), Record Attendance (69, every entry "failed") and the two Content Pipeline "Welcome" actions (60 and 48).** BVR Actions is the busiest group: 30 of its 35 actions have a run. Kutt Actions (4 of 4), Query Actions (3 of 3) and Things (6 of 7) have runs on nearly every action, almost all of them since November 2026.
- **Broken actions sit in menus the owner opens, but none has run since it broke.** Send to... lists "My Notebook", whose file was renamed `nr/bear-new-and-file.js` on 2026-10-27 (Bear: New & File replaced it); its last logged run is 2026-03-06. Template Actions, the group Insert Template shows, has four broken actions: Thoughts for..., Things Project Template and New Script still require `nr.js`, moved to `vendor/nr.js` on 2025-10-02, and Online Application requires a wrapper path removed on 2025-10-11 although its code is still in the repo as `nr/insert-template-application.js`. Online Application last ran on 2025-07-15 and Thoughts for... on 2022-04-28; the other two have no logged run. Personal's "Meat Reminders" points at a file deleted as unused on 2026-10-28 and last ran on 2023-09-12. NextCloud's two script actions require `nr.js` and have no logged run. Content Pipeline's "Reapply Default Notes" requires `cp/contentpipline.js`, which was never in git, and has no logged run.
- **Three menu launchers probably do not parse.** The Script steps of Insert Template (My Scripts), and of Bear and NextCloud (Send To Actions), begin with `# Action Group: ...` where their siblings use `//`. JavaScriptCore rejects a line that starts with `#` ("Invalid character: '#'", checked with Bun's runtime, which is also JavaScriptCore). Not checked in the app. If they fail, the whole Template Actions group is unreachable through Insert Template, which would also explain why its broken actions went unnoticed. The logs do not fit this for Send To: Bear, which has two completed runs, the last on 2026-11-15. Either its Script step changed after that run or Drafts accepts the line. Insert Template (log level 0) and Send To: NextCloud (log level 1) have no logged run.
- **Content Pipeline is half broken: 18 of its 36 actions.** 13 in its "Other" section require `cp/tests/` and other wrapper paths removed on 2025-10-11. Four test actions require files that test-audit round 1 deleted (expected; that audit's open question 2). No action in "Other" or "Tests" has a logged run after 2025-09-26. The group also has two actions named "Welcome" and two named "Add Draft to Pipeline". The second "Add Draft to Pipeline" is broken, and the Author Update and Beyond the Book templates queue that name through `Action.find`, which returns the first match. Neither "Add Draft to Pipeline" has a logged run after October 2023. Both "Welcome" actions ran as recently as 2026-12-05, including the one that runs the test script `cp/test-pipeline.js`.
- **Seven repo action files have no Drafts action.** Five are the CriticMarkup toggles added on 2026-11-19 (`addition`, `comment`, `delete`, `highlight`, `substitution`), never installed. `bvr/edit-season.js` is bypassed: the Edit Season action carries its two lines inline. `nr/insert-template-application.js` is the code the broken Online Application should run. No file under `src/Actions` was created after the backup.
- **Favorites repeats four Markdown Actions by name, with different scripts, and both "Markdown Emphasis (_)" actions are bound to `Cmd-I`.** Favorites' Bold and Emphasis require `nr/bold.js` and `nr/italic.js`; the Markdown Actions copies are the older inline versions.
- **Several groups look retired, and the logs mostly agree, with one exception.** Action Scripting, Archived and Beta Scripts have group visibility 0, where every other group is non-zero, and Action Scripting and Beta Scripts were last modified in September 2024. Examples: Mustache has not changed since it was installed on 2025-04-21. Social Media (Twitter steps, last modified 2024-09-11) and NextCloud Actions (2025-08-25, two of four broken) look unused too. Day One Actions is as old, but Morning Pages queues its "DayOne" action by name. The logs show no run at all in Action Scripting, Archived, Examples: Mustache, NextCloud Actions, Day One Actions, Cabin23 or Keyboard-Tools, and Social Media's last run was on 2022-05-20. The exception is Beta Scripts: it holds Eval Draft, the most-run action of all (620 runs, the last on 2026-12-06), which coding sessions use to test inside Drafts (`drafts-runtime.md`). Visibility 0 does not stop an action from running. The silence of Keyboard-Tools (all 17 actions) and most of Action Scripting (17 of 24) means little, because those actions log at level 1.
- **No hard-coded credentials were found.** One action holds personal data: Archived's "Dentist Postcard" has an email address in its script and URL step. "Add To Notion" (Other Services) has Notion page and database IDs in commented-out lines, and the Ulysses actions in Beta Scripts have Ulysses group IDs. Those are identifiers, not credentials.

## Candidates to remove

A review list. It names the actions the logs did not see running, so you can open each one in Drafts, read its script and decide whether to keep it. Nothing has been changed in Drafts.

**What "not seen" means.** A log entry lives on the draft the action ran on and is gone once that draft is emptied from the trash. Actions set to log level 0 or 1 appear to keep few or no entries at all (this is not confirmed in the app). So this list shows what was not seen, which is a reason to look, not proof that an action is unused. Each entry gives the log level: at level 2 a missing run means something, at level 0 or 1 it means very little.

**Two marks.** **Broken** means the action cannot work as it stands: it requires a file that no longer exists, includes an action that is not installed, or its Script step starts with `#`, which probably fails to parse (section 6). Broken and never run is the strongest case for removal. **Used by other code** means another action, a menu list, a template or a setting runs it by name or includes it (sections 4 and 7). Deleting one of those breaks its caller even if you never run it yourself.

Counts and dates are from the logs read on 2026-12-06 (section 9). Action names are exactly as they appear in Drafts. The lists run from the strongest evidence to the weakest.

### a. Whole groups with no logged run, or none in years

"Level 2" counts the actions whose silence means something; "level 0 or 1" those whose silence does not. Strongest first.

| Group | Actions | Most recent run | Level 2 | Level 0 or 1 | What it is |
|---|---|---|---|---|---|
| NextCloud Actions | 4 | none | 4 | 0 | Notes sent to NextCloud over WebDAV. NextCloud: New Note and NextCloud: Derek are broken. The group is the menu that Send To Actions' NextCloud opens, and that action is likely broken too |
| Cabin23 | 2 | none | 2 | 0 | ITJ Update Show URLs and ITJ Create Episode Dict, for ITJ show links. File As Actions' Cabin23 ran on 2026-11-24, so Cabin23 work itself goes on |
| Examples: Mustache | 6 | none | 4 | 2 | Mustache template demos, unchanged since they were installed on 2025-04-21 |
| Social Media | 4 | 2022-05-20 (Twitter Splitter; Hashtags 2018-08-27) | 4 | 0 | Twitter actions: Twitter Splitter, Hashtags, Tweet, Tweet with Twitter app |
| Personal | 3 | 2023-09-12 (Meat Reminders, broken) | 2 | 1 | ~Send to... and ~Thoughts for..., which include My Scripts' Send to... and the broken Template Actions' Thoughts for..., and Meat Reminders |
| Archived | 10 | none | 4 | 6 | The parking group: Cold Brew, Dentist Postcard, Note Card, Footnote 2, Paprika Recipe (broken), IP Lookup, Pay A Bill, Send to Gmail, Daily Attestation, Things Parser (old) |
| Day One Actions | 3 | none | 2 | 1 | Day One entries. DayOne is used by other code: Morning Pages queues it. DayOne: Inspirasion is broken (it includes "DayOne: New Entry", which is not installed) |
| Action Scripting | 24 | none | 7 | 17 | Helpers for writing scripts: Go to Line, Comment (`Cmd-/`), Encode/Decode, the if, else and prompt snippets, links to the Drafts documentation. ⸁ Smart Code, ⸁ Time/Date… and ⸁ Clipboard… are broken |
| Keyboard-Tools | 17 | none | 0 | 17 | Keyboard row actions: Find, Inbox, Archive, Flag, case changes, Smart Parentheses, Smart Brackets, Smart Braces. Every action logs at level 1, so the silence says nothing, and the group was changed on 2026-11-19. Smart Parentheses, Smart Brackets and Smart Braces are used by other code (Action Scripting includes them), and Sort List is in the List tools menu |

### b. Groups where only one or two actions run

The actions that run are named, so you can see what removing the group would lose. Strongest first.

| Group | Actions | What runs | The rest |
|---|---|---|---|
| Beta Scripts | 24 | Eval Draft: 620 runs, last 2026-12-06. It must stay installed under that name (section 8) | 23 with no run: 21 at level 2, 2 at level 0 or 1. Broken: META Data, openContent, Auible Scrapper |
| Other Services | 28 | Pushover Message: 2 runs, last 2026-11-30 | 27 with no run, all at level 2. 13 of them send to Dropbox, Evernote, OneDrive, Google Drive, Box or Notion |
| Bear Actions | 7 | Bear: New & File: 1 run, 2026-11-15 | 6 with no run, all at level 2. Bear: Spark Note is used by other code (Send To Actions' Add to Spark Notes includes it). The group is the menu that Send To Actions' Bear opens |
| Template Actions | 9 | Three have run, none since 2025-07-15: Online Application (4 runs, last 2025-07-15, broken since 2025-10-11), Book Review (1, 2022-11-03), Thoughts for... (1, 2022-04-28, broken) | 6 with no run: 4 at level 2, 2 at level 0 or 1. Broken: Things Project Template, New Script. Used by other code: Author Update, Beyond The Book and Book Review (included by Content Pipeline's ~Author Update, ~Beyond The Book and ~Book Review) and Thoughts for... (included by Personal's ~Thoughts for...). The group is the menu that My Scripts' Insert Template opens, and Insert Template is likely broken |
| Coto.Studio | 2 | Website Questionnaire: 3 runs, last 2026-10-31 | ~Send to..., an include of My Scripts' Send to..., with no run |
| Keyboard - Cursor | 12 | End of draft: 1 run, 2026-11-13 | 11 with no run: 7 at level 2, 4 at level 1 |
| Link Actions | 6 | ~Get URL of Published Post: 3 runs, last 2026-12-04 | 5 with no run, all at level 1. Markdown Link and Insert Website Title are used by other code (Get URL of Published Post and Link tools queue them). The group is the menu that Favorites' Link tools opens |
| Markdown Actions | 21 | Select Around: 1 run, 2026-11-24 | 20 with no run: 2 at level 2 (Copy as HTML, Copy as Rich Text), 18 at level 0 or 1. 13 are used by other code, through the menus of List tools (Markdown List, Markdown Numbered, Markdown Task), Insert MD Characters (Markdown Table, Markdown Horizontal, Inline Code (\`), Code Block (\`\`\`), CriticMarkup) and Preview Text (Standard Preview, Preview (with MathJax Support), Swiss Preview, Foghorn Preview, Dark-Light Preview) |

### c. Actions with no logged run in groups you use

The groups here all have actions that run often. Kutt Actions and Query Actions are left out because every one of their actions has a run. Within each group, broken actions come first, then level 2, then level 0 or 1.

**Content Pipeline** (22 of 36 with no run)

Of the 22, 14 are broken. Text Utilities is the only test action here whose file still exists, and that file also runs under `bun run test` (section 6).

- Reapply Default Notes: level 2, **broken: require missing**
- Statuses Test: level 2, **broken: require missing**
- Document Factory: level 2, **broken: require missing**
- Drafts Document Lifecycle: level 2, **broken: require missing**
- Convert Draft To Sheet: level 2, **broken: require missing**
- Pipeline Workflow: level 2, **broken: require missing**
- Recent Records: level 2, **broken: require missing**
- Ulysses Document Lifcycle: level 2, **broken: require missing**
- Migrate Current Season: level 2, **broken: require missing**
- Ulysses Doc: level 2, **broken: require missing**
- In Pipeline: level 2, **broken: require missing**
- AirTable Extend ATRecord: level 2, **broken: require missing**
- AirTable Connect: level 2, **broken: require missing**
- New Document (Ulysses): level 2, **broken: require missing**
- updateStatusWithUlyssesID: level 2, used by other code (called back from Ulysses by a runAction URL in CP settings)
- syncStatusWithUlyssesID: level 2, used by other code (called back from Ulysses by a runAction URL in CP settings)
- ~Beyond The Book: level 2
- ~Book Review: level 2
- Text Utilities: level 2
- Show Alert: level 2
- Update Status of Current Draft: level 1
- ~Author Update: level 1


**BVR Actions** (5 of 35 with no run)

- Load workspace: level 2, **broken: require missing**
- Mustache Template Test: level 2, **broken: require missing**
- Get Season Data: level 2, **broken: require missing**
- Edit Game Score: level 2, used by other code (in the menu of BVR Actions / BVR)
- YouTube Links: level 2


**My Scripts** (12 of 23 with no run)

- Insert Template: level 0, **likely syntax error**
- Share: level 2
- Project Manager: level 2
- WFID: level 2
- LLM Essay: level 2
- Feature Plan: level 2
- El Archivo: level 2
- Publish on NR.com: level 2
- Morning Pages: level 1, used by other code (included by Send To Actions / ~Morning Pages)
- I need to pack!: level 0
- Edit Markdown Table: level 1
- Write Good: level 1


**Send To Actions** (4 of 7 with no run)

The whole group is the menu that My Scripts’ Send to... opens.

- NextCloud: level 1, **likely syntax error**
- Add to Spark Notes: level 2
- iMessage: level 2
- ~Morning Pages: level 1


**Email** (3 of 6 with no run)

- Mail: level 2
- Markdown Mail: level 2
- Markdown Mail (w/ Mail Assistant): level 2


**File As Actions** (4 of 9 with no run)

The whole group is the menu that My Scripts’ File As... opens. These are tag-and-archive actions with no steps.

- US Ultimate: level 2
- MSGS: level 2
- MS Ultimate: level 2
- Personal: level 2


**Things** (1 of 7 with no run)

- @note: level 2

**Favorites** (24 of 29 with no run)

Most of this group logs at level 0 or 1, so the silence says little here.

- Date: level 2
- Markdown Header (#): level 1
- Markdown Bold (\*\*): level 1
- Markdown Emphasis (\_): level 1
- Markdown Quotation (>): level 1
- List tools: level 1
- Insert MD Characters: level 0
- Colon: level 0
- Insert dictation: level 1
- Undo: level 1
- Redo: level 1
- Indent: level 1, used by other code (included by Action Scripting / ⸁ Indent)
- Outdent: level 1, used by other code (included by Action Scripting / ⸁ Outdent)
- Move Lines Up: level 1
- Move Lines Down: level 1
- Copy: level 1
- Stats: level 1
- Preview Text: level 0
- Paste: level 1
- Toggle Focus Mode: level 1
- Toggle Theme: level 0
- Word-count of selection: level 0
- Duplicate Line: level 1
- Open Marked Streaming Preview: level 0


### d. Actions seen rarely or long ago

In the same groups as c. Actions in the groups of a and b are covered there.

**Not seen since before 2025.**

| Action | Group | Runs | Last seen | Log level | Notes |
|---|---|---|---|---|---|
| Link tools | Favorites | 24 | 2024-09-22 | 1 |  |
| Delete Line | Favorites | 3 | 2024-06-02 | 2 |  |
| Add Draft to Pipeline (in "Actions") | Content Pipeline | 15 | 2023-10-24 | 1 | used by other code (queued by name by the Author Update and Beyond The Book templates) |
| Add Sheet to Pipeline | Content Pipeline | 2 | 2024-01-25 | 1 |  |
| Destinations Tests | Content Pipeline | 2 | 2023-10-20 | 2 |  |
| titleCase | Content Pipeline | 6 | 2024-01-10 | 2 | broken: require missing |
| Convert drafts to sheet | Content Pipeline | 2 | 2024-01-09 | 2 | broken: require missing |
| Add Draft to Pipeline (in "Other") | Content Pipeline | 85 | 2023-10-25 | 2 | broken: require missing |
| Save Recent Docs | Content Pipeline | 28 | 2023-12-24 | 2 | broken: require missing |
| New Document (Drafts) | Content Pipeline | 15 | 2024-08-20 | 2 | broken: require missing |
| Open Document | Content Pipeline | 3 | 2023-10-29 | 2 | broken: require missing |
| Bold List Items | My Scripts | 4 | 2021-08-06 | 1 |  |

**Seen once or twice, all since 2025.** Most of these are recent, so they are weak candidates; they are listed because a single run is little evidence of steady use.

| Action | Group | Runs | Last seen | Log level | Notes |
|---|---|---|---|---|---|
| Submit Game Report | BVR Actions | 1 | 2026-09-23 | 2 | used by other code (in the menu of BVR Actions / BVR) |
| Email Team | BVR Actions | 2 | 2026-12-01 | 2 |  |
| ~Draft in Gmail | BVR Actions | 2 | 2026-12-01 | 2 |  |
| End of Season Items | BVR Actions | 1 | 2026-10-20 | 2 |  |
| What's for lunch? | BVR Actions | 1 | 2026-12-01 | 2 | used by other code (included by My Scripts / ~What's for lunch?) |
| Lunch Reminders | BVR Actions | 2 | 2026-11-16 | 2 |  |
| Clean Up Coaching Document | BVR Actions | 1 | 2026-11-20 | 2 |  |
| Split Text | Favorites | 2 | 2025-09-30 | 2 |  |
| Copy as Rich Text - V2 | Favorites | 1 | 2026-10-17 | 2 |  |
| New Email | Email | 2 | 2026-12-01 | 2 |  |
| My Notebook | Send To Actions | 2 | 2026-03-06 | 2 | broken: require missing |
| Ulysses | Send To Actions | 1 | 2026-11-25 | 2 | used by other code (included by Beta Scripts / Ulysses: Newsletter) |
| Bear | Send To Actions | 2 | 2026-11-15 | 2 | likely syntax error |
| Authoring | File As Actions | 1 | 2026-09-23 | 2 |  |
| E-Mail | File As Actions | 1 | 2026-10-28 | 2 |  |
| ~Send to... | Content Pipeline | 1 | 2026-11-25 | 2 |  |
| Review Spark Notes | My Scripts | 1 | 2026-04-11 | 2 |  |
| Record Frisbee Score | My Scripts | 1 | 2025-04-28 | 2 |  |
| NR.com (Los Testigos) | My Scripts | 2 | 2026-12-04 | 2 |  |
| Things Format Helper | Things | 2 | 2026-11-22 | 2 |  |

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
| `logLevel` | action | 0, 1 or 2 (20, 93 and 228 actions). Not labeled. In the logs, 1 of the 20 level-0 actions and 6 of the 93 level-1 actions have entries, against 90 of the 228 at level 2, and most level-1 entries are failures. That fits level 0 logging nothing and level 1 logging only failures (section 9), but it is not confirmed |
| `backingPlatforms`, step `platforms` | action, step | 3 wherever set (presumably iOS and Mac) |
| `actionDescription`, `icon`, `tintColor`, `shortName`, `assignTags`, `shouldConfirm`, `notificationType`, `keyUseIcon` | action | Description and options. 184 actions have a description |
| `backingIsSeparator`, `backingActionType` | action | Separator flags. Older separators use the first, newer ones the second (`"separator"`) |
| `steps[]` | action | Type, `isEnabled`, and `data`: the script text, templates, URLs, include targets, service settings |

**Not in the export:** when an action was created or last edited, when it last ran, how often, on which device, whether it succeeded, any action log, or a readable "shown in action list / action bar" setting. Nothing in it measures use. Section 9 takes run data from the action logs instead.

## 3. Actions by group

The Steps column uses Drafts' internal step names: `script`, `includeAction` (Include Action), `insertText`, `defineTemplateTag`, `callbackUrl`, `url`, `htmlpreview`, `runShortcut`, `createDraft`, `file`, `export`, `clipboard`, `mail`, `prompt`, `configure` (Configure Drafts), and service steps such as `evernote`, `dropbox`, `webDAV` and `ghost`. "(off)" marks a disabled step. Require paths are as written in the action, relative to `Library/Scripts/`; `(.ts)` means the source is TypeScript. "Lines" for class c counts non-blank lines in the enabled Script steps. Visibility is shown only where it is not 2016. Credits name what the description or header comment says about where an inline script came from; an inline script with no credit may still be a Drafts default or directory action, which the export cannot tell apart from the owner's own.

"Runs seen" and "Last seen" come from the action logs read on 2026-12-06 (section 9), joined to each row by action UUID. "Runs seen" counts the log entries for the action, with failed and cancelled runs in brackets, and "0" means no entry survives. ", log 0" or ", log 1" marks an action whose `logLevel` is not 2; those levels appear to keep few or no entries, so a 0 there says almost nothing. Every count is a floor, and "Last seen" is the day of the latest entry.

### Action Scripting

Created 2020-02-28, modified 2024-09-11, visibility 0. Separators: a dashed line.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | New Code Draft | script | c |  |  | 8 lines | 0 |  |
| 2 | Go to Line | script | c |  |  | 19 lines | 0, log 1 |  |
| 3 | ⸁ Smart Braces | includeAction | d | includes Keyboard-Tools / Smart Braces |  |  | 0, log 1 |  |
| 4 | ⸁ Smart Code | includeAction | d | includes "Smart Code": not in the backup |  |  | 0, log 1 |  |
| 5 | ⸁ Smart Brackets | includeAction | d | includes Keyboard-Tools / Smart Brackets |  |  | 0, log 1 |  |
| 6 | ⸁ Smart Parentheses | includeAction | d | includes Keyboard-Tools / Smart Parentheses |  |  | 0, log 1 |  |
| 7 | if | insertText | d |  |  |  | 0, log 1 |  |
| 8 | else | insertText | d |  |  |  | 0, log 1 |  |
| 9 | prompt | insertText | d |  |  |  | 0, log 1 |  |
| 10 | ⸁ Indent | includeAction | d | includes Favorites / Indent |  |  | 0, log 1 |  |
| 11 | ⸁ Outdent | includeAction | d | includes Favorites / Outdent |  |  | 0, log 1 |  |
| 12 | Comment | script | c |  | `Cmd-/` | 27 lines | 0, log 1 |  |
| 13 | ⸁ Time/Date… | includeAction | d | includes "Time/Date…": not in the backup |  |  | 0, log 1 |  |
| 14 | Encode/Decode | script | c |  |  | 20 lines | 0, log 1 |  |
| 15 | ⸁ Clipboard… | includeAction | d | includes "Clipboard…": not in the backup |  |  | 0, log 1 |  |
| 16 | Save to Files as... | script, export | c |  |  | 13 lines | 0 |  |
| 17 | Save All Scripts | script | c |  |  | 12 lines | 0 |  |
| 18 | Action Directory | url | d |  |  |  | 0, log 1 |  |
| 19 | Drafts Documentation | url | d |  |  |  | 0, log 1 |  |
| 20 | Drafts Scripting Wiki | url | d |  |  |  | 0, log 1 |  |
| 21 | Text View and Switch Prompt | script | c |  |  | 17 lines | 0 |  |
| 22 | Select Prompt | script | c |  |  | 17 lines | 0 |  |
| 23 | Date Prompt | script | c |  |  | 24 lines | 0 |  |
| 24 | Drafts 5 JavaScript API list | script | c |  |  | 52 lines | 0 |  |

### Archived

Created 2023-11-08, modified 2026-11-16, visibility 0.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Cold Brew | callbackUrl | d |  |  |  | 0, log 0 |  |
| 2 | Dentist Postcard | script, mail (off), defineTemplateTag, url | c |  |  | 28 lines; has disabled steps | 0 |  |
| 3 | Note Card | insertText | d |  |  |  | 0 |  |
| 4 | Footnote 2 | script | c |  |  | 23 lines | 0, log 0 |  |
| 5 | Paprika Recipe | script, insertText | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  | 45 lines in all, most of them inline; links Paprika's help page | 0, log 0 |  |
| 6 | IP Lookup | runShortcut, insertText | d |  |  |  | 0 |  |
| 7 | Pay A Bill | script | c |  |  | 44 lines; versioned (v1.0) | 0, log 1 |  |
| 8 | Send to Gmail | defineTemplateTag, defineTemplateTag, url, url | d |  |  | visibility 480 | 0, log 1 |  |
| 9 | Daily Attestation | script | c |  |  | 35 lines | 0, log 1 |  |
| 10 | Things Parser (old) | script, script, script | e | `vendor/birchoutline.js` (variable path) |  | Inline Things Parser 3 (credits a blog post). The library path is built from a variable; the file exists. The repo's `nr/things-parser.js` replaced it; 297 lines in all, most of them inline | 0 |  |

### BVR Actions

Created 2021-09-15, modified 2026-12-01, visibility 1696. Separators: "Attendance Actions", "Game Day Actions", "Practice Plan Actions", "Email Actions", "Season Actions", "Other", "Tests".

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | ~Send to... | includeAction | d | includes My Scripts / Send to... |  |  | 4 | 2026-11-25 |
| 2 | BVR | script | a | `../Actions/bvr/bvr-action-menu.js` |  | visibility 1696 | 8 (3 failed) | 2026-11-22 |
| 3 | Record Attendance | script | a | `../Actions/bvr/record-attendance.js` |  |  | 69 (all failed), log 1 | 2026-11-12 |
| 4 | Copy Player Name | script | a | `../Actions/bvr/copy-player-names.js` |  |  | 5 | 2026-12-01 |
| 5 | Bus Home | script | a | `../Actions/bvr/bus-ride-home.js` |  |  | 3 | 2026-11-22 |
| 6 | Shortcut: Attendance Taken | runShortcut | d |  |  |  | 6 | 2026-11-16 |
| 7 | Clear Attendance | script | a | `../Actions/bvr/clear-attendance.js` |  |  | 5 | 2026-12-04 |
| 8 | Game Day Tasks | script | a | `../Actions/bvr/create-game-day-tasks.js` |  |  | 81 (1 failed) | 2026-11-04 |
| 9 | Record Game Score | script | a | `../Actions/bvr/record-score.js` |  |  | 268 (108 failed) | 2026-12-02 |
| 10 | Edit Game Score | script | a | `../Actions/bvr/edit-game.js` |  |  | 0 |  |
| 11 | Insert Player Name | script | a | `../Actions/bvr/insert-player-name.js` |  |  | 5 | 2026-12-04 |
| 12 | Submit Game Report | script | a | `../Actions/bvr/submit-game-report.js` |  |  | 1 | 2026-09-23 |
| 13 | Load Practice Plan | script | a | `../Actions/bvr/practice-plan-load.js` |  |  | 34 (4 failed) | 2026-12-01 |
| 14 | Create Practice Plan | script | a | `../Actions/bvr/practice-plan-create.js` |  |  | 43 (12 failed) | 2026-12-04 |
| 15 | Delete Practice Plan | script | a | `../Actions/bvr/practice-plan-delete.js` |  |  | 3 | 2026-11-15 |
| 16 | Email Team | script | a | `../Actions/bvr/email-team.js` |  |  | 2 | 2026-12-01 |
| 17 | Game Canceled | script | a | `../Actions/bvr/cancel-game.js` |  |  | 4 | 2026-12-01 |
| 18 | Weekly Email | script | a | `../Actions/bvr/create-weekly-schedule.js` |  |  | 13 | 2026-12-01 |
| 19 | Welcome Letter | script | a | `../Actions/bvr/create-welcome-letter.js` |  |  | 14 (2 failed) | 2026-11-24 |
| 20 | Clean Emails | script | a | `../Actions/bvr/clean-team-emails.js` |  |  | 5 | 2026-12-03 |
| 21 | ~Draft in Gmail | includeAction | d | includes Email / Draft in Gmail |  |  | 2 (1 failed) | 2026-12-01 |
| 22 | Start New Season | script | a | `../Actions/bvr/start-new-season.js` |  |  | 6 | 2026-10-18 |
| 23 | Edit Season | script | e | `modules/bvr/core/BVR.js` (`.ts`) |  | Then carries the two lines of `bvr/edit-season.js` inline, so that file is not used | 18 | 2026-12-01 |
| 24 | Archive Notes | script | a | `../Actions/bvr/archive-notes.js` |  |  | 5 | 2026-11-15 |
| 25 | Update Roster | script | a | `../Actions/bvr/update-roster.js` |  |  | 28 (6 failed) | 2026-11-05 |
| 26 | End of Season Items | script | a | `../Actions/bvr/create-end-of-season-tasks.js` |  |  | 1 | 2026-10-20 |
| 27 | What's for lunch? | script | a | `../Actions/nr/whats-for-lunch.js` |  |  | 1 | 2026-12-01 |
| 28 | Lunch Reminders | script | a | `../Actions/nr/lunch-reminders.js` |  |  | 2 | 2026-11-16 |
| 29 | YouTube Links | script | c |  |  | 33 lines | 0 |  |
| 30 | Load workspace | script | b | `bvr/tests/load-workspace-test.js`: missing, never in git |  |  | 0 |  |
| 31 | Mustache Template Test | script | b | `bvr/tests/mustache-template-test.js`: missing, never in git |  |  | 0 |  |
| 32 | Get Season Data | script | b | `bvr/tests/current-season-test.js`: missing, never in git |  |  | 0 |  |
| 33 | Attendance Dry Run | script | a | `../Actions/bvr/record-attendance-dry-run.js` |  |  | 23 | 2026-12-04 |
| 34 | Clean Up Coaching Document | script | a | `../Actions/bvr/clean-up-coaching-document.js` |  |  | 1 | 2026-11-20 |
| 35 | Test: Create Practice Plan | script | a | `../Actions/bvr/practice-plan-create-test.js` |  |  | 10 | 2026-12-01 |

### Bear Actions

Created 2024-09-11, modified 2026-10-27, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Bear: Compost | prompt, defineTemplateTag, callbackUrl | d |  |  |  | 0 |  |
| 2 | Bear: Spark Note | script | a | `../Actions/nr/bear-spark-note.js` |  |  | 0 |  |
| 3 | Bear: Docker Log | defineTemplateTag, defineTemplateTag, defineTemplateTag, callbackUrl | d |  |  |  | 0 |  |
| 4 | Bear: Linux Log | defineTemplateTag, defineTemplateTag, defineTemplateTag, callbackUrl | d |  |  |  | 0 |  |
| 5 | Bear: New & File | script | a | `../Actions/nr/bear-new-and-file.js` |  |  | 1 | 2026-11-15 |
| 6 | Bear: New & Return | script | a | `../Actions/nr/bear-new-and-return.js` |  |  | 0 |  |
| 7 | Bear: Quote | defineTemplateTag, callbackUrl | d |  |  |  | 0 |  |

### Beta Scripts

Created 2020-02-27, modified 2024-09-18, visibility 0. Separators: "Archived Scrpits".

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Respond to Email | script (off), prompt, insertText, export, file | d |  |  | has disabled steps | 0 |  |
| 2 | iPhone only | script, medium | c |  |  | 11 lines | 0 |  |
| 3 | Post Meta | export | d |  |  |  | 0 |  |
| 4 | View as HTML | htmlpreview | d |  |  |  | 0 |  |
| 5 | Journal Choser | script | c |  |  | 18 lines | 0, log 1 |  |
| 6 | Dentist Bill | script | c |  |  | 26 lines | 0 |  |
| 7 | Convert Makdown | script | c |  |  | 5 lines | 0 |  |
| 8 | Add Documentation Comment | insertText | d |  |  |  | 0, log 0 |  |
| 9 | Eval Draft | script | c |  |  | 11 lines; Agile Tortoise example | 620 (159 failed, 2 cancelled) | 2026-12-06 |
| 10 | Evernote: Spark Note | evernote | d |  |  |  | 0 |  |
| 11 | Evernote: New Note | evernote | d |  |  |  | 0 |  |
| 12 | Ulysses: With Tags | script, callbackUrl, callbackUrl | c |  |  | 18 lines | 0 |  |
| 13 | Ulysses: Without Tags | script, callbackUrl, callbackUrl (off) | c |  |  | 18 lines; has disabled steps | 0 |  |
| 14 | Ulysses: Newsletter | script, includeAction | c | includes Send To Actions / Ulysses |  | 7 lines | 0 |  |
| 15 | Global script check | script | c |  |  | 88 lines | 0 |  |
| 16 | Prompt 1 | defineTemplateTag, script, script, prompt | c |  |  | 25 lines | 0 |  |
| 17 | Prompt 2 | script, script | c |  |  | 14 lines | 0 |  |
| 18 | META Data | script, insertText | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  |  | 0 |  |
| 19 | Derek's Script | insertText | d |  |  |  | 0 |  |
| 20 | Airtable API | script | c |  |  | 409 lines; install instructions from the Drafts directory | 0 |  |
| 21 | openContent | script | b | `contentpipline.js`: missing, never in git |  |  | 0 |  |
| 22 | HTML > Markdown | htmlpreview, script | c |  |  | 20 lines; uses Turndown (GitHub link) | 0 |  |
| 23 | Auible Scrapper | script | b | `audibleScrapper.js`: missing, moved to `vendor/` on 2025-10-02, deleted 2026-12-04 (`2606013`) |  |  | 0 |  |
| 24 | Fastmail Test | runShortcut | d |  |  |  | 0 |  |

### Cabin23

Created 2024-09-11, modified 2025-10-05, visibility 2016.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | ITJ Update Show URLs | script | c |  |  | 67 lines | 0 |  |
| 2 | ITJ Create Episode Dict | script | a | `../Actions/cabin23/itj-generate-show-links.js` |  |  | 0 |  |

### Content Pipeline

Created 2023-10-10, modified 2026-11-25, visibility 1696. Separators: "Actions", "Templates", "Tests", "Unit", "Integration", "Other".

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | ~Send to... | includeAction | d | includes My Scripts / Send to... |  |  | 1 | 2026-11-25 |
| 2 | Welcome | script | a | `../Actions/cp/welcome.js` |  |  | 48 (15 failed, 12 cancelled) | 2026-12-05 |
| 3 | Add Draft to Pipeline | script | a | `../Actions/cp/add-draft-to-pipeline.js` |  |  | 15 (all failed), log 1 | 2023-10-24 |
| 4 | Add Sheet to Pipeline | script | a | `../Actions/cp/add-sheet-to-pipeline.js` |  |  | 2 (all failed), log 1 | 2024-01-25 |
| 5 | Update Status of Current Draft | script | a | `../Actions/cp/update-status-of-draft.js` |  |  | 0, log 1 |  |
| 6 | Get URL of Published Post | script | a | `../Actions/cp/get-url.js` |  |  | 35 (29 cancelled, 2 failed) | 2026-12-02 |
| 7 | Reapply Default Notes | script | b | `cp/contentpipline.js`: missing, never in git |  |  | 0 |  |
| 8 | updateStatusWithUlyssesID | script | a | `../Actions/cp/update-status-with-ulysses-id-v2.js` |  |  | 0 |  |
| 9 | syncStatusWithUlyssesID | script | a | `../Actions/cp/sync-status-with-ulysses-id.js` |  |  | 0 |  |
| 10 | ~Author Update | includeAction | d | includes Template Actions / Author Update |  |  | 0, log 1 |  |
| 11 | ~Beyond The Book | includeAction | d | includes Template Actions / Beyond The Book |  |  | 0 |  |
| 12 | ~Book Review | includeAction | d | includes Template Actions / Book Review |  |  | 0 |  |
| 13 | Welcome | script | a | `../Actions/cp/test-pipeline.js` |  |  | 60 (9 failed, 26 cancelled) | 2026-12-05 |
| 14 | Destinations Tests | script | a | `../Tests/unit/cp/destinations-test.js` |  |  | 2 | 2023-10-20 |
| 15 | Statuses Test | script | b | `../Tests/unit/cp/statuses-test.js`: missing, deleted 2026-12-05 by test-audit round 1 (`55e54dc`) |  |  | 0 |  |
| 16 | Text Utilities | script | a | `../Tests/unit/cp/text-utilities-test.js` |  |  | 0 |  |
| 17 | Document Factory | script | a | `../Tests/unit/cp/document-factory-test.js` |  |  | 0 |  |
| 18 | Drafts Document Lifecycle | script | b | `../Tests/integration/cp/drafts-document-lifecycle-test.js`: missing, deleted 2026-12-05 by test-audit round 1 (`55e54dc`) |  |  | 0 |  |
| 19 | Convert Draft To Sheet | script | b | `../Tests/integration/cp/convert-draft-to-sheet-test.js`: missing, deleted 2026-12-05 by test-audit round 1 (`55e54dc`) |  |  | 0 |  |
| 20 | Pipeline Workflow | script | b | `../Tests/integration/cp/pipeline-workflow-test.js`: missing, deleted 2026-12-05 by test-audit round 1 (`55e54dc`) |  |  | 0 |  |
| 21 | Recent Records | script | a | `../Tests/integration/cp/recent-records-test.js` |  |  | 0 |  |
| 22 | Ulysses Document Lifcycle | script | a | `../Tests/integration/cp/ulysses-document-lifecycle-test.js` |  |  | 0 |  |
| 23 | NocoDB Connection Test | script | b | `cp/tests/nocodb-connect.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  | 24 (1 failed, 17 cancelled) | 2025-09-26 |
| 24 | Migrate Current Season | script | b | `bvr/actions/migrate-current-season.js`: missing, wrapper removed 2025-10-11 (`3635a69`); the action file was deleted 2026-10-19 (`e9f142b`) |  |  | 0 |  |
| 25 | titleCase | script | b | `cp/tests/titleCase.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  | 6 (1 failed) | 2024-01-10 |
| 26 | Convert drafts to sheet | script | b | `cp/tests/convert-draft-to-sheet.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  | 2 (1 failed) | 2024-01-09 |
| 27 | Ulysses Doc | script | b | `cp/tests/ulysses-doc.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  | 0 |  |
| 28 | In Pipeline | script | b | `cp/tests/in-pipeline.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  | 0 |  |
| 29 | Add Draft to Pipeline | script | b | `cp/tests/add-draft-to-pipeline.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  | 85 (28 failed, 9 cancelled) | 2023-10-25 |
| 30 | AirTable Extend ATRecord | script | b | `cp/tests/airtable-extend-ATRecord.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  | 0 |  |
| 31 | AirTable Connect | script | b | `cp/tests/airtable-connect.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  | 0 |  |
| 32 | Show Alert | script | c |  |  | 3 lines | 0 |  |
| 33 | Save Recent Docs | script | b | `cp/tests/save-recent-documents.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  | 28 (19 failed, 8 cancelled) | 2023-12-24 |
| 34 | New Document (Ulysses) | script | b | `cp/tests/new-document-ulysses.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  | 0 |  |
| 35 | New Document (Drafts) | script | b | `cp/tests/new-document-drafts.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  | 15 (2 failed) | 2024-08-20 |
| 36 | Open Document | script | b | `cp/tests/open-documents.js`: missing, wrapper removed 2025-10-11 (`3635a69`) |  |  | 3 (2 failed) | 2023-10-29 |

### Coto.Studio

Created 2024-09-11, modified 2026-10-31, visibility 2016.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | ~Send to... | includeAction | d | includes My Scripts / Send to... |  |  | 0 |  |
| 2 | Website Questionnaire | prompt, insertText | d |  |  |  | 3 | 2026-10-31 |

### Day One Actions

Created 2024-09-11, modified 2024-09-22, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | DayOne | script, url | c |  |  | 20 lines | 0, log 1 |  |
| 2 | DayOne: Inspirasion | defineTemplateTag, includeAction | d | includes "DayOne: New Entry": not in the backup |  |  | 0 |  |
| 3 | Append to DayOne | runShortcut | d |  |  |  | 0 |  |

### Email

Created 2024-09-11, modified 2026-10-31, visibility 1696.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | New Email | script | a | `../Actions/nr/new-email.js` |  |  | 2 | 2026-12-01 |
| 2 | Draft in Gmail | script | a | `../Actions/nr/send-to-gmail.js` |  |  | 4 (2 cancelled) | 2026-11-29 |
| 3 | Send to Fastmail | script | a | `../Actions/nr/send-to-fastmail.js` |  |  | 13 (1 failed) | 2026-11-27 |
| 4 | Mail | mail | d |  |  |  | 0 |  |
| 5 | Markdown Mail | mail | d |  |  |  | 0 |  |
| 6 | Markdown Mail (w/ Mail Assistant) | defineTemplateTag, mail, callbackUrl | d |  |  |  | 0 |  |

### Examples: Mustache

Created 2025-04-21, modified 2025-04-21, visibility 480. Separators: "Formatting", "Debugging".

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Workspace Table of Contents | defineTemplateTag, htmlpreview | d |  |  | visibility 480 | 0 |  |
| 2 | DEMO: Pass Data to Mustache | script | c |  |  | 22 lines; visibility 480 | 0, log 0 |  |
| 3 | DEMO: Layout Example | defineTemplateTag, defineTemplateTag, script | c |  |  | 7 lines; visibility 480 | 0 |  |
| 4 | Mustache: Formatting | insertText | d |  |  | visibility 480 | 0 |  |
| 5 | Mustache: Misc Tags | insertText | d |  |  | visibility 480 | 0 |  |
| 6 | Debug: Current Draft as Template | script | c |  |  | 15 lines; visibility 480 | 0, log 0 |  |

### Favorites

Created 2018-06-02, modified 2026-11-23, visibility 1856. Separators: "Markdown", "Insert", "Modify Text", "Export".

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Markdown Header (#) | script | c |  | `Ctrl-Opt-Shift-Cmd-3` | 10 lines | 0, log 1 |  |
| 2 | Markdown Bold (**) | script | a | `../Actions/nr/bold.js` | `Cmd-B` |  | 0, log 1 |  |
| 3 | Markdown Emphasis (_) | script | a | `../Actions/nr/italic.js` | `Cmd-I` |  | 0, log 1 |  |
| 4 | Markdown Quotation (>) | script | c |  |  | 43 lines | 0, log 1 |  |
| 5 | List tools | script | e | `vendor/nr.js` | `Opt-Shift-Cmd-L` | Requires `vendor/nr.js` and calls its `actionMenu()` with four action names (all exist); 8 lines in all, most of them inline | 0, log 1 |  |
| 6 | Link tools | script | a | `../Actions/nr/link-tools.js` | `Cmd-K` |  | 24 (all failed), log 1 | 2024-09-22 |
| 7 | Insert MD Characters | script | a | `../Actions/nr/insert-md-characters.js` |  |  | 0, log 0 |  |
| 8 | Colon | insertText | d |  |  |  | 0, log 0 |  |
| 9 | Date | insertText | d |  |  |  | 0 |  |
| 10 | Insert dictation | script | c |  |  | 10 lines | 0, log 1 |  |
| 11 | Undo | script | c |  |  | 2 lines | 0, log 1 |  |
| 12 | Redo | script | c |  |  | 2 lines | 0, log 1 |  |
| 13 | Indent | script | c |  | `Cmd-]` | 26 lines | 0, log 1 |  |
| 14 | Outdent | script | c |  | `Cmd-[` | 32 lines | 0, log 1 |  |
| 15 | Move Lines Up | script (off), script | a | `../Actions/nr/move-lines-up.js` | `Opt-Cmd-UP` | has disabled steps | 0, log 1 |  |
| 16 | Move Lines Down | script (off), script | a | `../Actions/nr/move-lines-down.js` | `Opt-Cmd-DOWN` | has disabled steps | 0, log 1 |  |
| 17 | Delete Line | script | c |  |  | 2 lines | 3 | 2024-06-02 |
| 18 | New from selection | script | c |  |  | 8 lines | 3 | 2026-11-22 |
| 19 | Split Text | script | c |  | `Shift-Cmd-B` | 12 lines | 2 | 2025-09-30 |
| 20 | Copy | script | c |  |  | 3 lines | 0, log 1 |  |
| 21 | Copy as Rich Text - V2 | script | c |  |  | 17 lines; "Changes from original" | 1 | 2026-10-17 |
| 22 | Stats | script, script, script, htmlpreview | c |  |  | 239 lines; author credit and GitHub link | 0, log 1 |  |
| 23 | Preview Text | script | e | `shared/libraries/ActionMenu.js` (`.ts`) |  | Requires `shared/libraries/ActionMenu.js` (`.ts`) and builds a menu of five preview actions inline (all exist); 10 lines in all, most of them inline | 0, log 0 |  |
| 24 | Paste | script | c |  |  | 3 lines | 0, log 1 |  |
| 25 | Toggle Focus Mode | script, script (off) | c |  |  | 5 lines; has disabled steps | 0, log 1 |  |
| 26 | Toggle Theme | script | c |  |  | 7 lines | 0, log 0 |  |
| 27 | Word-count of selection | script | c |  | `Ctrl-Opt-Shift-Cmd-W` | 12 lines | 0, log 0 |  |
| 28 | Duplicate Line | script | c |  | `Opt-Shift-DOWN` | 7 lines; visibility 480 | 0, log 1 |  |
| 29 | Open Marked Streaming Preview | url, prompt | d |  |  |  | 0, log 0 |  |

### File As Actions

Created 2024-09-22, modified 2026-05-21, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | US Ultimate | none | d |  |  |  | 0 |  |
| 2 | MSGS | none | d |  |  |  | 0 |  |
| 3 | MS Ultimate | none | d |  |  |  | 0 |  |
| 4 | WFID | none | d |  |  |  | 7 | 2025-11-14 |
| 5 | Authoring | none | d |  |  |  | 1 | 2026-09-23 |
| 6 | Cabin23 | none | d |  |  |  | 4 | 2026-11-24 |
| 7 | Coto.Studio | none | d |  |  |  | 5 | 2026-11-21 |
| 8 | Personal | none | d |  |  |  | 0 |  |
| 9 | E-Mail | none | d |  |  |  | 1 | 2026-10-28 |

### Keyboard - Cursor

Created 2020-10-26, modified 2024-09-11, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Up | script | c |  |  | 13 lines | 0 |  |
| 2 | Down | script | c |  |  | 15 lines | 0 |  |
| 3 | Left | script | c |  |  | 5 lines | 0, log 1 |  |
| 4 | Right | script | c |  |  | 3 lines | 0, log 1 |  |
| 5 | Previous word | script | c |  |  | 26 lines | 0 |  |
| 6 | Next word | script | c |  |  | 26 lines | 0 |  |
| 7 | Beginning of line | script | c |  |  | 3 lines | 0, log 1 |  |
| 8 | End of line | script | c |  |  | 3 lines | 0, log 1 |  |
| 9 | toggle begin / end of line | script | c |  |  | 5 lines | 0 |  |
| 10 | Beginning of draft | script | c |  |  | 2 lines | 0 |  |
| 11 | End of draft | script | c |  |  | 2 lines | 1 | 2026-11-13 |
| 12 | Toggle beginning and end of draft | script | c |  |  | 4 lines | 0 |  |

### Keyboard-Tools

Created 2018-06-01, modified 2026-11-19, visibility 1856. Separators: "Processing", "Formatting", "Insert".

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Find | script | c |  |  | 2 lines | 0, log 1 |  |
| 2 | Inbox | script | c |  |  | 3 lines | 0, log 1 |  |
| 3 | Archive | none | d |  |  |  | 0, log 1 |  |
| 4 | Update tags... | script | c |  |  | 30 lines | 0, log 1 |  |
| 5 | Flag | script | c |  |  | 3 lines | 0, log 1 |  |
| 6 | Unflag | script | c |  |  | 3 lines | 0, log 1 |  |
| 7 | Trash | none | d |  |  |  | 0, log 1 |  |
| 8 | UPPER | script | c |  |  | 3 lines | 0, log 1 |  |
| 9 | lower | script | c |  |  | 3 lines | 0, log 1 |  |
| 10 | Title | script | c |  |  | 23 lines; "Adapted from sample" | 0, log 1 |  |
| 11 | Sort List | script | c |  |  | 5 lines | 0, log 1 |  |
| 12 | Strip Line Feed | script | c |  |  | 6 lines | 0, log 1 |  |
| 13 | Smart Parentheses | script | c |  |  | 29 lines | 0, log 1 |  |
| 14 | Smart Brackets | script | c |  |  | 27 lines | 0, log 1 |  |
| 15 | Smart Braces | script | c |  |  | 27 lines | 0, log 1 |  |
| 16 | Dictate new draft | script | c |  |  | 9 lines | 0, log 1 |  |
| 17 | Draft Modifier… | script | c |  |  | 45 lines | 0, log 1 |  |

### Kutt Actions

Created 2026-11-15, modified 2026-11-15, visibility 2016.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Shorten Link | script | a | `../Actions/nr/kutt-shorten-link.js` |  |  | 13 (2 cancelled, 1 failed) | 2026-12-04 |
| 2 | Search Link | script | a | `../Actions/nr/kutt-find-link.js` |  |  | 13 (6 cancelled) | 2026-12-05 |
| 3 | Edit Link | script | a | `../Actions/nr/kutt-edit-link.js` |  |  | 7 (2 cancelled) | 2026-12-04 |
| 4 | Sync Kutt Links | script | a | `../Actions/nr/kutt-sync.js` |  |  | 8 (1 failed) | 2026-11-30 |

### Link Actions

Created 2024-04-23, modified 2025-07-14, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Markdown Link | script | c |  |  | 35 lines | 0, log 1 |  |
| 2 | Insert Website Title | script | c |  |  | 39 lines | 0, log 1 |  |
| 3 | Markdown Image | script | c |  |  | 30 lines | 0, log 1 |  |
| 4 | Markdown Footnote | script | c |  | `Opt-Shift-Cmd-K` | 54 lines | 0, log 1 |  |
| 5 | Wiki Wrapper | script | c |  | `Opt-Cmd-[` | 29 lines; "Based on AgileTortoise's Smart Brackets" | 0, log 1 |  |
| 6 | ~Get URL of Published Post | includeAction | d | includes Content Pipeline / Get URL of Published Post |  |  | 3 (2 cancelled) | 2026-12-04 |

### Markdown Actions

Created 2020-02-28, modified 2026-11-24, visibility 1536. Separators: "Basic Formatting", "Lists", "Extra Formatting", "Preview", "Export".

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Markdown Header (#) | script | c |  | `Ctrl-Cmd-H` | 10 lines | 0, log 1 |  |
| 2 | Markdown Bold (**) | script | c |  |  | 12 lines | 0, log 1 |  |
| 3 | Markdown Emphasis (_) | script | c |  | `Cmd-I` | 12 lines | 0, log 1 |  |
| 4 | Markdown Quotation (>) | script | c |  |  | 39 lines | 0, log 1 |  |
| 5 | Markdown List | script | c |  |  | 92 lines | 0, log 1 |  |
| 6 | Markdown Numbered | insertText | d |  |  |  | 0, log 0 |  |
| 7 | Markdown Task | script | c |  |  | 92 lines | 0, log 1 |  |
| 8 | Select Around | script | a | `../Actions/nr/select-around.js` | `Shift-Cmd-S` |  | 1, log 0 | 2026-11-24 |
| 9 | CriticMarkup | script | a | `../Actions/nr/critic-markup.js` | `Shift-Cmd-M` |  | 0, log 0 |  |
| 10 | Inline Code (`) | script | c |  |  | 13 lines | 0, log 1 |  |
| 11 | Code Block (```) | script | c |  |  | 22 lines | 0, log 1 |  |
| 12 | Markdown Code | insertText | d |  |  |  | 0, log 0 |  |
| 13 | Markdown Table | script | c |  |  | 36 lines | 0, log 0 |  |
| 14 | Markdown Horizontal | insertText | d |  |  |  | 0, log 1 |  |
| 15 | Standard Preview | htmlpreview | d |  | `Opt-Cmd-P` |  | 0, log 1 |  |
| 16 | Preview (with MathJax Support) | htmlpreview | d |  |  |  | 0, log 1 |  |
| 17 | Swiss Preview | htmlpreview | d |  |  |  | 0, log 1 |  |
| 18 | Foghorn Preview | htmlpreview | d |  |  |  | 0, log 1 |  |
| 19 | Dark-Light Preview | script, htmlpreview | c |  |  | 9 lines | 0, log 1 |  |
| 20 | Copy as HTML | clipboard | d |  |  |  | 0 |  |
| 21 | Copy as Rich Text | script | c |  |  | 15 lines | 0 |  |

### My Scripts

Created 2020-10-02, modified 2026-12-03, visibility 1696. Separators: "Send to", "Pensives", "Scripts", "BETA Scripts", "Other".

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Send to... | script | a | `../Actions/nr/send-to.js` |  |  | 40 (6 cancelled, 1 failed) | 2026-12-05 |
| 2 | File As... | script | a | `../Actions/nr/file-as.js` |  |  | 25 (1 failed) | 2026-11-30 |
| 3 | Insert Template | script | a | `../Actions/nr/insert-template.js` |  | first line starts with `#`, a syntax error in JavaScriptCore | 0, log 0 |  |
| 4 | Content Pipeline | script (off), configure | d |  |  | disabled step requires `cp/actions/welcome.js` (missing) | 131 (51 cancelled, 18 failed) | 2026-12-05 |
| 5 | Share | share | d |  |  |  | 0 |  |
| 6 | Project Manager | file | d |  |  |  | 0 |  |
| 7 | WFID | file | d |  |  |  | 0 |  |
| 8 | LLM Essay | file | d |  |  |  | 0 |  |
| 9 | Feature Plan | file | d |  |  |  | 0 |  |
| 10 | El Archivo | file | d |  |  |  | 0 |  |
| 11 | Morning Pages | script | a | `../Actions/nr/morning-pages.js` |  |  | 0, log 1 |  |
| 12 | Review Spark Notes | script | a | `../Actions/nr/bear-review-spark-notes.js` |  |  | 1 | 2026-04-11 |
| 13 | Record Frisbee Score | script, prompt, prompt, prompt (off), script, prompt (off), prompt (off), insertText | c |  |  | 32 lines; has disabled steps | 1 (all cancelled) | 2025-04-28 |
| 14 | Send To-do’s to things | script, script (off) | a | `../Actions/nr/send-todos-to-things.js` |  | has disabled steps | 27 | 2026-12-05 |
| 15 | I need to pack! | script | a | `../Actions/nr/items-to-pack.js` |  |  | 0, log 0 |  |
| 16 | Update Good Night Message | file | d |  |  |  | 11 | 2026-12-01 |
| 17 | NR.com (Los Testigos) | ghost | d |  |  |  | 2 | 2026-12-04 |
| 18 | Publish on NR.com | ghost | d |  |  |  | 0 |  |
| 19 | Bold List Items | script (off), script | a | `../Actions/nr/bold-list-items.js` |  | has disabled steps | 4 (1 failed), log 1 | 2021-08-06 |
| 20 | Edit Markdown Table | script, script | c |  |  | 139 lines; Table Magic demo (GitHub link) | 0, log 1 |  |
| 21 | ~What's for lunch? | includeAction | d | includes BVR Actions / What's for lunch? |  |  | 3 | 2026-12-03 |
| 22 | Clear Clipboard | clipboard | d |  |  |  | 9 | 2026-12-04 |
| 23 | Write Good | script, htmlpreview | c |  |  | 77 lines; write-good by Brian Ford (GitHub link) | 0, log 1 |  |

### NextCloud Actions

Created 2024-09-11, modified 2025-08-25, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | NextCloud: Spark Note | webDAV | d |  |  |  | 0 |  |
| 2 | NextCloud: New Note | script, webDAV | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  |  | 0 |  |
| 3 | NextCloud: Derek | script, webDAV | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  | 31 lines in all, most of them inline | 0 |  |
| 4 | NextCloud: John | webDAV | d |  |  |  | 0 |  |

### Other Services

Created 2018-06-01, modified 2026-11-16, visibility 1696.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Share | share | d |  |  |  | 0 |  |
| 2 | Copy | clipboard | d |  |  |  | 0 |  |
| 3 | Copy as HTML | clipboard | d |  |  |  | 0 |  |
| 4 | Message | message | d |  |  |  | 0 |  |
| 5 | Google Search | url | d |  |  |  | 0 |  |
| 6 | List in Reminders | reminderList | d |  |  |  | 0 |  |
| 7 | Reminder | reminder | d |  |  |  | 0 |  |
| 8 | Save to Files | export | d |  |  |  | 0 |  |
| 9 | Save to Files as... | script, export | c |  |  | 13 lines | 0 |  |
| 10 | Append to iCloud Journal | file | d |  |  |  | 0 |  |
| 11 | Save to Dropbox | dropbox | d |  |  |  | 0 |  |
| 12 | Append to Dropbox Journal | dropbox | d |  |  |  | 0 |  |
| 13 | New Note in Evernote | callbackUrl | d |  |  |  | 0 |  |
| 14 | Append to Evernote Journal | evernote | d |  |  |  | 0 |  |
| 15 | Evernote as Todos | script, evernote | c |  |  | 8 lines | 0 |  |
| 16 | Save to OneDrive | onedrive | d |  |  |  | 0 |  |
| 17 | Append to OneDrive Journal | onedrive | d |  |  |  | 0 |  |
| 18 | Save to Google Drive | googleDrive | d |  |  |  | 0 |  |
| 19 | Append to Google Drive Journal | googleDrive | d |  |  |  | 0 |  |
| 20 | Save to Box | box | d |  |  |  | 0 |  |
| 21 | Append to Box Journal | box | d |  |  |  | 0 |  |
| 22 | Print | print | d |  |  |  | 0 |  |
| 23 | Task in Things | callbackUrl | d |  |  |  | 0 |  |
| 24 | Task in Things | callbackUrl | d |  |  |  | 0 |  |
| 25 | Sheet in Ulysses | callbackUrl | d |  |  |  | 0 |  |
| 26 | Copy to Notion | clipboard, url | d |  |  |  | 0 |  |
| 27 | Add To Notion | script, script | c |  |  | 134 lines; directory-style description | 0 |  |
| 28 | Pushover Message | script | a | `../Actions/nr/pushover-message.js` |  |  | 2 | 2026-11-30 |

### Personal

Created 2024-09-11, modified 2024-11-04, visibility 2016.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | ~Send to... | includeAction | d | includes My Scripts / Send to... |  |  | 0 |  |
| 2 | ~Thoughts for... | includeAction | d | includes Template Actions / Thoughts for... |  |  | 0 |  |
| 3 | Meat Reminders | script | b | `nr/actions/meat-remiders.js`: missing, wrapper removed 2025-10-11 (`3635a69`); the action was deleted as unused 2026-10-28 (`9434618`) |  |  | 5 (4 failed), log 1 | 2023-09-12 |

### Query Actions

Created 2026-10-17, modified 2026-10-31, visibility 2016.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Generate Query Letter | script | a | `../Actions/nr/query-letter.js` |  |  | 17 | 2026-12-05 |
| 2 | ~Send to Fastmail | includeAction | d | includes Email / Send to Fastmail |  |  | 4 | 2026-12-05 |
| 3 | Copy to Query Manager | script | c |  |  | 18 lines; same description as Copy as Rich Text - V2 | 5 (2 failed) | 2026-11-26 |

### Send To Actions

Created 2024-09-11, modified 2026-11-25, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | ~Morning Pages | includeAction | d | includes My Scripts / Morning Pages |  |  | 0, log 1 |  |
| 2 | Add to Spark Notes | includeAction | d | includes Bear Actions / Bear: Spark Note |  |  | 0 |  |
| 3 | My Notebook | script | b | `../Actions/nr/add-to-my-notebook.js`: missing, renamed `nr/bear-new-and-file.js` on 2026-10-27 (`dc6c940`) |  |  | 2 | 2026-03-06 |
| 4 | Ulysses | script | a | `../Actions/cp/send-to-ulysses.js` |  |  | 1 (all failed) | 2026-11-25 |
| 5 | Bear | script | a | `../Actions/nr/send-to-bear.js` |  | first line starts with `#`, a syntax error in JavaScriptCore | 2 | 2026-11-15 |
| 6 | NextCloud | script | a | `../Actions/nr/send-to-nextcloud.js` |  | first line starts with `#`, a syntax error in JavaScriptCore | 0, log 1 |  |
| 7 | iMessage | script | c |  |  | 5 lines | 0 |  |

### Social Media

Created 2024-09-11, modified 2024-09-11, visibility 2016.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Twitter Splitter | script | c |  |  | 30 lines | 1 | 2022-05-20 |
| 2 | Hashtags | script, url | c |  |  | 20 lines | 2 | 2018-08-27 |
| 3 | Tweet | twitter | d |  |  |  | 0 |  |
| 4 | Tweet with Twitter app | url | d |  |  |  | 0 |  |

### Template Actions

Created 2024-09-22, modified 2025-10-04, visibility 1536.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | Author Update | script | a | `../Actions/nr/author-update.js` |  |  | 0, log 1 |  |
| 2 | Beyond The Book | script | a | `../Actions/cp/beyond-the-book.js` |  |  | 0 |  |
| 3 | Docker Log | createDraft | d |  |  |  | 0 |  |
| 4 | Book Review | createDraft, insertText (off) | d |  |  | has disabled steps | 1 | 2022-11-03 |
| 5 | Thoughts for... | script, script | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  | 83 lines in all, most of them inline | 1 | 2022-04-28 |
| 6 | Things Project Template | script | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  |  | 0 |  |
| 7 | New Script | script | b | `nr.js`: missing, moved to `vendor/nr.js` on 2025-10-02 (`3709f34`) |  | 7 lines in all, most of them inline | 0, log 0 |  |
| 8 | Family Finances | createDraft | d |  |  |  | 0 |  |
| 9 | Online Application | script | b | `nr/actions/insert-template-application.js`: missing, wrapper removed 2025-10-11 (`3635a69`); the code is now `src/Actions/nr/insert-template-application.js` |  |  | 4 | 2025-07-15 |

### Things

Created 2026-10-28, modified 2026-11-22, visibility 1856.

| # | Action | Steps | Class | Script, file or target | Key | Notes | Runs seen | Last seen |
|---|---|---|---|---|---|---|---|---|
| 1 | @date | script | a | `../Actions/nr/things-insert-date.js` |  | visibility 1856 | 14 (2 cancelled) | 2026-12-05 |
| 2 | @area | script | a | `../Actions/nr/things-insert-area.js` |  |  | 14 (1 cancelled) | 2026-12-03 |
| 3 | @project | script | a | `../Actions/nr/things-insert-project.js` |  |  | 4 | 2026-12-05 |
| 4 | @tags | insertText (off), script | a | `../Actions/nr/things-insert-tags.js` |  | has disabled steps | 15 (2 cancelled) | 2026-12-05 |
| 5 | @note | script | a | `../Actions/nr/add-note.js` |  |  | 0 |  |
| 6 | Things Format Helper | script | a | `../Actions/nr/things-format-help.js` |  |  | 2 | 2026-11-22 |
| 7 | Things Parser | script | a | `../Actions/nr/things-parser.js` |  |  | 14 (6 failed) | 2026-10-27 |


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
| `bvr/record-attendance-dry-run.js` | BVR Actions / Attendance Dry Run |  |  | 2026-10-10 | 2026-12-03 | 32 |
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
| `nr/pushover-message.js` | Other Services / Pushover Message |  |  | 2024-05-27 | 2025-10-02 | 6 |
| `nr/query-letter.js` | Query Actions / Generate Query Letter |  |  | 2026-10-06 | 2026-10-12 | 7 |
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
| Save to Files as... | Action Scripting and Other Services | Same script, different export settings |
| Copy as HTML | Markdown Actions and Other Services | Yes |
| Share | My Scripts and Other Services | Yes |
| Copy | Favorites (script) and Other Services (clipboard step) | No |
| WFID | File As Actions (tag and archive) and My Scripts (file step) | No, different jobs |
| Task in Things | Other Services, twice | No |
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
| Old wrapper files under `Library/Scripts/{bvr,cp,nr}/{actions,tests}/` removed in "Prepare repository for release" (`3635a69`) | 2025-10-11 | Content Pipeline "Other": NocoDB Connection Test, Migrate Current Season, titleCase, Convert drafts to sheet, Ulysses Doc, In Pipeline, Add Draft to Pipeline, AirTable Extend ATRecord, AirTable Connect, Save Recent Docs, New Document (Ulysses), New Document (Drafts), Open Document. Template Actions: Online Application. Personal: Meat Reminders (its replacement was also deleted, on 2026-10-28) |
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
- **Service steps that may no longer work:** Tweet (`twitter` step) and Tweet with Twitter app (Social Media), iPhone only (`medium` step, Beta Scripts), and the Evernote, Dropbox, OneDrive, Google Drive and Box steps in Other Services and Beta Scripts. Whether Drafts still runs them, and whether the accounts exist, was not checked.
- **Test and probe actions mixed into working groups.** BVR Actions' "Tests" section and Content Pipeline's "Tests" and "Other" sections hold 29 actions, 19 of them broken.
- **Names corrected by the owner on 2026-12-06**, after the export this audit was made from: Other Services (was "Other Servies"), Attendance Dry Run (was "Addendance Dry Run"), the separator Attendance Actions (was "Attendace Actions"), Generate Query Letter (was "Genreate Query Letter"), titleCase (was "tittleCase") and Website Questionnaire (was "Website Questionare"). This audit uses the new names; the raw usage data keeps the old ones. Still with a typo: "Archived " (trailing space). Renaming them is safe; renaming a group in the table in section 4 is not.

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
| Ran, and how often | Drafts' action logs, read once on 2026-12-06 (section 9) | 97 of 341 actions have at least one logged run; 2,100 entries name an installed action and 133 a deleted one | A floor: a log goes when its draft is emptied from the trash. Actions at log level 0 or 1 appear to leave few or no entries. Outcomes and devices are recorded; what the action did is not |

**How runs were measured.** `types/drafts.d.ts` has no last-run or run-count property on `Action`, but each draft's `actionLogs` returns `ActionLog` entries with `executedAt`, `action` (undefined if the action was deleted), `status` and `executedDevice`. On 2026-12-06 a read-only script, run once on the Mac through Eval Draft (`drafts-runtime.md`, "Testing inside Drafts"), queried every kept draft and every draft in the trash, tallied each log entry by `action.uuid`, and returned the tally with no draft content in it. The tally was joined to this audit by UUID. It cannot see runs whose draft was emptied from the trash, and actions at log level 0 or 1 appear to leave few or no entries. Logs sync between devices, so one run on the Mac also counted the iPhone and iPad. `Action.recent()` returned only nine actions and adds nothing. Section 9 has the method in full and the results.

## 8. Notes for the owner

You decide what to remove, by reviewing the candidates near the top of this page ("Candidates to remove"). This section collects the facts behind that list, plus a few notes. None of it is an instruction, and nothing has been done in Drafts.

**What is broken.** 33 actions require a path that no longer exists (section 6). Three more Content Pipeline test actions, Recent Records, Document Factory and Ulysses Document Lifcycle, broke when test-audit rounds 2 and 3 removed their files. Four Include Action steps point at actions that are not installed: ⸁ Smart Code, ⸁ Time/Date… and ⸁ Clipboard… in Action Scripting, and DayOne: Inspirasion in Day One Actions. Three Script steps start with `#` and probably fail to parse: Insert Template (My Scripts), and Bear and NextCloud (Send To Actions). No broken action has a logged run after the date it broke. Send To Actions' Bear does have two completed runs, the last on 2026-11-15, which does not fit the parse problem: either Drafts accepts the line or the line came later.

Some broken actions have a working replacement, or their code is still in the repo. My Notebook was replaced by Bear: New & File on 2026-10-27. Online Application's code is now `src/Actions/nr/insert-template-application.js`, so requiring `../Actions/nr/insert-template-application.js` would make it work again. The actions that require `nr.js` would work with `vendor/nr.js`. Edit Season (18 runs, last 2026-12-01) carries the two lines of `bvr/edit-season.js` inline, so that file is not used.

**What is duplicated** (section 5). Content Pipeline has two "Welcome" and two "Add Draft to Pipeline". The Author Update and Beyond The Book templates queue "Add Draft to Pipeline" by name, and `Action.find` returns the first, the one in the "Actions" section; the one in "Other" is broken. Both "Welcome" actions ran as recently as 2026-12-05, and the second runs the test script `cp/test-pipeline.js`. Favorites and Markdown Actions each have Markdown Header (#), Markdown Bold (\*\*), Markdown Emphasis (\_) and Markdown Quotation (>), with different scripts. Both Emphasis actions are bound to `Cmd-I`, and none of the eight has a logged run. Five CriticMarkup toggle files in the repo (`addition`, `comment`, `delete`, `highlight`, `substitution`) were never installed as actions.

**What the logs show.** Use was measured on 2026-12-06 from Drafts' action logs (section 9). 97 of the 341 actions have a logged run and 244 have none, 106 of them at log level 0 or 1.

**Notes.**

- **Making the next count meaningful.** Record Attendance has 69 logged runs, all "failed". Morning Pages has none, yet Send To-do’s to things, which Morning Pages queues, has 27. Both are set to log level 1, which seems to keep only failures. Setting them to log every run in Drafts would let a later probe count them properly, and the same goes for any level 0 or 1 action you want measured.
- **Eval Draft must stay installed under that name**, whichever group it is in. It is the most-run action (620 runs, last 2026-12-06), and testing inside Drafts depends on it (`drafts-runtime.md`). It sits in Beta Scripts, a group that otherwise looks retired.
- **Copy the backup somewhere durable.** The export in `~/Downloads/2026-12-03-16-41-30/` is the only map from action UUID to action: this page lists names, and the usage data lists UUIDs. It holds an email address and Notion identifiers, so it belongs outside the repo. A fresh export after any cleanup would show what changed.

**For a coding session, not the owner.** Several actions log many failures or cancels: Record Attendance (69 of 69 failed), Link tools (24 of 24 failed, the last on 2024-09-22), Record Game Score (108 of 268 failed, at full logging), Create Practice Plan (12 of 43 failed), Get URL of Published Post (29 of 35 cancelled), and My Scripts' Content Pipeline (51 cancelled and 18 failed of 131). Send To: Ulysses failed on its only run, on 2026-11-25, the day its file was first committed. A script that ends with `context.cancel` or `context.fail` by design, or hands off to another action, may log this way, so these are not evidence of bugs on their own. The probe kept only totals, so it cannot say whether the failures are old or recent. Reading the `log` text of a few entries for each would show which.

## 9. Usage, from the action logs (2026-12-06)

**How it was measured.** A read-only script in a scratch draft was run once through Eval Draft on the Mac on 2026-12-06. It queried every kept draft (131) with `Draft.query("", "all", ...)` and every draft in the trash (140), read each draft's `actionLogs` without the entries' `log` text, and tallied the entries by action UUID: name, runs, drafts it ran on, first and last day, counts by status and counts by device. It read no draft content and kept none. The scratch draft was trashed afterwards. The result is `actions-audit-2026-12-06.json`, beside this page: 2,233 entries in 98 rows, each `[actionUUID, name, runs, draftsItRanOn, firstDay, lastDay, {status: count}, {device: count}]`. The row with UUID `deleted` collects entries whose action no longer exists, and a device of `""` is an entry with no device recorded.

**How it was joined.** By UUID, against the 2026-12-03 backup, which lists every action's UUID; the tables in section 3 do not. Every one of the 97 rows that names an action matches an installed action, so no action in the logs was created after the export. Rows were then placed in section 3 by their position within each group, and every table row's name was checked against the backup's name for that UUID, with no mismatch. The duplicate names (the two "Welcome", the two "Add Draft to Pipeline", "Send to..." and the four "~Send to...") were therefore told apart by UUID, not by name. Nothing was joined by name alone, and no row was left unjoined except `deleted`.

**What the numbers mean.**

- **They are a floor.** A log entry lives on the draft the action ran on and is gone when that draft is emptied from the trash. The owner uses Drafts as a notepad, and most drafts end up somewhere else, so only 271 drafts were left to read. A run in the log proves the action is used; no run does not prove it is unused. Actions that run on long-lived drafts, such as a season record or a roster, are counted well. Actions that run on throwaway drafts, such as Send to..., the keyboard and formatting actions and Morning Pages, are undercounted or missing.
- **One device is enough.** Logs sync between devices. Of the 2,233 entries, 1,858 are from the Mac, 302 from the iPhone, 32 from the iPad and 41 have no device.
- **"Failed" and "cancelled" are outcomes, not disuse.** Of all entries, 1,485 completed, 567 failed and 181 were cancelled. An action whose entries are all failures, such as Record Attendance (69 runs, all failed), still shows heavy use. A script that ends with `context.cancel` or `context.fail` by design, or hands off to another action, may log this way. These logs do not say why.
- **The log level seems to decide what is kept.** The export's `logLevel` is not labeled. Of the 228 actions at level 2, 90 have entries. Of the 93 at level 1, only 6 do, and four of those six have nothing but failures: Record Attendance (69), Link tools (24), the working Add Draft to Pipeline (15) and Add Sheet to Pipeline (2). The other two, Meat Reminders (4 failed, 1 completed) and Bold List Items (1 failed, 3 completed), have only old entries, from 2023 and 2021. Of the 20 at level 0, only Select Around has an entry, one run on 2026-11-24, the day its file was first committed. That fits level 0 keeping nothing and level 1 keeping only failures, with some levels changed after older runs, but it has not been checked in the app. If it holds, a 0 at level 0 or 1 means nothing, and Record Attendance's 69 failures are its failed runs, not all its runs. Morning Pages is at level 1 and shows no run, while Send To-do's to things, which it queues, shows 27 runs on 27 drafts, all from the iPhone.
- **Deleted actions still show.** 133 entries on 12 drafts belong to actions that no longer exist, from 2018-08-27 to 2026-11-25. The log cannot say which actions they were.
- **Timing.** Listing every draft took about half a second. Reading all 2,233 entries without their log text took about 14 seconds (12.3 for the kept drafts, 1.6 for the trash). In an earlier sample, reading the log text as well took 21 seconds for ten busy drafts.

**Totals.** Of the 341 installed actions, 97 have at least one logged run and 244 have none. Of the 97, 71 last ran on or after 2026-10-01, 63 on or after 2026-11-06, and 17 not since before 2025. Of the 244 with none, 138 log at level 2, where a run on a kept draft would show, and 106 log at level 0 or 1, where it probably would not. 2,100 entries name an installed action and 133 a deleted one.

**Most runs.**

| Action | Group | Runs | Drafts | Last seen | Outcomes |
|---|---|---|---|---|---|
| Eval Draft | Beta Scripts | 620 | 45 | 2026-12-06 | 459 completed, 159 failed, 2 cancelled |
| Record Game Score | BVR Actions | 268 | 6 | 2026-12-02 | 160 completed, 108 failed |
| Content Pipeline | My Scripts | 131 | 31 | 2026-12-05 | 62 completed, 51 cancelled, 18 failed |
| Add Draft to Pipeline (broken, "Other") | Content Pipeline | 85 | 1 | 2023-10-25 | 48 completed, 28 failed, 9 cancelled |
| Game Day Tasks | BVR Actions | 81 | 3 | 2026-11-04 | 80 completed, 1 failed |
| Record Attendance | BVR Actions | 69 | 6 | 2026-11-12 | 69 failed (log level 1) |
| Welcome (test, `cp/test-pipeline.js`) | Content Pipeline | 60 | 5 | 2026-12-05 | 25 completed, 26 cancelled, 9 failed |
| Welcome (`cp/welcome.js`) | Content Pipeline | 48 | 18 | 2026-12-05 | 21 completed, 12 cancelled, 15 failed |
| Create Practice Plan | BVR Actions | 43 | 10 | 2026-12-04 | 31 completed, 12 failed |
| Send to... | My Scripts | 40 | 31 | 2026-12-05 | 33 completed, 6 cancelled, 1 failed |
| Get URL of Published Post | Content Pipeline | 35 | 6 | 2026-12-02 | 4 completed, 29 cancelled, 2 failed |
| Load Practice Plan | BVR Actions | 34 | 7 | 2026-12-01 | 30 completed, 4 failed |
| Save Recent Docs (broken) | Content Pipeline | 28 | 2 | 2023-12-24 | 1 completed, 19 failed, 8 cancelled |
| Update Roster | BVR Actions | 28 | 4 | 2026-11-05 | 22 completed, 6 failed |
| Send To-do’s to things | My Scripts | 27 | 27 | 2026-12-05 | 27 completed |

The test "Welcome" has entries from 2023-12-21, but `cp/test-pipeline.js` was first committed on 2026-11-15. A log entry records the action, not the script it ran, so that action ran other code before.

**By group.** "Low log level" counts actions at log level 0 or 1.

| Group | Actions | With a run | Low log level | Runs seen | Most recent run |
|---|---|---|---|---|---|
| Action Scripting | 24 | 0 | 17 | 0 | none |
| Archived | 10 | 0 | 6 | 0 | none |
| BVR Actions | 35 | 30 | 1 | 670 | 2026-12-04 |
| Bear Actions | 7 | 1 | 0 | 1 | 2026-11-15 |
| Beta Scripts | 24 | 1 | 2 | 620 | 2026-12-06 (Eval Draft, the only one) |
| Cabin23 | 2 | 0 | 0 | 0 | none |
| Content Pipeline | 36 | 14 | 4 | 326 | 2026-12-05 |
| Coto.Studio | 2 | 1 | 0 | 3 | 2026-10-31 |
| Day One Actions | 3 | 0 | 1 | 0 | none |
| Email | 6 | 3 | 0 | 19 | 2026-12-01 |
| Examples: Mustache | 6 | 0 | 2 | 0 | none |
| Favorites | 29 | 5 | 24 | 33 | 2026-11-22 |
| File As Actions | 9 | 5 | 0 | 18 | 2026-11-24 |
| Keyboard - Cursor | 12 | 1 | 4 | 1 | 2026-11-13 |
| Keyboard-Tools | 17 | 0 | 17 | 0 | none |
| Kutt Actions | 4 | 4 | 0 | 41 | 2026-12-05 |
| Link Actions | 6 | 1 | 5 | 3 | 2026-12-04 |
| Markdown Actions | 21 | 1 | 19 | 1 | 2026-11-24 |
| My Scripts | 23 | 11 | 6 | 254 | 2026-12-05 |
| NextCloud Actions | 4 | 0 | 0 | 0 | none |
| Other Services | 28 | 1 | 0 | 2 | 2026-11-30 |
| Personal | 3 | 1 | 1 | 5 | 2023-09-12 |
| Query Actions | 3 | 3 | 0 | 26 | 2026-12-05 |
| Send To Actions | 7 | 3 | 2 | 5 | 2026-11-25 |
| Social Media | 4 | 2 | 0 | 3 | 2022-05-20 |
| Template Actions | 9 | 3 | 2 | 6 | 2025-07-15 |
| Things | 7 | 6 | 0 | 63 | 2026-12-05 |
| **Total** | **341** | **97** | **113** | **2,100** | |
