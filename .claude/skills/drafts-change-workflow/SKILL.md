---
name: drafts-change-workflow
description: How changes are made in the drafts-scripts repo, from finding existing helpers to committing and checkpointing main. Use this for every code or config change here, however small. That covers new Drafts actions, revisions to existing scripts (query letter, Fastmail, BVR, Content Pipeline), bug fixes, settings YAML or .yaml.tpl edits, tests, and build tooling. Also use it when the user wants to switch to the stable version, roll back, fix something on main, or asks about checkpoints or releases. Load it before writing the first line of code, not after.
---

# Drafts change workflow

Most work in this repo is quick: the user needs a script now, then refines it over a few rounds of real use in Drafts. Work comes in sprints of a week or two, followed by months of quiet. The workflow is built around that. Keep the loop fast, commit each round as soon as its checks pass, and keep `main` as a stable fallback the user can switch to at any moment. The settle rule, not a hand test before committing, keeps unproven code off main.

Readability and modularity drive about 90% of the user's code choices. When in doubt, pick the version that is easier to read and easier to reuse.

The user no longer writes code day to day: agents do the editing, and the user's job is to keep a wide code base at a high level of quality. So judge a tooling or structure change by whether it helps a coding agent: checks that fail at edit time, a reliable answer to "who calls this", types in place of reading several files. A build step or extra indirection costs little, because an agent pays it; missing validation costs a lot. This is why the TypeScript migration, the linter and the simulator were built.

<!-- 2026-12-03, user: "My job now is to make sure the wide base maintains a high level of quality"; the question for each change: "do these changes benefit a coding agent" -->

## At the start of work

Run `bun run checkpoint`. If commits have settled, run `bun run checkpoint promote` without asking, then report it in one line, for example: "Moved main to 2026.10.002 (12 commits from the last sprint)." The settle rule is the judgment the user wants applied. Asking each time adds a question, not safety. A finished sprint usually becomes eligible during the quiet stretch, when nobody is committing, so the start of the next sprint is when to catch it. See [references/checkpoints.md](references/checkpoints.md) for the rule, why it is 3 days, and the two cases where main is held back.

Whenever commits settle, also run the docs review in [references/docs-review.md](references/docs-review.md) and commit it as `📝 Docs updated through <hash>`. Keeping the docs true to the code is routine maintenance, and the pause between sprints is a good time for it. Code here has no comments, so the docs are the only written record of why it works the way it does.

Check the branch. Work normally happens on `dev`. If the user is on `main`, see "Working on main" below.

## 1. Size the change

- **Small (the default):** work directly on `dev`. This covers fixes, tweaks, and refinements to one script. It also covers a new self-contained action, since a new file can't break the actions the user already relies on. Example: "tag generated query letters with `query` or `query_manager`." Don't ask whether to branch for these.
- **Large:** create `feature/<name>` off `dev`. Use a branch when a half-done change could break a production workflow such as attendance: restructuring code in `shared/` or a module's `core/` that several actions depend on, migrations, or anything that needs several test rounds before it is safe for daily use. A feature branch is the experimental layer, and it stays short. It merges at its first working round, not when the feature feels finished. See section 6.

No feature-spec or feature-build pipeline for this repo. Changes are too small and too urgent for it.

### While a feature branch is open

Drafts runs one checkout at a time, so anything left only on a branch disappears from Drafts when the user syncs another branch. That makes the open branch feel like the place for every new idea, but unrelated work belongs on `dev`, so the PR stays about its feature and the new work isn't tied to it.

When the user starts something that doesn't depend on the open branch, say so and handle it this way:

1. Write and test it in the working tree, still on the branch, so `bun run sync` puts it in Drafts next to the branch's code.
2. When the round works, check that it uses nothing that only exists on the branch, then `git switch dev`. The uncommitted change comes along. If the switch refuses because a file differs between the branches, the work depends on the branch: tell the user before going further.
3. Commit and push on `dev`, then `git switch <branch>` and `git merge dev`. Drafts already has this code, so no sync is needed.

Work that does depend on the branch stays on the branch.

## 2. Find what already exists before writing code

This repo has its own helpers for prompts, menus, settings, and messages, and the user expects them to be used. Writing a parallel version is the most common correction. A real example: Claude hand-built a yes/no prompt for Send to Fastmail when `DraftsUI.yesNoPrompt()` already existed.

For anything beyond editing a few lines you have already read, spawn an Explore agent first:

> Task: <what the change needs to do>. In /Users/dewittn/Programing/dewittn/Other/drafts-scripts, find existing code that already does any part of this. Search by each step the change performs (for example: building a slug, adding draft tags, prompting for a choice), not only by the feature's name. Check `src/Scripts/shared/libraries/`, `src/Scripts/vendor/nr.js`, `src/Scripts/modules/*/utils/`, the module being changed, and sibling actions in `src/Actions/<area>/`. For each match, return the function or class, its file:line, and one real call site showing how it is used. Say plainly if nothing fits.

Where things usually live:

| Need | Look at |
|---|---|
| Prompts, menus, yes/no, success and error messages | `shared/libraries/DraftsUI.ts` (`buildMenu`, `yesNoPrompt`, `display*Message`, `settingsCopy`) |
| The open draft, switching workspaces, queueing an action, cancelling or failing a run | `shared/libraries/DraftsRuntime.ts` (`findDraft`, `isOpenDraft`, `loadWorkspace`, `queueAction`, `queueFoundAction`, `cancel`, `fail`, `sleep`) |
| Loading settings, new drafts, templates, tags | `vendor/nr.js` (`loadSettings`, `newDraft`, `fetchTemplate`, `appendTags`) |
| Service APIs | `shared/libraries/` (`nocodb.ts`, `fastmail.ts`, `gmail.ts`, `bear.ts`, `ulysses-v2.ts`, `kutt.ts`, `PushoverAlert.ts`) |
| Pickers built from records, action menus | `shared/libraries/UIUtilities.ts`, `ActionMenu.ts` |
| Text and date helpers | `modules/cp/utils/TextUtilities.ts`, `modules/bvr/utils/BVRUtilities.ts` (`parseDateYMD`, `yearCount`, `ordinal`), `BVR.formatDateYMD()` in `modules/bvr/core/BVR.ts` |
| How a similar action is put together | Sibling files in `src/Actions/<area>/` |
| Test fakes (UI, database, BVR, Ulysses) and the rules a new test follows | `Library/Tests/fixtures/`, listed in `docs/reference/testing.md` |

Whether you use the agent or search yourself, search by what the new code does. Reading the module you're changing shows its own patterns but misses helpers that live elsewhere. For example, a tag change should look for existing tag and slug code (`TextUtilities.convertTitleToSlug()`), not just grep for "query".

If a helper almost fits, extend it and say so, rather than working around it. If you write something new that other scripts could use, put it where the next search would find it (`shared/libraries/` or the module's `utils/`).

### Check who calls what you change

Before changing a method in `modules/` or `shared/`, list its callers and walk through each caller's flow, not just the action the request names. Use both tools, because each misses things the other finds: the `LSP` tool's `findReferences` on the method's definition follows types, so it finds calls made through a differently named variable and skips unrelated methods of the same name, and `grep -rn "methodName(" src/ Library/Tests/` finds calls on values typed `any`, such as test fakes. If the two lists differ, work out why before trusting either. The language server answers before it has finished loading the project: on 2026-12-06 its first answer for `BVR.pinDraft` was the definition alone, and the same question a moment later returned all four callers. So an `LSP` answer with no callers means "ask again and check with grep", never "nothing calls this". When the `LSP` tool is not available (the plugin is per machine), use grep alone. BVR module methods are usually reached through a `Team` wrapper (`Attendance` calls `team.loadPracticePlan()`, which calls `PracticePlan.load()`), so search for the wrapper's name too. Requests describe one path ("show todos when a practice plan loads"), but these methods are shared, and a change built for one caller lands in all of them. This matters most when the change adds a prompt, a message or anything else that interrupts. Look for what the caller does before and after the call, especially `app.queueAction()`, editor changes and pinning.

A real example: the Outstanding Todos pop-up went into `PracticePlan.load()`. Record Attendance also calls that method, right after it queues the Attendance Taken shortcut. A queued action runs only after the script ends, so the pop-up came up before the shortcut. The attendance test missed it because it stubbed out `loadPracticePlan`. When a test stubs a method you are changing, that caller's test can't see your change, so reason through that caller by hand.

<!-- dev-insights: 2026-12-02, drafts-scripts, todos pop-up before the Attendance Taken shortcut (ae2dea7, fixed in 5181b1c) -->

### Look for sibling actions that would benefit

Requests name one action, but the improvement often fits others. Before you build an improvement or feature for one action, list the actions that do the same kind of job: ones that make the same kind of draft (an email, a schedule, a report), read the same source (the calendar, the team email list, NocoDB), or share its last step (send, archive, open). For each, ask whether it would be better with the change. Build it once where they can share it (`shared/`, the module's `core/` or `utils/`), not inline in the one action. Put actions that clearly fit in the same round. List any you aren't sure about in the report and let the user decide.

A real example: Cancel Game's email went through `TeamEmail`, so it got the team email list on To and the staff on CC. The weekly email builds a parent email too, but it got no recipients until the user noticed. `TeamEmail.addresses()` now serves both.

<!-- 2026-12-06, user: "when making improvements or adding features to one action, try to find similar actions that might benefit from the improvement" (To: emails on Cancel Game, missing from the weekly email) -->

## 3. Write it

- **Thin actions.** A file in `src/Actions/` requires its modules, reads settings, calls a module class, and reports the result. Actions stay `.js`; the language server is why (`docs/reference/build-tooling.md`, Type check). When a run hits an error, show one message with `DraftsUI.displayErrorMessage()`, which cancels quietly, and stop; a cancelled prompt stops with no message at all. Logic lives in a class under `src/Scripts/modules/<area>/` or `shared/`, where it can be tested and reused. `src/Actions/nr/send-to-fastmail.js` with `modules/nr/FastmailSender.ts` is a good model.
- **Drafts is the notepad, not the home.** The user treats Drafts as a place to start writing, not to keep it. A post, note or any piece of writing begins in Drafts and always ends up somewhere else, even if that is the trash. So design for one direction: out. In the Content Pipeline a document moves from a draft to its destination and never converts back into a draft, and once it is in the pipeline it has a status and a destination, because those say where it is going and when to send it. A missing one is an error to report, not a blank to fill. BVR is the exception: a few of its scripts keep working drafts, such as the roster. When a change would bring content back into Drafts or keep it there for good, check with the user first.

  <!-- 2026-12-05, user: "it's more like a notepad than an app ... always ends up somewhere, even if the destination is in the trash"; status and destination "dictate WHERE the draft is going and WHEN to send it there" -->
- **A new draft opens once it is made.** An action either changes a draft that exists or makes a new one. When it makes one, open that draft in the editor at the end, so the user lands on what they just made and does not have to go and find it. The exception is a draft made only to hand to another action or app (a list queued for Things Parser, a message body), which the user never edits. This is the user's preference for this code base, not a rule for other projects.

  <!-- 2026-12-06, user: "By default creating a new draft always opens it after it was created"; found when Items to Pack's "Modify first" saved the packing list and left the old draft on screen -->
- **Create and edit stay in step.** When something can be both made and edited (a short link, a game, a season), the create prompt asks for every field the edit prompt can change, with the same labels in the same order. A field the user doesn't always need is optional on create, not left off. When a round adds a field to one, add it to the other. Leave a field off one side when the service doesn't allow it (Kutt can't move a link to another domain) or when another source sets it once and it never changes (a game's date comes from the calendar, so Edit Game can't change it), and say why in the report. Where both prompts come from settings, add a unit test that compares their fields, as `short-links-test.js` does, so the next change can't let them drift. Actions in the same family also end the same way: Shorten, Find and Edit Short Link all insert the link at the cursor, copy it, and say so.

  <!-- 2026-12-06, user: "Create and edit fields should have parity" (Edit Short Link had "Short address", Shorten Link did not) and "the buttons should all work the same: create, search, and edit"; on Edit Game: "the date of a game does not shift and is set by the calendar" -->
- **Fix every misspelling you meet.** The user is a poor speller by his own account, so a misspelled word will not be noticed and will not get reported: if you don't fix it, nobody will. Whenever you read or touch a file, correct misspellings in text the user sees (prompts, messages, settings YAML, templates, docs) and in names in the code (variables, methods, settings keys, file names), renaming every use with it. Check a name's callers with the `LSP` tool and grep first, as for any shared change, and remember that a settings key is also read from YAML and that a recorded flow may contain the old text. Some names can't be changed from the repo, because Drafts or another app finds them by that exact spelling: a Drafts action or action group, a workspace, a tag, a shortcut, a credential (`docs/reference/drafts-runtime.md` lists the names that must match). Leave those as they are and list them in the report as a table (the name in the app now, the correct spelling, what it is), so he can rename each in the app. Once he has, change the code to match in the same round.

  <!-- 2026-12-06, user: "all misspellings should be corrected. I am a terrible speller so those mistakes will go unnoticed. When there is a misspelling that you can't change, like an action, provide me with both the misspelled action and the correct spelling." -->
- **Load the style rules before writing.** Load the `coding-guidelines` skill before the first line of code, so `agentic-docs/coding/style-guide.md` is in context while you write, not only at a later polish step. The rules most often missed here: no `if/else` where a guard clause or a config lookup works, and no comments.
- **No comments.** Small functions with names that say what they do, guard clauses, and descriptive names carry the meaning. Don't write comments above functions or inside them, and don't put comments in the YAML settings either. A comment gets loaded into context as fact, and nothing keeps it true when the code changes. A Drafts runtime quirk goes in `docs/reference/drafts-runtime.md`, and the code gets a name that points at it.
- **Types in the signature, or JSDoc tags while a file is `.js`.** In a `.ts` file, types go in the signature and on the fields the class already declares (`#ui: UIService;`), and a property the code only assigns (`this.names = ...`) is declared with `declare` (`declare names: string[];`). TypeScript ignores JSDoc there, and a plain property declaration becomes a class field that runs (`bun run equivalence` rejects it). In a file that is still `.js`, public methods of classes in `shared/` and `modules/<area>/` that other files call get a JSDoc block with `@param` and `@returns` types and no description line. `bun run typecheck` runs with `checkJs`, so these tags are how the checker learns what a function takes. Without them every parameter is `any`, and a call with the wrong arguments goes unnoticed. Actions, `#private` methods and tests get no JSDoc. Add tags to the files a change touches, not in a sweep. New types can expose errors at call sites: those are real findings, so fix them rather than baselining them. When an existing tag disagrees with the code, fix the tag, since the code is the source of truth. That clears a baselined error, so run `bun run typecheck --update-baseline` and update `docs/reference/typecheck-findings.md`.
- **Config, not constants.** Settings go in `Library/Data/**/*.yaml`, and secrets go in `<name>.yaml.tpl` files. Sync builds each into `.json`, which is what scripts load at runtime, so never edit the generated `.json`. Read settings with `loadSettings("<file>.json")`. A settings file is always complete: a key the code needs is required in its type, and a missing one is a setup mistake for the settings check to report, not a case to default around in code.
- **Require paths are relative to `Library/Scripts/`** from every file, because Drafts runs every script from there. A test in `Library/Tests/unit/cp/` writes `require("../Tests/fixtures/assertions.js")` and `require("modules/cp/utils/TextUtilities.js")`, never `../../fixtures/...` or `../utils/...`.
- **Read code, not docs.** The code is the authority. `docs/reference/drafts-runtime.md` is the one doc to read before editing, because it records Drafts behaviour the code can't show. The other docs are the user's reference: don't load them to learn how the code works, and check anything taken from them against the code.
- **Know the runtime.** Read `docs/reference/drafts-runtime.md` before touching code that updates the open draft, holds state, or switches workspaces. Every run starts from a fresh context, and Drafts writes the global `draft` back to the editor when a script step ends. Both have caused real bugs. Facts the linter enforces appear there as one line naming the rule. The lint message gives the reason and the fix when you break one, so you don't need their full story. That lives in `docs/reference/lint-rules.md`, for when you add or change a rule. When the doc doesn't answer a question about how Drafts behaves, don't guess: probe it with stand-in code, following the `test-in-drafts` skill.
- **Editor actions: design for the next keystroke.** Actions that change text in the editor (CriticMarkup, Bold and Italic, Select Around, Move Lines) get used in the middle of writing. Judge them by what the user can do right after the action runs, not only by whether the text comes out right. Before writing one, work through:
  - **Cursor only, no selection.** Do something useful, usually inserting an empty mark with the cursor inside it. Never do nothing.
  - **Where the cursor and selection land.** Leave them on the text the user will type into or restyle next. Removing bold selects the text that was inside it.
  - **The edges.** Check line ends, list items, headings and the end of the draft. Removing `{--location--}` from `- **Where:** {--location--}` should leave `- **Where:** ` ready to type into.
  - **Repeated presses.** A second run should toggle or move forward predictably, never drift. Move Lines used to select one more line on every press.

  Put these cases in the Drafts test checklist (section 5). These actions have been refined almost entirely by how they feel in use. Claude never uses them, so working through these cases is the closest substitute.

  <!-- dev-insights: 2026-11-25, drafts-scripts, CriticMarkup usability rounds (e3df5d1, d4b2002, 804b207, 053190f) -->
- **New actions:** you can't create the action inside Drafts. Give the user the action name and its whole Script step as one line in a code block, ready to paste. The path is relative to `Library/Scripts/`, so a file in `src/Actions/<area>/` starts with `../Actions/`:

  ```javascript
  require('../Actions/nr/things-format-help.js');
  ```

  Do the same when an existing action is repointed at a new file.

## 4. Verify, then sync

1. `bun run test`. When pure logic changes, add or extend a unit test in `Library/Tests/unit/<area>/` (see `unit/nr/email-draft-test.js`), following the rules in `docs/reference/testing.md`. No test should be reported as "needs Drafts": that means the file stopped at a Drafts global nothing stands in for and never reached its assertions, so give it the fake it lacks.

   It also runs the flow tests in `Library/Tests/flows/`, which replay whole production workflows in the Drafts simulator and compare each run with its recording (`<flow>.events`). A failing flow is how a change to shared code shows its reach, so read its diff before anything else. If the change is intended, re-record with `bun run test --record <flow>` and read the new recording, because a recording of wrong behavior makes the bug the expected result. If it isn't intended, your edit reached a caller you didn't plan for (section 2). When a round adds or changes a production workflow, add or extend its flow (the Drafts simulator section of `docs/reference/build-tooling.md` shows how).

   To see what an action does without writing a test, run it with `bun run drafts <action> --answers <file.json>`. It prints the same events a flow records, and a prompt with no answer stops the run with the entry to add to the file. `bun run drafts --list` shows what can be run (Interactive mode in `build-tooling.md`).
2. `bun run typecheck`. It fails only on errors that aren't in the baseline. Fix new ones. Don't add them to the baseline.
3. `bun run lint`. A hook also lints each file right after you edit it. Fix what it reports the way its message says. Don't disable a rule inline or add new violations to the baseline. The baseline only holds code that broke a rule before the rule existed.
4. When all three pass, run `bun run sync` without asking. It runs the full pipeline every time, which is intended. Don't strip steps to make it faster. If it fails with a 1Password socket error, see the build environment section of `docs/reference/drafts-runtime.md`.

If `bun run watch` is running, it already syncs every save. Mention it before switching branches, because a checkout would immediately sync that branch's code to the user's live library.

## 5. Test in Drafts

Testing in Drafts and holding main (section 6) exist to stop one thing: the user is away from the computer, has to run a task such as taking attendance, and it fails completely with no clear explanation. That happened often when he wrote the code by hand, without the tests the repo has now. They are not there to catch every bug. A small one, like a `_For:` line that is not written back, is fine to meet in use and fix as a 🐛 commit. The aim is that when the tests pass here, the script can be expected to run in Drafts. So the simulator is the test, and the user's time in Drafts goes to what the repo cannot find out.

Only some workflows are mission critical, meaning a failure blocks his work:

- anything with a complex, multistep workflow
- scripts that go through the Content Pipeline
- BVR attendance
- BVR game day
- Morning Pages

Everywhere else a broken script is annoying and blocks nothing. The CriticMarkup actions are the example: a convenience, and not the end of the world if one stops working. So only a mission-critical workflow can justify asking for his run to settle a fact, or holding main.

<!-- 2026-12-06, user: "the point of testing and holding back main isn't to catch all bugs but to prevent something catastrophic from breaking ... A minor hiccup like a _for_ not being handle correctly is fine and can be submitted as a bug fix." 2026-12-07, user: "what I'm trying to prevent is being away from the computer and having to run a task like take attendance and have it completely fail without a clear explaination"; the list above is his, as is "if the tests pass here, we can expect the script to run without issue, and we may already be there." -->

A round is simulator-tested when a flow runs the changed code and relies only on Drafts behavior `drafts-runtime.md` has verified. When no flow reaches the code, add the flow or a unit test (section 4). A missing test is not a reason to ask.

Ask for a run in Drafts only when you can name the fact about Drafts that is still unknown: what Drafts does at one point, which neither `drafts-runtime.md` nor the simulator can say. A flow marks the ones it met with `[not verified in Drafts]`, and `sim.unverified` lists them. With no fact to name, a run settles nothing, and every needless ask makes the one that matters more likely to be waved through. These are not facts:

- **"It should behave as before."** The flows answer that.
- **The action reaches a service or another app.** Sending a text, filling in a form and running a shortcut happen outside Drafts, and the script does not control them. It controls what it sends and what it does with each answer: sent, cancelled, failed, timed out. The recording shows the first, and a flow given that answer shows the second. What Drafts hands back for an answer is a fact, when the runtime doc lacks it.
- **What a message says.** The user is responsible for content. An action that goes out to parents has to run and send, and the wording is his: don't review it, and don't ask him to check it. Spelling is the one exception (section 3), because that help is useful to him.

Settle the fact with a probe when you can, following the `test-in-drafts` skill: a probe with no prompts needs nobody. When it takes the user's taps, ask him if the workflow is mission critical, and say which fact each step settles. For any other action, name the open fact in the report and leave it to use. Either way the run ends as a line in `drafts-runtime.md` and a simulator that knows the fact (`scripts/lib/simulator/`), with the flows it changes re-recorded. Then nobody asks again, and the simulator covers more each time. If it's a pattern in the code, add a lint rule too (section 6).

<!-- 2026-12-06, user, on asks that name the unknown fact and end as a runtime-doc line: "That way the simulator gets better and covers more over time." Found when the four Submit Game Report checks he was asked to run, which also held main, turned out to be sections of its flow already. The service bullet is Claude's reading of his point that the text, the form and the shortcut "all happen outside of drafts". 2026-12-07, user: "I am responsible for content. So an action that goes out to parents just needs to work ... (Spelling is the one exception because that is genuinly helpful to me.)" Leaving an open fact in a non-critical action to use, instead of asking, is Claude's reading of the mission-critical list. -->

Two things still go to the user as a short checklist, because they are taste and only use can judge them: how an editor action feels (cursor, selection, repeated presses; see "Editor actions" in section 3) and how a new prompt or message looks. Give the action to run, on what kind of draft, and what to look at.

Say in the report which one the round got: "simulator-tested", or "needs a Drafts test" with the fact or the checklist. The user can override either way. Neither holds a commit (section 6), and the 3-day settle rule still gives a simulator-tested round real use before it reaches main.

Expect a few rounds. The user often doesn't have the full picture until they use the script, so treat each round's feedback as normal refinement, not failure. Tests, typecheck and lint now answer "does the code work?", so the user's test is mostly about taste: does the workflow feel right. It never holds a commit (section 6).

Testing shows the code runs as expected. It does not have to cover every case. When the same code serves several teams, seasons, or templates, one working run is enough. Don't ask the user to try the others, and don't hold a commit for them, including teams that are out of season. They run the same code, so a failure elsewhere almost always means that team is set up wrong, and the user would rather fix that when it comes up. The same goes for rolling a confirmed change out to the other teams' templates or settings: commit it once its checks pass.

## 6. Commit as soon as the checks pass

Commit and push each round as soon as tests, typecheck and lint pass (section 4), without asking and without waiting for the user to try it in Drafts. Follow the global `commit` skill. Make one commit per round, in the gitmoji style of `git log` (for example "✨ Ask before attaching the signature in Send to Fastmail").

What the user finds when they try it lands as its own commit:

- **A bug the round introduced** is a 🐛 commit (🚑 if urgent). The settle rule holds the original back from main until the fix settles too ([references/checkpoints.md](references/checkpoints.md)), so the gitmoji matters.
- **A change of taste or workflow** (archive the draft instead of leaving it in the inbox, reword a prompt) is an ordinary commit, such as ✨ or 💄. It holds nothing back.

Don't squash, amend or rewrite pushed commits. History is not a concern in this repo.

Hold main for a round only when it changes a mission-critical workflow (section 5) and its test left a Drafts fact open that could stop that workflow from running. Say so in the report, with the fact ("When to hold main" in the checkpoints reference). A round whose flows pass on verified behavior settles like any other, however much the workflow matters. So does an action run rarely and not for months, such as Start New Season: if it breaks when it next runs, it gets fixed then.

<!-- 2026-12-06, user: "I don't think we need to hold main for an action that is run infrequently months from now. If it breaks we fix it then." -->

<!-- dev-insights: 2026-12-03, drafts-scripts, user: "the testing phase is becoming more about taste, rather than trying to assess 'does the code work?'"; holding commits until tested "was more useful with the older code base" -->

- **On dev:** commit and push, with no PR. The global commit skill opens a PR for any branch other than main. Skip that here, because main only moves through checkpoints.
- **On a feature branch:** commit and push each round once its checks pass. As soon as a round is tested (section 5) and the flows of the production workflows pass, run a checkpoint on `dev`, so main holds the newest settled work before the riskiest change lands. Don't hold the merge for commits still settling. Then open a PR into `dev`, merge it with a merge commit, and delete the branch (as with PRs #4 onward). Later refinements and ideas are ordinary commits on `dev`.

### When the round fixed a bug, ask whether it can be a lint rule

A lint rule stops the same bug coming back, and it teaches the next agent at the moment it matters, without adding to what every session has to read. So before you commit a bug fix, ask whether the mistake has a shape a linter can see: a call, a global, a property, a pattern in the code. Today's examples are calling `app.queueAction()` without checking the action, `structuredClone`, and `alert()`.

- **If it can,** add the rule in the same round as the fix, with a message that says what's wrong, why, and what to use instead. Write its full story in `docs/reference/lint-rules.md`: the bug, bad and good examples, exceptions and limits. Then put one line in `docs/reference/drafts-runtime.md` that states the fact and names the rule. If the fact was already there in full, shrink it to that one line.
- **If it can't** (it depends on runtime state, ordering across functions, or what a value means), write or update the full entry in `docs/reference/drafts-runtime.md`, as before. If the simulator could have caught it, make it: teach the simulator the behavior, or add the flow that would have shown it.

Say which one you chose in the report.

<!-- dev-insights: 2026-12-03, drafts-scripts, user: "when a bug fix is filed a skill should examine whether the changes work as a linting rule"; doc split agreed the same day -->

Then run `bun run checkpoint` and promote if anything has settled, as at the start of work. If nothing has settled, give the date the script reports ("these settle on Oct 20"), but don't promise to follow up. A later session won't remember the promise. The start-of-work check in whichever session runs next does the promotion.

Keep the report short: what was committed, how it was tested (simulator or Drafts, section 5), and the checkpoint status. Don't explain the workflow back to the user (why there's no PR, why main didn't move). They wrote these rules.

## Working on main

Main is where the user goes when dev is broken and they need a working script. They also go there before work when a change to a production workflow, such as recording attendance at school, is still in testing and they need the stable version in their pocket. The whole buffer exists for that moment.

1. Stop `bun run watch` if it is running.
2. If dev has uncommitted work, stash it (`git stash push -u -m "<what it is>"`) so it survives the switch, and say so.
3. `git clean -fdX -- Library/Scripts Library/Actions`, then `git switch main`, then `bun run sync`. The clean deletes only the build output. Main may still track those folders, and the switch would leave built files for scripts main lacks behind as untracked files that sync sends to Drafts.
4. Commit a fix on main the same way as on dev, push it, then merge main into dev right away (`git switch dev && git merge main`). This keeps main an ancestor of dev. Otherwise checkpoints can't fast-forward and the fix gets lost.
5. Run `bun run sync` again after switching back to dev (and `git stash pop` if you stashed), so iCloud matches the checkout. It also rebuilds `Library/Scripts` and `Library/Actions`, which the switch back leaves incomplete.

If main itself turns out to be broken, for example a seasonal script that settled months ago but had not run since, fall back further to an earlier checkpoint tag: the same clean, then `git switch --detach <tag>`, then `bun run sync`. `git tag --list '20*' --sort=-creatordate` lists them, newest first. Tags before 2026.10.003 build with Gulp, which was removed on 2026-12-01, so `bun run sync` fails there. Reinstalling it would bring back a pipeline that leaves rendered secrets on disk and pushes stale local team files over iCloud's, so don't fall back past 2026.10.003.

## Delegating

Opus works directly in the repo, including small edits. For long, multi-step work, the user prefers an Opus worker plus a separate review pass on its diff before reporting back. Workers don't see project memory, so give them this skill's path and `docs/reference/drafts-runtime.md` in the prompt.
