---
name: test-in-drafts
description: How to find out what Drafts actually does, by writing a small probe script and running it inside Drafts with the Eval Draft action. Use this whenever a question depends on Drafts' runtime and `docs/reference/drafts-runtime.md` doesn't answer it (how a Prompt, Draft, editor, CallbackURL, queueAction, workspace or Shortcut behaves), whenever a bug report needs reproducing in Drafts, whenever the simulator's model of Drafts is in doubt, and whenever you are about to write a script draft in Drafts for any reason. Also use it before reaching for a guess about Drafts behaviour, and before running one of the repo's real actions to "see what happens".
---

# Test in Drafts

Drafts is a closed app. Its JavaScript runtime has quirks no type file shows, and the simulator under `scripts/lib/simulator/` only knows what someone has verified. So when a change hangs on how Drafts behaves, find out with a probe instead of guessing. A guess that is wrong turns into code, then tests, then a recording that makes the wrong behaviour look expected. A probe takes a few minutes, and what it teaches goes into `docs/reference/drafts-runtime.md`, so nobody has to ask again.

## Probe with stand-in code, not with the real actions

Running one of the repo's built actions is not a test. There are two reasons:

- **Real actions touch real data.** They write NocoDB records, make Ulysses sheets and Bear notes, text parents, and trash or archive drafts. A probe should change nothing outside its own scratch draft.
- **Bugs hide behind exact sequences.** A bug that needs a particular path through four menus, or a draft in a particular state, is hard to reproduce by running the action. You may never hit it on purpose. A probe builds the condition directly: it calls the method twice, or edits the list after the prompt is made, or queues the action on an unsaved draft.

So write the smallest script that asks the question, using made-up drafts, prompts and data. Requiring a real module is fine when the code under test lives there. On 2026-12-06 a probe loaded `ContentPipeline` to show the real status picker twice. Before doing that, read the method and check it only shows prompts and returns, and writes nothing to a service, a file or a draft. Never run a whole action.

## The procedure

1. **Write the script** in the scratchpad first, and check that it parses with Bun.
   - Wrap each part of the probe in `try/catch` and record failures, so one error doesn't hide the other results.
   - Push each finding onto an array, and make `out.join("\n")` the script's last expression. Eval Draft appends `//-//` and the value of the last expression to the draft. It also overwrites any `draft.content = ...` you set yourself.
   - Require paths resolve from `Library/Scripts/`, as everywhere in this repo. Drafts runs the synced copy, so run `bun run sync` first if the probe needs code that isn't in Drafts yet.
2. **Put it in Drafts tagged `script`.** Use `drafts_create_draft` with `tags: ["script"]`. Start the content with a comment line that names the probe and the date, so the owner can find it in the inbox.
3. **Open the "Beta Scripts" workspace** with `drafts_open_workspace`. That workspace shows the owner's script actions, Eval Draft among them, so the probe is one tap away.
4. **Run it, or hand it over.**
   - **No prompts:** run it yourself with `drafts_run_action` and the action "Eval Draft", then read the draft back with `drafts_get_draft`.
   - **Prompts:** the owner has to tap them, and the MCP call would sit waiting, so ask him to run Eval Draft on it. Before he does, tell him how many prompts will appear, what each one tests, and what to tap. Title each made-up prompt "Probe N of M: <what it tests>". Give each one buttons that record the answer ("Three rows" / "Two rows"), so the result comes back in the output rather than in a description from memory.
   - Never use `alert()`, or anything that calls it. It blocks until someone taps OK and hangs an MCP-driven run.
5. **Record what it taught.**
   - Add each finding to `docs/reference/drafts-runtime.md`, in the section it belongs to, ending "Verified <date> on the Mac with an Eval Draft probe".
   - If the simulator behaves differently, teach it (`scripts/lib/simulator/`) and re-record the flows it changes.
   - If the finding is a pattern code can get wrong, consider a lint rule (the change workflow skill, "When the round fixed a bug, ask whether it can be a lint rule").
6. **Clean up.** Trash the probe draft, and any drafts the probe made, with `drafts_trash`.

Unit tests don't run this way any more. Their fixtures in `Library/Tests/fixtures/` are TypeScript, and sync copies `Library/Tests` without building it, so a probe can't `require` them. Run tests with `bun run test`, and write a probe's stand-ins inline.

## Things that slow a probe down

- Each iCloud `FileManager` call is slow. On 2026-10-21 one `listContents` and two `isDirectory` calls took about 20 seconds, so don't list folders or read many files.
- While a long Eval Draft run is going, the Drafts MCP server can answer "Draft not found" for a draft that exists, and a second run waits behind the first. Wait for the first to finish.
- `drafts_run_action` only ever returns "Ran action". The result is in the draft, not the call.
