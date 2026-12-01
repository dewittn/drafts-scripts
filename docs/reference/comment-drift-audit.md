# Comment drift audit, 2026-12-01

Before deleting every comment except JSDoc type tags, four read-only agents checked each comment against the code it describes. This records what they found, to test the idea that comments drift from the code and then mislead whoever reads them.

| Area | Comments reviewed | Wrong | Stale |
|---|---|---|---|
| BVR | ~450 blocks (~1,300 lines) | 5 | 7 |
| CP and shared | ~800 (~2,300 lines) | 11 | 18 |
| NR and the rest | ~750 | 1 | 8 |
| Bun tooling and CLAUDE.md | ~250 | 2 | 7 |
| **Total** | **~2,250** | **19** | **40** |

Wrong means the comment would mislead someone changing the code. Stale means it is outdated but harmless. Several wrong comments disagreed with their code from the commit that added them. One (`PracticePlan.js`, the `#requireWeeklySchedule` note) went wrong the same day it was written, when a new method was inserted between the comment and its function.

Seven wrong comments described what the code was meant to do and hid a real bug: `hc_coach_name` throwing on a missing name, Bear send-and-return trashing the draft on a failed callback, `PipelineManager.addDefaultNotes` reading a settings section that does not exist, `nr.js` archive setting `isAchived`, `nr.js:190` matching `<` or `>` instead of `<|>`, NocoDB keeping query params after a failed request, and `PipelineManager.js:136` "get or create" discarding the record it creates.


---

## Comment drift audit: BVR

Scope: `Library/Scripts/modules/bvr/**`, `Library/Actions/bvr/**`, `Library/Tests/unit/bvr/**`, YAML comments in `Library/Data/bvr/*.yaml`, `levels/*.yaml`, `settings.yaml.tpl`. No rendered `.json` and no `staff.yaml`/`settings.yaml` read. Working tree as of 2026-12-01, which includes the uncommitted edits to `PracticePlan.js` and `ui.yaml`.

| file:line | comment (short quote) | what the code actually does | severity |
|---|---|---|---|
| Library/Data/bvr/forms.yaml:3-5 | "The URL is per season, in the team file (teams/<id>.json, formURLs), asked for the first time a report is submitted." | Since ef3c06e (2026-10-18), links are shared **per term** in `bvr/formLinks.json` (FormLinkStore). A season's own `formURLs` is only an override, or the place for a season with no term (2026-27). Start New Season asks for any missing link too, not only Submit Game Report. The same file's comment at line 82-83 ("per term, like the score forms") contradicts this header. | wrong |
| Library/Scripts/modules/bvr/utils/TeamConfig.js:210-211 | "Form URLs are per season, so Game adds them from the team file." | `Game.resolveGoogleForms` calls `Season.ensureFormURL`, which uses the season override, then the term's shared link in `formLinks.json`, then asks. Usually the link isn't in the team file at all. | wrong |
| Library/Data/bvr/teams.yaml:25-26 | "Per-season values (start date, form URLs, record draft) live in the team file, teams/<id>.json" | Form URLs mostly live per term in `formLinks.json`. The team file holds only overrides, or links for a season with no term. | stale |
| Library/Scripts/modules/bvr/utils/TeamConfig.js:276-278 | "A missing name or email is blank rather than left out, so the usual head coach's never shows through" | True for `hc_name`, `hc_email`, `ac_*`. But `hc_coach_name` (added c1218a5, 2026-11-24) calls `Staff.coachName`, which **throws** for a head coach with neither coachName nor name, and also for unknown initials. So the `|| ""` never runs, and a missing name stops the whole template instead of leaving it blank. | wrong |
| Library/Scripts/modules/bvr/core/PracticePlan.js:365 | "WeeklySchedule requires this file, so load it when first needed." | This comment was written (05a83b9) for `#requireWeeklySchedule`. Then 4a4496c (2026-12-01) inserted `#requireTemplate` between the two, so the comment now sits on the method that loads `Template.js`, which has no circular require. | wrong |
| Library/Actions/bvr/practice-plan-create-test.js:1-4 | "makes this week's practice plan draft from the team's template" | `create({ dryRun: true })` now goes through `#pickWeek`, which asks "This Coming Week" or "Pick a Week". The test plan also unflags the previous week's real plan, which the comment doesn't mention. | stale |
| Library/Actions/bvr/record-attendance-dry-run.js:16 | "Attendance class is loaded lazily by takeAttendance(), so check it here." | `BVR.js:7` requires `Attendance.js` at load time, so `Attendance` is defined before `takeAttendance()` runs. The check works either way. | stale |
| Library/Scripts/modules/bvr/core/Team.js:150 | `"fall" or "spring" from teams.yaml; names new seasons (2026-fall).` | `teams.yaml` also uses `winter` (msg-basketball), and the value can be any string. | stale |
| Library/Scripts/modules/bvr/storage/TeamFileStore.js:185-186 | "details holds whatever the caller collected (startDate and formURLs today; recipients and more in later phases)." | `SeasonSetup.#startTeamFileSeason` already passes `recipients`. The "later phases" have shipped. | stale |
| Library/Scripts/modules/bvr/core/SeasonEditor.js:7-8 | "change the current season's name, dates, form links, recipients, or roster draft" | Edit Season also edits the season's head and assistant coaches (`coaches` override, 6166a77). | stale |
| Library/Data/bvr/ui.yaml:15-16 | "One team in season is used without asking." | Create Weekly Schedule passes `alwaysAsk: true` (`create-weekly-schedule.js:4`), so that action shows the picker even with one active team. | stale |
| Library/Scripts/modules/bvr/storage/FormLinkStore.js:3; utils/SeasonFormLinks.js:3; core/Season.js:56, 249; core/BVR.js:137, 153 | "Score-form links shared by every team in a term", "A season's score-form links", "Ask for one score form's link", "School-wide score forms by name" | Since 90d116b (2026-11-07), the same store, prompt and `forms.json` also hold the US **attendance** form (`us-attendance`), which `Attendance.#attendanceFormURL` goes through `ensureFormURL` for. "Score" is too narrow. (The ui.yaml `formURLPrompt` title "Score Report Form" is user-facing text with the same problem, not a comment.) | stale |

## Checked and found accurate (high-risk ones)

- teams.yaml header (template derivations, coach defaults, weekly sign-off): matches `TeamConfig.templateSettings`, `#derivedThingsProject`, `PracticePlan.templateFile`, `Team.coachNames`.
- levels/us.yaml commented-out email block notes: match `Attendance.submit` (form first, then message) and `TeamConfig.defaultRecipients`.
- settings.yaml.tpl `headCoach`/`attendanceOffice`/`languageModel` notes: match `BVR.globalTags`, `TeamConfig.teamTemplateTags`, `LanguageModel.js`.
- ui.yaml `practicePlanMarks`, `practicePlanWeek`, `weeklySchedule` wording notes, `editGame`, `deletePracticePlan`, `attendanceForm`: match the code, including the uncommitted PracticePlan changes.
- TeamFileStore validation cross-references (`teamFileProblem` in `scripts/lib/bvr-team-file.ts`, `schema-cases.json`, `docs/reference/bvr-team-file.md`): all exist.
- Attendance line-index comments (date line 2, players from line 5): match `Templates/bvr/attendance.md`.
- Test-file headers and cross-references (`docs/explanation/conventions-refactor-plan.md`, real YAML loading, `getISOMonday` is a local alias for `isoMonday`): accurate.

## Not comments, but noticed

- `teams.yaml:55` `recordDraft:` on ms-ultimate is read by nothing in `Library/Scripts` or `scripts/lib` (dead key).
- `record-attendance.js:1` / `record-attendance-dry-run.js:6`: `const oneSecond = 10000` is ten seconds. The name drifted, not a comment.

## Counts

- Comments reviewed: about 1,300 comment lines in about 450 comment blocks (JS line and block comments, JSDoc, YAML `#`)
- Drifted, wrong: 5
- Drifted, stale: 7 (the last row groups six "score-form" locations into one finding)

---

## Comment drift audit: CP and shared

Scope: `Library/Scripts/modules/cp/**`, `Library/Scripts/shared/**`, `Library/Scripts/vendor/nr.js`, `Library/Actions/cp/**`, `Library/Tests/unit/cp/**`, `Library/Tests/unit/shared/**`, `Library/Tests/fixtures/**`, and YAML comments in `Library/Data/cp/*.yaml` / `settings.yaml.tpl`.

Notes on scope:
- `Library/Scripts/cp/`, `Library/Scripts/libraries/` and `Library/Scripts/bvr/` hold only `.DS_Store` files.
- The YAML files under `Library/Data/cp/` (`tables.yaml`, `templates.yaml`, `destinations.yaml`, `ui.yaml`, `settings.yaml.tpl`) have no `#` comments.
- `airtable-v2.js` was skipped, as asked. `modules/cp/databases/AirTableDB.js` was reviewed. Its comments match its own code.

Paths below are relative to `Library/`.

| file:line | comment (short quote) | what the code actually does | severity |
|---|---|---|---|
| Scripts/modules/cp/core/ContentPipeline.js:413 | `addDefaultNotesToSheet()` "Adds an existing Ulysses sheet to the pipeline" | It loads the sheet and calls `attachDefaultNotes()`, which strips the notes, adds the excerpt and pipeline links, then adds the old notes back. It creates no database record and attaches no keywords. The comment has been wrong since the first commit (c4bc2b8, 2024-05-27). The "Add Sheet to Pipeline" action actually calls `addDocToPipeline("UlyssesID")`. Side bug: `PipelineManager.addDefaultNotes` destructures `settings.addSheetToPipeline`, a section `settings.yaml.tpl` does not have, so it throws before it attaches anything. | wrong |
| Scripts/modules/cp/core/ContentPipeline.js:458 | `syncStatusOfSheet()` "Updates the status of a sheet based on it's AirTable Record" | It reads the NocoDB record (`NocoController`) and sets the sheet's status keywords from it. Airtable is legacy. | stale |
| Scripts/modules/cp/documents/BearDocument.js:311-314 | "Bear doesn't have direct tag removal API, so we need to: 1. Get the current note content 2. Remove the old tag from content 3. Add the new tag" | `tagToRemove` is never used. The method only appends the new tag. The file's own header (line 13) says the opposite: "#updateTags only appends the new tag". | wrong |
| Scripts/shared/libraries/kutt.js:256-257 | `sync()` "Returns { success, count } with the number of pages cached, which can be fewer than Kutt's links when a page has more than one" | `count` is `#links.size`: the number of distinct target URLs. `#remember` dedupes by normalized target and keeps the oldest link. So the count is lower when a target has more than one short link. It has nothing to do with pages. Written in the same commit as the code (00cc524). | wrong |
| Scripts/shared/libraries/bear.js:162 | `grabUrl()` "Grab note content" | Bear's grab-url makes a new note from a web page, as `readNote()`'s comment at line 111-112 says. This method sends `id`/`title` (not `url`), so it does not read a note. | wrong |
| Scripts/shared/libraries/bear.js:354 | BearNote ctor "For grab-url and search responses" | Only `search()` passes `{ note: "<JSON>" }`. Nothing in the repo feeds grab-url replies through that branch in a way that matches the comment (see the row above). | stale |
| Scripts/modules/cp/managers/StatusManager.js:20 | `updateStatus` `@returns {boolean} Success status` | It returns `true`, or `{ action: "addToPipeline" \| "convertDoc" \| "back" }` objects that `ContentPipeline.updateStatusOfDoc` switches on, or `undefined` (from `displayAppMessage`, `throwDBError` or `context.cancel`). The JSDoc type hides the action protocol. | wrong |
| Scripts/modules/cp/managers/StatusManager.js:57, 91 | "Need to call PipelineManager - will handle via context callback" | There is no callback. The returned action object is handled in `ContentPipeline.updateStatusOfDoc`. The `convertDoc` case there calls `convertDraft()` and drops `newDocType`. | stale |
| Scripts/modules/cp/managers/NavigationManager.js:19 | `getPublishedPostURL` `@returns {string} Post URL` | It also returns `{ action: "changeYear", year }`, which `ContentPipeline.getPublishedPostURL` recurses on, and the result of `context.cancel()`. | wrong |
| Scripts/modules/cp/managers/NavigationManager.js:62-63 | `routeToFunction` "@param {*} args", "@returns {*} Result of function call" | It makes no call. It returns a route descriptor `{ action: name, args: [...] }` (args wrapped in an array), and `ContentPipeline.#functionToRunNext` applies it. | wrong |
| Scripts/modules/cp/managers/PipelineManager.js:21 | `addDocument` `@returns {boolean} Success status` | It returns true/false, or `undefined` on the database-error and add-failed paths (`throwDBError`, `displayAppMessage`). | stale |
| Scripts/modules/cp/managers/PipelineManager.js:136 | `convertDraft` "Get or create pipeline record" | When no record exists it calls `addDocument(...)`, then assigns the stale `undefined` `record` to `activeDoc.record`. The record that was just created is never used, and the `record` setter shows "Record does not have an id!". The comment describes the intended behavior, not the actual one (this is a code bug). | wrong |
| Scripts/modules/cp/core/Statuses.js:53 | "Removes the current status from the statusList and generates an options menu" | `statusList` is not changed (`slice`, and `statuses-test.js` Section 9 checks this). The menu is "<< Back" plus only the statuses *after* the current one; earlier statuses are dropped too. An unknown status gives all of them. Line 58 is a leftover commented-out `splice`. | wrong |
| Scripts/modules/cp/core/DependencyProvider.js:20, 45 | "Core dependencies (always available)" / "Lazy dependencies (initialized on first access)" | Every getter delegates to a lazy `ContentPipeline` getter. `ui`, `fileSystem`, `settings` and `textUtilities` are also created on first access through ServiceContainer. The split does not exist. | stale |
| Scripts/shared/libraries/nocodb.js:435 | "Clear params once request is complete" | `#params` is cleared only after a successful request. On an HTTP failure `#requestError` returns first, so `where`, `limit`, `fields` and `sort` carry into the next request on the same `NocoTable`. | wrong |
| Scripts/shared/libraries/nocodb.js:177-178 | `fields()` "A string containing all the fields ... separated by ," | It accepts a comma string or an array. Every caller (`NocoController`) passes an array. | stale |
| Scripts/shared/libraries/nocodb.js:364 | `saveRecords` "Calls update() and create()" | It calls `update()` and `createRecords()`. There is no `create()`. | stale |
| Scripts/shared/libraries/UIUtilities.js:6 | `// [{ id: "xxxx", title: "xxx", Updated": "date" }]` | It reads `record.fields.Title` and drops null entries. Records are `{ id, fields: { Title, ... } }`. | stale |
| Scripts/shared/libraries/ulysses-v2.js:151-152 | `attachKeywords` "Requires an identifier ... Default identifier is set when new sheet is created." | There is no default identifier. `id` is required, and a non-string id warns and returns. | stale |
| Scripts/shared/libraries/ulysses.js:86 | `beyondTheBook()` "Set variables for Newsletters" | Copy-paste from `newsletter()`. It sets Beyond The Book keywords. | stale |
| Scripts/shared/libraries/DraftsUI.js:187 | `displayInfoMessage` "Update Error Log if UUID is found in settings" | It logs only when a `stackTrace` is passed. With no UUID it falls back to `console.log`; the UUID check is inside `#updateDraftLog`. | stale |
| Scripts/vendor/nr.js:190 | `setCursorLocation` "look for <\|> to set cursor location" | `String.search("<\|>")` treats the argument as a regex ("<" or ">"), so it finds the first `<` or `>` anywhere. `replace("<\|>", "")` is literal. The comment states the intent; the code does not do it (code bug). | wrong |
| Scripts/vendor/nr.js:35 | `// draft.archive` | It sets `this.isAchived` (typo), so the draft is never archived. | stale |
| Scripts/vendor/nr.js:2 | "This is a test" | It is not a test. It is the shared nr helper file. | stale |
| Actions/cp/add-draft-to-pipeline.js:1 | "Content Pipeline Open" | It adds the current draft to the pipeline (`addDocToPipeline`). Copy-paste from `welcome.js`. | stale |
| Tests/fixtures/assertions.js:5 | "Tests fail by throwing errors and logging detailed failure messages." | Each assertion only logs and counts. Only `summary()` throws, once, at the end. A failed assert does not stop the test. | stale |
| Tests/unit/cp/destinations-test.js:292 | "Keys should not include 'inbox' typically (depends on implementation)" | `keys` is `Object.keys(data)`, which includes `inbox` (the test data has one). | stale |
| Tests/unit/cp/statuses-test.js:124-126 | "select() uses buildMenu() ... This would require the actual Drafts environment" | `MockUI.buildMenu` with `promptResponses` drives `select()` outside Drafts, as other unit tests already do. | stale |
| Tests/unit/cp/document-factory-test.js:354 | "The factory checks for undefined, so null might be treated differently" | `record?.docID == undefined` is loose equality, so `null` is handled the same way (it prompts for an ID). The test never calls `load()` on that record. | stale |

## Checked and accurate (selected)

These cross-file claims were checked and hold. They are listed so nobody re-checks them:
- The `ContentPipeline.js:198` claim that tests register `cpDatabase` (`Tests/integration/cp/*`).
- `CloudFS.js:85` "Also used by loadSettings in vendor/nr.js".
- `TextUtilities.js:61` "Like CriticMarkup.pattern".
- `send-to-ulysses.js` (Inbox ID matches `destinations.yaml`; the `errorMessage` getter in `ulysses-v2.js` does recurse on itself).
- The `BearDocument.js` header: book review has `convertTo: note` and no `statusWhenToConvert`; there is no `bearDoc` section in `settings.yaml.tpl`.
- `DraftsDocument.js:217` and `DraftsRuntime.js` on the workspace behavior.
- `document-delete-test.js:7-8`: `ui.yaml` matches every section in `settings.yaml.tpl`.
- `bvr-stubs.js:12`: there is no `bvr/ui.yaml.tpl`.
- The paths named in `gmail.js`, `markdown-sections-test.js`, `drafts-ui-test.js` and `workspace-guard-test.js` all exist.

## Counts

- Comments reviewed: about 800 distinct comments (about 2,300 comment lines, JSDoc included), in 75 files.
- Drifted, wrong: 11
- Drifted, stale: 18
- Total flagged: 29

Several of the "wrong" rows were never right, as opposed to having drifted. The comment and the code arrived together and disagreed from the start: `kutt.js:256` (00cc524), `BearDocument.js:311` (9edce8d) and `ContentPipeline.js:413` (c4bc2b8). `ContentPipeline.js:458` (Airtable to NocoDB) and `nocodb.js:364` are true drift. Four rows are comments that state an intent the code fails to meet, so they point at code bugs: `nr.js:190`, `nr.js:35`, `PipelineManager.js:136`, and the side note on `ContentPipeline.js:413`.

---

## Comment drift audit: NR modules, NR actions, cabin23, tests outside bvr/cp/shared, community, non-bvr/cp YAML

Scope covered: Library/Scripts/modules/nr/*.js (15), Library/Actions/nr/*.js (47), Library/Actions/cabin23/*.js (1), Library/Tests/fixtures/*.js (4), Library/Tests/unit/nr/*.js (13), Library/Tests/unit/shared/*.js (17), community/bold-list-items/*.js (2), Library/Data/nr-settings.yaml, Library/Data/tests/cp-test-data.yaml. Calls followed into shared/libraries (bear.js, kutt.js, DraftsUI.js, CriticMarkup.js, DraftsRuntime.js), vendor/nr.js, modules/cp (Template.js, TextUtilities.js, Destinations.js, NocoDB.js, CloudFS.js, ContentPipeline.js) and modules/bvr/core/Team.js to check claims.

| file:line | comment (short quote) | what the code actually does | severity |
|---|---|---|---|
| Library/Scripts/modules/nr/BearSender.js:8-9 | "If the Bear URL does not open or Bear reports an error, the draft is kept." | Only true for `sendAndStay` (plain URL, `create()` returns `false`) and for a callback reply carrying an `error` key. In `sendAndReturn` the callback path (`bear.js` `#openCallback`) ignores `cb.open()`'s result; a failed or cancelled callback with no `error` param returns `undefined`, which passes the `=== false` check, so the draft is trashed anyway. The line-33 comment ("false: the Bear URL did not open (sendAndStay)") is accurate and narrower than this header. | wrong |
| Library/Scripts/modules/nr/WhatsForLunch.js:5-6 | "On a weekend, or a weekday the menu does not cover, it opens the newest menu instead." | Opens `this.menuDraft` from `LunchMenu.find`: the open draft if it has `menuTag`, else `menuDraftUUID` when set, else the newest tagged draft. "Newest" is only the last fallback. | stale |
| Library/Data/nr-settings.yaml:387-388 | "On a weekend, or a weekday the menu does not cover, it opens the newest menu instead." | Same as above; contradicts the yaml's own lines 362-363, which describe the real lookup order. | stale |
| Library/Data/nr-settings.yaml:270 | "Shorten Link runs a full sync first when the last one is older than this." | `ShortLinks.#syncIfStale` runs from `shortenPrompted` and from `#pickLink`, so Find Short Link and Edit Short Link also auto-sync on this threshold (ShortLinks.js:5-6 says so correctly). | stale |
| Library/Data/nr-settings.yaml:295-296 | "custom domains from the last Sync Kutt Links" | `LinkShortener.sync()` refreshes `#customDomains` on every sync, including the automatic `syncAfterDays` sync triggered by Shorten/Find/Edit, not only the Sync Kutt Links action. | stale |
| Library/Data/nr-settings.yaml:49 | "# Shared with the fastmail prompt below." | The `&emailAddressOptions` anchor is used by `fastmail.missingFields` (and so `gmail` through the `*missingFieldsMenu` merge) and by `newEmail.menuSettings` too. | stale |
| Library/Scripts/modules/nr/NewEmail.js:4-7 | "so Send to Fastmail can pick it up ... Send to Fastmail asks for it later" | Since GmailSender was added, the same EmailDraft shape is read by Send to Gmail as well; the claim is still true for Fastmail but names only one consumer. | stale |
| Library/Scripts/modules/nr/ThingsProjects.js:9-12 | "Null when the shortcut fails" / "openCallback returns the callback's parameters, or nothing on failure." | On failure `openCallback` (vendor/nr.js:169-173) calls `context.fail()` and returns its result, so the action is already marked failed before `fetch` returns null. things-insert-project.js then calls `context.fail(...)` a second time. "Returns nothing" hides the side effect. | stale |
| Library/Tests/unit/shared/critic-markup-test.js:4-6 | "Covers adding a highlight or comment ... inserting an empty comment" | The file now also covers deletions, additions, substitutions, the menu and toggling (sections at :119, :163, :182, :211, :231). Header lists only the original scope. | stale |

## Not comment drift, but worth knowing

- community/bold-list-items/bold-list-items.js:20-21 (built artifact, "Don't edit it by hand") still has the old `word` regex and its old comment ("apostrophes and hyphens"). The source module Library/Scripts/modules/nr/BoldListItems.js:16-22 now allows parentheses and inner periods. The comment matches its own code, but the build output lags the source; `bun run community` has not been rerun since the word pattern changed.
- Library/Tests/fixtures/mocks.js:55-83: MockUI's `displayErrorMessage(config)` / `displayInfoMessage` / `displaySuccessMessage` take a config object and log `config.errorMessage`, while DraftsUI takes `(message, stackTrace)` strings. The JSDoc ("Display error message") is not wrong, but the mock's signature has drifted from the class it stands in for.
- Library/Actions/cabin23/itj-generate-show-links.js:34: `.trim() // Trim leading and trailing spaces` describes `.trim()` correctly, but spaces are already hyphens by then, so leading/trailing hyphens survive. Code issue rather than comment drift.

## Checked and accurate (selection of the claims most likely to drift)

- things-parser.js:5-7 "Items to Pack and BVR's Team class queue this action by name": both `Action.find("Things Parser")` calls exist (items-to-pack.js:47, modules/bvr/core/Team.js:464).
- send-todos-to-things.js:8-10 queue order (New from selection, Send To-do's, DayOne) matches morning-pages.js:32-43.
- morning-pages.js:8-10 and workspace-guard-test.js:189-192 about "default" vs "Default" match DraftsRuntime.loadWorkspace.
- mocks.js references (lookupAirTableDestinationName lowercases, ContentPipeline defaults to "Content", NocoController.deleteUsingDoc, DraftsUI.settingsCopy/debugLog/logError, "cpUI" service) all exist and behave as described.
- drafts-ui-test.js:144 logError console fallback matches DraftsUI `#updateDraftLog`.
- GmailSender.js:23 iOS vs Mac: types/drafts.d.ts declares `systemName: 'iOS' | 'macOS'`, so the check matches the comment.
- nr-settings.yaml queryLetter comments (flag colors, tag slugs, `<name>_<choice>` section tags, switch pass-through) match Template.flagColors, TextUtilities.convertTitleToSlug and QueryLetter.#templateTagsFrom.

## Counts

- Comments reviewed (rough): ~750 (about 110 in nr modules, 60 in actions, 45 YAML, 200 fixture JSDoc/line comments, 330 in unit tests, 15 community)
- Drifted, wrong: 1
- Drifted, stale: 8

---

## Comment drift audit: Bun tooling

Scope: `scripts/` (build, typecheck, checkpoint, test-runner, bvr-backup, bvr-migrate, new-team, gform, community, update-drafts-types, gmail-drafts/Code.gs, lib/*, *.test.ts), `package.json` scripts, root config (`tsconfig.json`, `scripts/tsconfig.json`, `scripts/js-yaml.d.ts`, `gulpfile.js`, `exclude-file.txt`), and CLAUDE.md "Development Commands" (plus the "Sync Workflow" list, which describes the same pipeline). `types/` skipped. No rendered `.json`/`.yaml` with a `.tpl` sibling was read.

| file:line | comment (short quote) | what the code actually does | severity |
|---|---|---|---|
| CLAUDE.md (Development Commands, last bullet) | "`bun run gulp:sync`, `gulp:watch`, `gulp:debug` - The old Gulp pipeline, same behavior" | `gulpfile.js` sync is data, inject, yaml2json, push only. It never runs clean (rendered `.yaml` with secrets/contact details stay on disk), has no inject manifest/skip, its `data` pulls every `.json` including built and committed ones (`gulpfile.js:43`, so a stale iCloud copy can replace build output), and its push excludes only `*.tpl`, `*.yaml`, `.DS_Store` (`gulpfile.js:54`), so it pushes stale local `bvr/teams/*.json` and `formLinks.json` over iCloud's with `--delete`. Not the same behavior as `scripts/build.ts`. | wrong |
| CLAUDE.md (Development Commands, `new-team`) | "`[--calendar]`" (shown as a bare flag) | `--calendar` takes a value (`scripts/new-team.ts:37,79`; `option()` throws "--calendar needs a value" when none follows). The script's own usage shows `[--calendar MSGB]`. | wrong |
| scripts/typecheck.ts:5 | "Plain `tsc` cannot model how Drafts loads these files, for two reasons:" | The header then lists three numbered items (1. CommonJS detection, 2. redeclared top-level names, 3. require check). Item 3 was added without updating the count. | stale |
| scripts/build.ts:242-243 | "The BVR team files and the shared form links (formLinks.json) are runtime data written in iCloud, by Drafts and by bvr:migrate" | `bvr:migrate` writes team files only; nothing under `scripts/` writes `formLinks.json` (only Drafts' `SeasonEditor`/`FormLinkStore` do). Someone looking for migrate's formLinks writer will not find one. | stale |
| scripts/js-yaml.d.ts:1 | "Minimal types for the part of js-yaml 4 that scripts/build.ts uses." | Imported by `bvr-migrate.ts`, `new-team.ts`, `gform.ts`, `test-runner.js`, `lib/gform.test.ts`, `lib/new-team.test.ts` as well (all use only `load`, so the types still suffice). | stale |
| scripts/checkpoint.ts:6-7 | "every fix (a 🐛 or 🚑 commit) to the same files within that window after it has settled too" | Only shared files under `Library/` outside `Library/Tests/` link a fix to a commit (`reachesDrafts`, line 34). A fix touching the same `scripts/`, `Library/Tests/`, or root file does not hold the commit back. Line 32-33 states this correctly; the header overstates it. | stale |
| scripts/test-runner.js:23 | "`bun run test --all  # unit + integration + top-level tests`" | `--all` searches all of `Library/Tests/` recursively; there are no top-level test files (only `fixtures/`, `integration/`, `unit/`). | stale |
| gulpfile.js:16-18 | "Build artifacts: .yaml generated from .yaml.tpl by injectSecrets ... Excluded from the watcher" (list: gameReportSettings, settings, attendanceSettings, templateSettings, staff) | Only `settings.yaml.tpl` (bvr, cp) and `staff.yaml.tpl` exist now. `gameReportSettings.yaml`, `attendanceSettings.yaml`, `templateSettings.yaml` are no longer generated from any template. | stale |
| CLAUDE.md (Sync Workflow, steps 1-5) | "1. Copies JSON data from iCloud to local ... 4. Syncs all files to iCloud ... 5. Optionally watches" | Step 1 now pulls only runtime `.json` (built and committed `.json` excluded, `build.ts:143-152`); the final clean step (delete rendered `.yaml`) is missing from the list; push excludes `bvr/teams/` and `formLinks.json`. The Development Commands section above it is correct. | stale |

## Checked and still accurate (not flagged)

- `scripts/build.ts` header task list, manifest/skip logic comments, data() exclusion rules, push rsync flag mapping, watch serialization and ignore rules, `teamFilesDir` reference to `settings.yaml.tpl` (key exists).
- `scripts/bvr-migrate.ts` and `scripts/lib/bvr-team-file.ts`: forward/reverse/verify semantics, "never changes the old files", `--out` live-folder refusal, `TeamFileStore.validate` parity (confirmed both directions plus shared fixture), `Game.toJSON()`, Start New Season / Edit Season references.
- `scripts/new-team.ts` / `lib/new-team.ts`: defaults for `--calendar` and `--from`, template suffixes, checklist (SeasonSetup does create season record and roster drafts).
- `scripts/gform.ts` / `lib/gform.ts` / `lib/gform-report.ts`: input forms, `GoogleForm.baseURL` parity, data-array layout, check semantics.
- `scripts/checkpoint.ts` reference to `.claude/skills/drafts-change-workflow/references/checkpoints.md` (exists), docs-only paths, CalVer tagging.
- `scripts/test-runner.js` require resolution (matches typecheck.ts), FileManager stub, `loadRepoYAML` refusal of `.tpl`-backed files.
- `tsconfig.json` / `scripts/tsconfig.json` comments; `Library/Scripts/bvr/tests` is gitignored.
- `scripts/update-drafts-types.ts` patches and `airtable-v2.js` path; `scripts/gmail-drafts/Code.gs` deploy notes (Credential prompt exists in `shared/libraries/gmail.js`).
- `scripts/lib/drafts-paths.ts`, `lib/bvr-backup.ts`, `bvr-backup.ts`, `community.ts`, `lib/community.ts`, all `*.test.ts` comments.
- CLAUDE.md Development Commands for sync, watch, debug, test, test:scripts, typecheck, inject, data, yaml2json, clean, checkpoint, bvr:backup, bvr:migrate, gform, community, `DRAFTS_DEST`.

## Counts

- Comments reviewed: about 250 (including ~20 CLAUDE.md command lines)
- Drifted, wrong: 2
- Drifted, stale: 7
