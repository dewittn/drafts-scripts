# Build and Tooling

Rules the Bun tooling under `scripts/` follows, and why, starting with every command. BVR migration and backup have their own page, [BVR Team File](bvr-team-file.md#commands). Checkpoints are covered in `.claude/skills/drafts-change-workflow/references/checkpoints.md`.

## Commands

The build runs on Bun (`scripts/build.ts`). `package.json` lists the `bun run` scripts.

- `bun run build` - Build `src/Scripts` and `src/Actions` into `Library/Scripts` and `Library/Actions`, with no push (see build below)
- `bun run sync` - Full pipeline: pull runtime JSON from iCloud, inject secrets, convert YAML to JSON, build `src/`, push `Library/` to iCloud, then delete the rendered `.yaml` files so secrets and contact details do not stay on disk. Always runs every step
- `bun run watch` - Run `sync` once, then rebuild on every change under `src/` and `Library/`
- `bun run debug` - Display sync paths for debugging
- `bun run test [filter] [--record]` - Run the tests in `Library/Tests/unit/` and `Library/Tests/flows/` locally under Bun with a Drafts-style `require()` shim. Covers loading and pure logic, plus whole actions run through the Drafts simulator, whose flow tests compare each run with a recording; `--record` writes those recordings instead (see Test runner, and [Testing](testing.md) for writing tests)
- `bun run test:scripts` - Run the `bun test` suites for the Bun tooling in `scripts/` (`*.test.ts`, such as the BVR team file migration). They are written with `bun:test` and run as Bun modules, while `bun run test` runs only `-test.js` files as Drafts-style scripts, so these live apart from `Library/Tests/`
- `bun run drafts <action> [--draft <file.md|uuid>] [--answers <file.json>] [--replies <file.json>] [--world <name>] [--plain]` - Run one action in the Drafts simulator, in a flow suite fixture world, printing each event as it happens and a summary at the end. In a terminal the output is laid out and colored; `--plain` prints the recording's plain lines instead, and `NO_COLOR=1` keeps the layout without color. Prompts with no answer in the file are asked in the terminal; with no terminal the run stops and prints the answers-file entry to add. `--list` shows the actions and what each world seeds. See Interactive mode under Drafts simulator
- `bun run typecheck` - Type-check the scripts against `types/` (see `scripts/typecheck.ts`). `.js` files are checked loosely and `.ts` files with `strict` (see Type check). Fails only on errors not in `scripts/typecheck-baseline.json`; `--all` shows every error, `--update-baseline` rewrites the baseline after fixing one (also update `docs/reference/typecheck-findings.md`)
- `bun run equivalence [--base <ref>] [files...]` - The gate for a file renamed from `.js` to `.ts` to gain types: its build output must equal the output of the `.js` it replaced, byte for byte. Compares the `.ts` files under `src/Scripts`, `src/Actions` and `Library/Tests` converted since the base, `HEAD` by default (see Equivalence gate)
- `bun run lint` - Lint the `.js` and `.ts` files in `src/Scripts`, `src/Actions` and `Library/Tests` with the project rules in [Lint Rules](lint-rules.md). Fails only on violations not in `eslint-suppressions.json`; `bun run lint --prune-suppressions` drops baselined violations that no longer occur, after fixing one
- `bun run inject [--force]` - Render `<name>.yaml.tpl` files to `<name>.yaml` with the 1Password CLI. Skips templates whose content has not changed since the last render and whose `.json` is still exactly what that render produced (both tracked by hash in `.build/inject-manifest.json`); `--force` renders all, e.g. after rotating a secret
- `bun run data` - Copy runtime JSON from iCloud to local Library: only `.json` with no source in the repo (records, practice plans, team files, recent records). JSON built from a `.yaml` or `.yaml.tpl`, and committed JSON, is never pulled, so a stale iCloud copy cannot replace it
- `bun run yaml2json` - Convert YAML config files to JSON (runs automatically during sync)
- `bun run clean` - Delete the `.yaml` files rendered from `.yaml.tpl` files (`sync` already does this as its last step)
- `bun run claude` - Run `clean`, then start Claude Code, so a session never opens with rendered secrets on disk
- `bun scripts/build.ts push` - Run only the push step: build `src/`, then rsync `Library/` to iCloud with `--delete`, never sending `.tpl`, `.yaml`, `Library/Data/bvr/teams/`, `formLinks.json` or `Library/Data/bvr/tests/`. Has no `package.json` script
- `bun scripts/update-drafts-types.ts [path/to/drafts.d.ts]` - Refresh `types/drafts.d.ts` from upstream main and re-apply the project's patches; with a path, patch that local copy instead of downloading (see `types/README.md`)
- `bun run checkpoint [promote]` - Report which dev commits have settled enough to move to main; `promote` fast-forwards main and tags it (see the `drafts-change-workflow` skill)
- `bun run bvr:backup` - Copy every `.json` under the Drafts `Library/Data/bvr/` to `~/Backups/drafts-bvr/<YYYY-MM-DD_HHMMSS>/` and print the folder. Plain copy, contents never printed. `BVR_BACKUP_DIR` changes the backup root; `DRAFTS_DEST` changes the source
- `bun run bvr:migrate [--dry-run]` - Back up, then fold `records.json` and `practicePlans.json` into one `Library/Data/bvr/teams/<teamID>.json` per team in the Drafts folder. Never changes the old files; safe to re-run. `--verify` compares the two sides; `--reverse --out <dir>` rebuilds the old files for `main` into `<dir>`. See `docs/reference/bvr-team-file.md`
- `bun run new-team <id> --name "..." --abbr ABBR --sport <sport> --level ms|us --season fall|winter|spring --start YYYY-MM-DD [--calendar <name>] [--from <team-id>] [--max-score N --selected-score N] [--dry-run]` - Scaffold a BVR team: appends it to `teams.yaml` (and a new sport to `sports.yaml`) as text, copies the `--from` team's practice plan and game-day templates with its names swapped, and prints the manual checklist. `--root <dir>` runs it against a copy of the repo
- `bun run gform <url-or-file> [--check <form-name>]` - Print a Google Form's questions by page (title, type, `entry.<id>`, required, options, branching), its direct-submit `pageHistory`, and a `fields:` snippet for `bvr/forms.yaml`. Takes any form link, or a saved `.html` copy of the page for forms that need a sign-in (the fetch cannot log in). `--check <form-name>` compares that `forms.yaml` entry with the form and exits non-zero when an entry ID is missing or an option is not offered; run it each season. Only GETs the `viewform` page, never submits
- `bun run community` - Build the shareable versions of actions in `community/<name>/` into single scripts with their `require()` lines inlined, for posting to the Drafts Directory. See `community/README.md`

`DRAFTS_DEST=/some/scratch/dir bun run sync` sends the pipeline to a scratch folder instead of iCloud. Use it to try build changes without touching the live Drafts library.

## Sync pipeline

`scripts/build.ts` runs these tasks. `bun scripts/build.ts <task>` runs any one of them. `sync` (also the default) runs them all, in this order:

1. **data** pulls runtime `.json` from iCloud.
2. **inject** renders `<name>.yaml.tpl` to `<name>.yaml` with `op inject`.
3. **yaml2json** converts every `.yaml` under `Library/Data/` to `.json`.
4. **push** builds `src/` into `Library/`, then sends `Library/` to iCloud.
5. **clean** deletes the rendered `.yaml` files.

`sync` always runs every step, even when only a script changed. An earlier attempt cut it to the push alone to save time; Drafts then had missing JSON files and failed at run time. Reliability over speed.

The order matters. `data` pulls `.json` from iCloud, so it runs before yaml2json, and generated files win over pulled copies. `clean` runs last, so the rendered `.yaml` exists for yaml2json but not afterwards. It runs even when an earlier step fails, so rendered secrets never stay on disk after a failed sync.

The point of clean is keeping the phone numbers and email addresses rendered from 1Password out of Claude Code's reach, not disk hygiene for its own sake. The rendered `.json` under `Library/Data/` holds the same details and has to stay, because push sends it and Drafts reads it. `.claude/settings.json` denies `Read` on the rendered `.yaml` names, on every `.json` under `Library/Data/`, and on the Drafts iCloud `Library/Data` folder. A `Read` deny does not stop `cat` in Bash, so deleting the `.yaml` is the stronger guard for it, and the deny rules guard the `.json`. Keeping contact details in `staff.yaml.tpl` alone keeps that exposure to one rendered file.

Commands run without a shell, so glob characters in rsync arguments (`--exclude=*`) stay literal and need no quoting.

### data

The rsync filter needs its final `--exclude=*`. Without it, every file type not otherwise excluded (`.mustache`, for example) is pulled back over local edits. Built and committed `.json` are excluded before the include rules, because rsync uses the first rule that matches.

### inject

The rendered `.yaml` exists only between inject and clean, so inject cannot compare file times to decide what is current. `.build/inject-manifest.json` records, per template, a hash of the template and a hash of the `.json` it produced. A template is rendered again when either differs, so a `.json` pulled from iCloud or replaced by hand never stands in for a render. Old manifest entries (a bare template hash) count as having no recorded output and render once more. `--force` renders every template.

### yaml2json

It writes two-space JSON with no trailing newline, the same as the old Gulp build. The conversion itself is in `scripts/lib/yaml-data.ts`.

js-yaml 4 follows the YAML 1.2 core schema, where only `true` and `false` are booleans. So the bare `yes` and `no` values in `bvr/ui.yaml` are the strings the code expects. They need no quotes; only a YAML 1.1 parser, such as js-yaml 3, would read them as booleans.

A file that fails to convert stops the sync before push, so Drafts never gets new code with stale settings. Every other file still converts, and the error lists each failed file with the reason and line. It leaves out js-yaml's code snippet, because a rendered `.yaml` holds secrets. The failed file keeps its previous `.json`. In `watch`, the same failure skips that rebuild's push and the watcher keeps running.

### build

`src/Scripts` and `src/Actions` are the source. The build mirrors them into `Library/Scripts` and `Library/Actions`, which git ignores and nobody edits. The logic is in `scripts/lib/source-tree.ts`. push runs it first, so nothing that pushes can send a stale tree, and `bun run build` runs it alone.

- A `.ts` file is transpiled with `Bun.Transpiler` (loader `ts`, target `browser`) to a `.js` at the same path. It removes the types and nothing else: `require()` calls, `typeof X == "undefined"` guards, `#private` fields and `static` properties come through as written, and no module wrapper is added. Bun's own formatting applies (`new Map()` becomes `new Map`). Target `browser` matters: target `bun` rewrites `typeof X == "undefined"` as `typeof X > "u"`.
- Every other file, `.js` and `vendor/` included, is copied byte for byte with its permissions. Everything in `src/Scripts` outside `vendor/` is `.ts`, and the actions in `src/Actions` are `.js`, so the scripts are transpiled and the actions are copied.
- `.d.ts` files and `.DS_Store` are not built.
- `x.ts` and `x.js` side by side is an error naming both, raised before anything is written.
- An output with no source is deleted, with any folder it leaves empty, so a renamed or removed script does not linger in Drafts. A `.DS_Store` in the output is left alone.
- A file is written only when its bytes or permissions differ, so a build with nothing new writes nothing.
- `require()` paths do not change. Drafts resolves them from `Library/Scripts/`, and a `.ts` source still builds the `x.js` the path names.

Tooling never reads the build output. The test runner, the simulator, `bun run drafts`, `bun run typecheck`, `bun run lint` and `bun run community` resolve a Drafts require path through `resolveDraftsRequire()`: `Scripts/` and `Actions/` from `src/`, anything else (`../Tests/...`) from `Library/`, and `x.ts` when `x.js` is asked for and only the `.ts` exists. They load a `.ts` through the same transpiler as the build.

### push

`rsync -crRv --progress --delete`, with the options the old Gulp build used. There is no `-t`, so unchanged files are detected by checksum, not modification time.

push never sends `*.tpl`, `*.yaml`, `.DS_Store`, `Library/Data/bvr/teams/`, `Library/Data/bvr/formLinks.json` or `Library/Data/bvr/tests/`. Team files, `formLinks.json` and Submit Game Report Test's test games are runtime data written in iCloud: team files by Drafts and by `bvr:migrate`, the other two by Drafts only. The local copies exist only because `data` pulls them, and they can be older than iCloud's. Excluded paths are also safe from `--delete`. The teams folder matches `teamFilesDir` in `Library/Data/bvr/settings.yaml.tpl`.

`bun scripts/build.ts push` runs push alone. It has no `package.json` script.

## Watch

`bun run watch` runs `sync` once, then rebuilds on changes under `src/` and `Library/`.

The watcher is the build script's own long-running `fs.watch`, because Bun's watch modes do not fit (checked on Bun 1.4.2): `Bun.build()` ignores its `watch` option, `bun build --no-bundle --watch` never rebuilds, and `bun --watch run` restarts the whole script, sync included, on every save.

- It skips dotfiles, `Library/Scripts` and `Library/Actions` (the build writes them, so watching them would retrigger it), and under `Data/` every `.json` and every `.yaml` rendered from a `.yaml.tpl`, because rebuilds write and delete those themselves.
- A changed file under `src/` builds its one output and copies it. A removed file or folder, or a new folder, runs the whole build and then the full push, whose `--delete` removes what went. When the build changes nothing (an editor's temp file, a save with the same bytes) nothing is pushed.
- `fs.watch` reports several events per save, so the watcher acts once a path has been quiet for 100 ms.
- Rebuilds are serialized, so a burst of saves cannot interleave `op inject` with yaml2json or run two rsyncs at once.
- Every rebuild that pushes pulls runtime `.json` from iCloud first, as `sync` does. Otherwise a `records.json` Drafts wrote since the last pull would be overwritten by the older local copy.
- The watcher tracks the files it has seen. A path that vanishes without ever being known (an editor's temp file during an atomic save) is not a deletion. Removals reach iCloud only through push's `--delete`.

## Type definitions

`scripts/update-drafts-types.ts` refreshes `types/drafts.d.ts` and applies one idempotent patch (see `types/README.md`): it rewrites one-element tuples `[T]` to `T[]` in type positions only.

- `bun scripts/update-drafts-types.ts` downloads upstream main.
- `bun scripts/update-drafts-types.ts <path/to/drafts.d.ts>` patches a local copy instead.

## Type check

`scripts/typecheck.ts` works around what plain `tsc` cannot model about Drafts loading. [Type Check Findings](typecheck-findings.md#fixed-in-the-definitions) explains the CommonJS rewrite and per-run scope. Details that page does not cover:

- The rewrite is in memory and keeps lengths: `require(` becomes `Require(` and `module.exports` becomes `module.Exports` (both declared in `types/checker-shim.d.ts`), so line and column numbers match the file.
- It checks `src/Scripts`, `src/Actions` and `Library/Tests` (`tsconfig.json`). `.ts` files get the same rewrite and are checked as classic scripts sharing one global scope, like the `.js`. TypeScript ignores JSDoc types in a `.ts` file, so a file's types move into the code when it is renamed.
- Strictness is per file kind. `tsconfig.json` has `strict: false`, and every `.js` file is reported from that loose check, as before. A `.ts` file under those folders, `.d.ts` included, is reported from a second program over the same files with `strict: true` (an action or test entry that is `.ts` gets a strict program of its own). One TypeScript program cannot mix strictness, so each pass reports only its own files.
- Type declarations for project code live beside it as `.d.ts` files in `src/` (`shared/core/services.d.ts` for the service container and the shared services, `modules/cp/cp.d.ts` for the Content Pipeline, `modules/bvr/bvr.d.ts` for BVR's settings, teams, UI sections, season and game records and the `{ bvr, team, tmplSettings }` dependencies, and `modules/nr/nr.d.ts` for the `nr-settings.yaml` sections and the shapes the nr classes pass around). The build skips them, every program loads them, and the require check ignores them, because a type name has no runtime effect.
- Library files are checked in one program, and each action or test in its own program with only what it transitively requires.
- Require check: "Cannot find name" errors (TS2304, TS2552) in library files within an action's program are reported once per file and position, naming the first action by path. The action is not part of the baseline key. Load order is not checked.
- Third-party files in `src/Scripts/vendor/` are excluded from checking but still loaded, so the globals they define (`CryptoJS`, ...) resolve. `vendor/nr.js` is the owner's own code: `tsconfig.json` lists it in `files`, which overrides the `vendor` exclude, so it is checked like any library file. A vendor `.js` file not in the config's file list counts as third-party.
- A baseline entry matches on file, error code, message and the trimmed source line. Edits elsewhere in a file keep it valid; editing the offending line does not.
- The Bun tooling under `scripts/` uses its own strict `scripts/tsconfig.json` and is never baselined.

The actions in `src/Actions/` stay `.js` (decided 2026-12-05); write a new action as `.js` too. Every tool handles a `.ts` action, but typing them buys little: `bun run typecheck` already checks the `.js` actions against the typed classes, and `strict` on all of them found only implicit `any` on local helpers. The language server decides it. Renamed to `.ts`, the actions become scripts in one global scope, so the top-level names they share (`const team`) clash, and a `const draft` in one action retypes the global `draft` for every file. Kept `.js`, an action that calls `require()` is a module to the server, so nothing clashes and its calls still show up in references. A type-only `export type {};` line in each `.ts` action would avoid the clashes, but it tells the checker an action is a module when Drafts runs it as a classic script, and a new action without the line would bring the clashes back. The tests stay `.js` for the same reason ([Testing](testing.md)).

### Settings sources

The settings the scripts load at run time are JSON built from tracked sources, so the check reads the sources. `scripts/lib/settings-check.ts` lists each source with the declared type it must satisfy: the `.yaml` and `.yaml.tpl` files under `Library/Data/cp` and `Library/Data/bvr` (every level in `bvr/levels/`), `nr-settings.yaml` (as `NRSettings`), and the Content Pipeline simulator settings in `Library/Tests/fixtures/cp/sim/settings.json`. The nr simulator fixture, `Library/Tests/fixtures/nr/sim/nr-settings.json`, holds only the keys the flows read and is not checked.

- `scripts/typecheck.ts` converts each source with `yamlToJSON()` from `scripts/lib/yaml-data.ts`, the same function the build's yaml2json writes each `.json` with, so the checker sees the shape Drafts loads. The only difference is the input: a `.yaml.tpl` is converted as written, with its `op://` strings, instead of the injected `.yaml`. The result goes into an in-memory file `void (<that JSON> satisfies <Type>);` in the strict program. Nothing is written to disk. The simulator fixture is already JSON and is read the way the simulator reads it. `satisfies` checks the values as literals, so a menu step name, a `docIDType` or a team `level` outside its union is reported, as are unknown keys and missing required ones.
- A finding reads `<source>: <property path>: <message>`, for example `Library/Data/cp/ui.yaml: welcome.menuSettings.menuItems[5]: ...`. It is baselined like any error, keyed on source, code, path and message, so a baselined finding is listed by path in `typecheck-baseline.json`.
- A `.yaml.tpl` is read as written. Its secrets are `op://` reference strings, which the types expect as strings. `op inject` pastes the value in place of the reference, so a value YAML would read as a number must be quoted in the `.tpl`: the phone numbers in `bvr/staff.yaml.tpl` are written `cell: "{{ op://BVR/AG/cell }}"`, and an all-digit or `+1` number then stays a string. A value containing `"` or `\` would break the quoted YAML; phone numbers and email addresses have neither.
- Never add a rendered `.yaml` (one with a `.yaml.tpl` beside it), any `.json` under `Library/Data/`, or the team files under `Library/Data/bvr/teams/`; `scripts/lib/settings-check.test.ts` fails if a source is a rendered twin or JSON under `Library/Data`.
- TypeScript reports one unknown key per object. Removing it shows the next, so a source can surface new findings as old ones are fixed.
- Where the code fills a value before use, the source type says so: `CPSettingsSource` is `CPSettings` without the `menuItems` that `StatusManager.updateStatus()` builds for `updateStatusOfDoc`.
- The casts where settings are loaded are checked through their sources: `new Settings(...) as CPSettingsFile` in `ContentPipeline` (against `CPSettingsSource`), `as BVRSettingsFile` and `as FormsFile` in `BVR`, `as TeamsSettingsFile` in `Team`, `as SportsFile` in `Sport`, `as StaffFile` in `Staff`, and `as DestinationsFile` in `Destinations`. The casts over runtime data, which has no source, are not: `as RecentRecordsFile` in `RecentRecords`, and `as TeamFile` and `as FormLinksFile` in `TeamFileStore` and `FormLinkStore`, which validate the file as they load it instead.

## Lint

`bun run lint` runs ESLint under Bun (`bun --bun eslint`). `eslint.config.ts` re-exports `scripts/lib/lint-config.ts`, and Bun loads the TypeScript config natively. [Lint Rules](lint-rules.md) covers each rule and how to add one. Details it does not cover:

- The baseline is ESLint's bulk suppressions file, `eslint-suppressions.json`. It counts violations per file and rule, not per line, so it holds no source text and survives edits anywhere in the file.
- A baselined violation that no longer occurs fails the run, unlike typecheck, which only prints a note. `bun run lint --prune-suppressions` updates the file.
- `scripts/lint-hook.ts` is the `PostToolUse` hook in `.claude/settings.json`. It lints the one edited file through ESLint's Node API with `applySuppressions`, in about 50 ms, and ignores stale suppressions.
- `ignoredFiles` in `scripts/lib/lint-config.ts` skips the third-party files in `src/Scripts/vendor/` but not `vendor/nr.js`, the owner's own helpers. The pattern is `src/Scripts/vendor/*` with `!src/Scripts/vendor/nr.js`: ESLint cannot un-ignore a file inside an ignored folder, so `vendor/` itself or `vendor/**` would hide `nr.js` too. The hook leaves the choice to that list.
- The lint scripts are tooling, so `bun run typecheck` checks them with `scripts/tsconfig.json`.
- `.ts` files are parsed by `@typescript-eslint/parser` as scripts (`sourceType: "script"`), and every project rule applies to them as to `.js`. A rule's `allowedIn` file keeps its exemption when it is renamed to `.ts`. `scripts/lib/lint-rules.test.ts` proves both. The hook lints `.ts` edits too.

## Equivalence gate

A file that moves from `.js` to `.ts` to gain types must not change what Drafts runs. `bun run equivalence` (`scripts/equivalence.ts`, logic in `scripts/lib/equivalence.ts`) transpiles the old `.js` from git and the new `.ts` with the build's own `transpileScript()` and compares the results byte for byte, so Bun's reformatting, the dropped JSDoc and the dropped types cancel out. It reports the first differing line of each file that fails and exits non-zero.

- It compares only files converted since the base: a `.ts` whose `.js` is at the base and which is not there itself. The base is `--base <ref>`, or `HEAD` by default, so a plain run checks the conversions in the working tree and nothing else. A file converted in an earlier commit is not compared again, so a later round that changes its behavior on purpose does not trip the gate.
- Run it before committing a conversion, and keep behavior changes out of that round: the gate holds only while the rename adds nothing but types. To check a conversion that is already committed, pass the commit before it: `bun run equivalence --base <commit>^` (the stage 2 conversion of `BVR` and `Team`: `--base 2cd0a4c`). An older base also reaches files changed on purpose since, and reports them.
- A `.js` path given on the command line is compared with the same path at the base. That checks JSDoc-only edits to files that stay `.js` (a `/** @type {X} */ (value)` cast included): `git diff --name-only -- '*.js' | grep ^src/ | xargs bun scripts/equivalence.ts`.
- TypeScript that emits code fails it, as `scripts/lib/equivalence.test.ts` shows. A class property needs `declare` (`declare names: string[];`), because a plain `names: string[];` becomes a class field that runs. No `enum`, parameter properties, or namespaces with values. Type annotations, `interface`, `type`, overload signatures, `implements`, `declare` fields and `as` all vanish.

## Test runner

`scripts/test-runner.js` runs `bun run test`. It runs `Library/Tests/unit/` and `Library/Tests/flows/`.

- Each test file runs in its own fresh context, so globals cannot leak between tests.
- The only Drafts stub is a read-only `FileManager` over the local `Library/`. Writes are refused, so a test that needs them reports "needs Drafts" instead of passing. Any other Drafts global used without a stub also gives "needs Drafts", not a failure.
- `loadRepoYAML(path)` parses a committed `Library/Data` YAML file as yaml2json would. It refuses a `.yaml` that has a `.yaml.tpl` beside it, because that file holds secrets.
- Each context loads Date.js as a simulated run does, so a unit test sees Drafts' `Date`, its `Date.parse()` included. The clock is the real one.
- Require paths resolve relative to `Library/Scripts/`, read from `src/` (see build above), falling back to the requiring file's folder for older tests. `typecheck.ts` resolves the same way.
- Contexts and `require` come from `scripts/lib/simulator/script-loader.ts`, which the Drafts simulator uses too, so both load scripts the same way.
- Every test also gets `DraftsSimulator` and `assertRecordedFlow` (below). Their types are in `types/test-runner.d.ts`.

In `bun run test:scripts`, loading `TeamFileStore.ts` needs `CloudFS.ts` loaded first, both transpiled with `transpileScript()`, because `validate` uses `DataFile.isObject`.

### Drafts simulator

The simulator runs real action files from `src/Actions/` under `bun run test`, standing in for the Drafts globals, and records what Drafts would show in an event log. It does not render anything. Its job, in the owner's words of 2026-12-03, is to make sure nothing obvious breaks when code changes, above all shared code, by showing which workflows a change reaches. It is not meant to catch everything: some Drafts quirks only show up in real runs.

It lives in `scripts/lib/simulator/`, not under `Library/Tests/`. Tests run inside a vm context with no file or vm access, and every action run needs a fresh context of its own, so the simulator has to sit on the Bun side. The test runner passes it into each test as the global `DraftsSimulator`, and `bun run drafts` (Interactive mode, below) imports it directly. Its own behavior is tested by the `*.test.ts` files beside it in `bun run test:scripts`, which share scratch actions through `test-kit.ts`.

| File | What it holds |
|---|---|
| `simulation.ts` | `Simulation`: the Drafts state that lasts across runs, runs, the queue, error reports |
| `drafts-globals.ts` | The globals each run gets: `app`, `context`, `device`, `alert`, `Action`, `ActionGroup`, `Workspace`, `Prompt`, `console`, and the platform table |
| `services.ts` | Outside services: `HTTP`, `AnthropicAI`, `CallbackURL` and `Credential`, answered from `replies` |
| `outside-apps.ts` | Sends that hand off to another app: `Mail`, `Message` and `Shortcut`. Mail and texts are sent unless `replies` says otherwise; a shortcut is answered from `replies.callbacks` |
| `calendar.ts` | `Calendar` and its events, from `calendars` |
| `mustache.ts`, `template-tags.ts`, `strftime.ts` | `MustacheTemplate` and the `GitHubMarkdown` stand-in, the `[[tag]]` filling behind `draft.processTemplate()`, and the date formats `[[date\|...]]` takes |
| `draft-store.ts`, `editor.ts` | Drafts in memory, the per-run `Draft` class, `editor` |
| `prompt.ts` | `Prompt`, and `AnswerScript`, which takes each answer from the scripted answers, then from a `terminal` if there is one |
| `answer-check.ts`, `answer-help.ts` | Checking an answer against its prompt (shared by scripted and terminal answers), date text in answers, and the description and suggested answers-file entry a missing answer prints |
| `fixture-context.ts` | The context the test runner and `bun run drafts` load fixture builders and tests in: the read-only `FileManager`, `loadRepoYAML()` and Date.js, so unit tests see Drafts' `Date` |
| `file-store.ts` | An in-memory `FileManager` |
| `clock.ts` | The simulated clock, the `Date` each run sees, recognising a busy-wait and logging it as `sleep`, and `adjustDate()` |
| `datejs.ts` | Loads the Date.js build Drafts bundles (`build/date.js` and `build/extras.js` from the `datejs-coolite` package) into each run and into the test runner's context, as Drafts does. `datejs-in-drafts-2026-12-07.json` beside it holds the Date.js members a probe found in Drafts, which `datejs.test.ts` compares with the simulator's |
| `event-log.ts` | The event log, and `strict()`, which turns a missing member into an error |
| `transcript.ts` | The event lines with their details indented under them, the form flow recordings take |
| `recorded-flow.ts` | `assertRecordedFlow`: compares a run with its recording, or writes it under `--record` |
| `action-registry.ts` | Drafts action names and what runs for each |
| `script-loader.ts` | Fresh contexts and `require`, shared with the test runner |

**A test using it.** `Library/Tests/flows/bvr/attendance-flow-test.js` is the example. `Library/Tests/fixtures/bvr-sim.ts` builds a BVR simulation from the fixtures in `Library/Tests/fixtures/bvr/sim/`.

```javascript
const sim = new DraftsSimulator({
  now: new Date(2026, 9, 14, 15, 0),
  files: { "/Library/Data/bvr/settings.json": { workspace: "BVR" }, "/Library/Data/bvr/ui.json": loadRepoYAML("bvr/ui.yaml") },
  drafts: [{ uuid: "ROSTER", content: "# Attendance", tags: ["bvr/fixture/us"] }],
  answers: { "Attendance Form Submitted?": "yes", "Unexcused Absences": { button: "fill", fields: { unexcused: ["Jordan Lee"] } } },
});
sim.run("Record Attendance", "ROSTER");
test.assertLines(sim.events, ["run: Record Attendance", "..."], "the steps in order");
```

- **Seeding.** `files` maps a Drafts path to a value: strings are stored as they are, anything else as JSON. Actions can only read these files, never the real `Library/Data`. `drafts` (or `addDraft()`) seeds drafts, created a day before the clock starts unless `createdAt` says otherwise. Load settings with `loadRepoYAML()` and keep anything with secrets or contact details in fixtures. `workspaces` lists the saved workspaces by name (`["BVR"]`). `Workspace.find()` returns `undefined` for any other name, as Drafts does. `calendars` maps a calendar name to its events (`{ title, notes, startDate, endDate, isAllDay }`, dates as local `"2026-10-12T15:30:00"` strings so a run does not depend on the time zone). `credentials` sets the values a `Credential` returns, by credential name and key (`{ NocoDB: { baseID: "SIM-BASE" } }`); any other key returns `SIM-<key>`. `clipboard` sets what is on the clipboard when the simulation starts. `actionGroups` maps an action group's name to its action names (`{ "Link Actions": ["Markdown Link"] }`); each name should be in the action registry or `actions`, so a queued one can run.
- **Replies.** Outside services answer from `replies: { http: [...], callbacks: [...] }`, never the network. An HTTP reply matches on `method` (default GET) and on `url` as a prefix of the full URL, query included, or on `pattern`, a regular expression. It gives `status` (default 200) and `body`, which becomes `responseText` and, when it is JSON, `responseData`. A callback reply matches the same way on the callback's URL and gives `status` (default `success`) and `response` (`callbackResponse`). Each reply answers once, in order, unless it has `repeat: true`. A request or callback with no reply fails the run with its method and URL, like an unanswered prompt. Each one is an event (`http: POST https://...`, `callback: ulysses://x-callback-url/...`) with the request body or callback parameters in the transcript. Headers never appear, and credentials are fake anyway. `Shortcut.run()` is answered from `callbacks` too, matched on `shortcuts://x-callback-url/run-shortcut?name=<name>` (with `&input=text&text=<text>` when it has text), and a reply's `cancel`, `error` or `timeout` becomes the shortcut's `cancelled`, `error` or `timeout` status. A `timeout` reply moves the clock on two minutes and leaves the response empty, as Drafts does when a shortcut has not returned after 120 seconds. `Mail` and `Message` sends need no reply: each is `sent`. To make one fail, as when someone cancels the Mail or Messages window, give `replies.mail` or `replies.messages` entries `{ to, status }`, where `status` is one Drafts gives (`userCancelled`, `mailUnavailable`, ...) and `to`, optional, picks the send that has that recipient. Each answers once, in order, unless it has `repeat: true`, and a status Drafts never gives fails the simulation before it runs. The replies in `Library/Tests/fixtures/*/sim/replies/` are hand-written from the shape the code reads (the client in `shared/libraries/`, checked against the service's documented response), not recordings of real calls.
- **Answers.** Keyed by prompt title. A string presses the button with that value or title. An object can give `button`, `fields` and `cancel: true`. A list answers each showing in turn. Field values take the form the script reads back: a picker gets a list of row indexes, one per column (`{ score: [4, 8] }`), a date picker gets a `Date` or local date text (`"2026-10-21"`, `"2026-10-21T15:30"`), and a select gets a list of its values. A date picker in `date` mode takes only a day (`"2026-10-21"`): the script reads back that day at the picker's starting time of day, as in Drafts, and an answer that carries another time fails. A `terminal` option answers what the script does not (see Interactive mode). A prompt with no answer and no terminal fails with the prompt's fields and buttons and the answers entry to add. An answer naming a button or field the prompt lacks, a field value in the wrong form (picker values instead of indexes, an empty date picker, a select value it does not offer), and cancelling a prompt that cannot be cancelled fail the run with the prompt's name. They fail even when the action catches the error.
- **Runs.** `run(name, uuid)` loads the draft into the editor, as when the user runs an action from it, then runs the action and everything it queues. It returns the event lines.
- **Results.** `events` is the readable log (`run: Record Attendance`, `prompt: Outstanding Todos`, `queue: Load Practice Plan`, `script end: Record Attendance`, `leave Drafts: Shortcuts (Shortcut: Attendance Taken)`, `return to Drafts`, `message(success): ...`, `editor: load <title>`, `url: ...`, `clipboard: ...`, `file: write <path>`, `sleep: 1s`, `workspace: BVR`, `write back: <title> (...)`, `mail: to <addresses> (sent)`, `text message: to <numbers> (userCancelled)`, `shortcut: <name> (...)`). An event for Drafts behavior the runtime doc has not verified ends with `[not verified in Drafts]`, and `unverified` lists those events, so a test or report can say what still needs a run in the app. `entries` holds the same events with details: a prompt's message, buttons and fields, a queued action's draft, a request's body, a mail's CC, BCC, subject and body, a text's body, and a shortcut's input. `transcript` is the event lines with those details indented under them (a prompt's message, fields and buttons, a queued action's draft title, a request's body or a callback's parameters as YAML, a send's fields as `label: value`). Values under keys that look like credentials (`secret`, `token`, `api_key`, `apiKey`, `password`, ...) show as `(hidden)`. `findDraft()`, `editor`, `workspace`, `clipboard`, `readFile()`, `now` and `actionLog` (console output) show the state afterwards. `TestAssertions.assertLines()` compares two lists of lines and prints a diff when they differ.
- **Errors.** A run fails with a plain `Error` that ends with the events so far, so the test fails and is never reported as "needs Drafts". A global the simulator lacks gets its name in the message, and so does a missing member of a simulated global (`app.displayHUD is not simulated`). Add what is missing to `drafts-globals.ts`, or to a module of its own (as `services.ts`) when it is more than a few lines.

**Flow suite.** A recorded run of each production workflow, so a change to shared code shows every flow it changes. Flow tests live in `Library/Tests/flows/<area>/<flow>-flow-test.js` and build their simulation from a fixture builder in `Library/Tests/fixtures/` (`bvr-sim.ts`, `cp-sim.ts`) with data in `Library/Tests/fixtures/<area>/sim/`. Each test calls `assertRecordedFlow(test, "<area>/<flow>", sim)`, which compares `sim.transcript` line for line with `Library/Tests/flows/<area>/<flow>.events` and prints a diff when they differ. A missing recording fails and says to record it. `bun run test --record [filter]` writes the recordings of the matched tests instead of comparing. Writing happens on the Bun side, because tests can only read files. Read a new or changed recording against the code and the runtime doc before committing it: a recording of wrong behavior keeps the bug. Each flow test also asserts what matters beyond the recording, such as what was saved, opened or sent.

| Flow | Test | What it covers |
|---|---|---|
| Record Attendance, then the Attendance Taken shortcut and Load Practice Plan | `flows/bvr/attendance-flow-test.js` | Event order, the todos pop-up last, the draft marked submitted. Also a roster not marked as taken: No or cancel at Submit Attendance stops with the roster pinned and unchanged, Yes goes on to the form and marks it recorded and submitted |
| Bus Home, run from the roster | `flows/bvr/bus-home-flow-test.js` | Attendance submitted today becomes the bus list: the date line marked, the players who were here unchecked and the absent ones checked. A second run puts the attendance back. Attendance not submitted, or submitted on an earlier day, gets a message and is left alone. A team with no roster draft ID stops with an error |
| Clear Attendance | `flows/bvr/clear-attendance-flow-test.js` | Every player unchecked and the roster saved and opened, the title, date, Recorded and Submitted lines kept. Run from another of the team's drafts, the roster is cleared and opened the same way and that draft is left alone. A team with no roster draft ID, or no team file, stops with an error and changes nothing |
| Update Roster, run from last season's roster | `flows/bvr/update-roster-flow-test.js` | Please Verify shows the roster retitled for the current season with every grade one higher, and Yes saves exactly that and opens it. No or cancel saves nothing. A roster already titled for this season gets a message and no prompt. A roster draft that is gone, and a team with no team file, stop with an error naming the problem |
| Create Practice Plan, picking a week | `flows/bvr/practice-plan-create-flow-test.js` | Calendar events in the plan, flag and tags, last week unflagged, the team file and coaching document links. Also a week that already has a plan (it opens pinned with its todos, nothing is made) and a season with no start date (a message before any prompt) |
| Load Practice Plan on its own | `flows/bvr/practice-plan-load-flow-test.js` | The only team in season is used, the plan opens pinned with its todos |
| Delete Practice Plan, run from the plan | `flows/bvr/practice-plan-delete-flow-test.js` | The plan trashed, its coaching document link removed, the team file saved. Cancelling the picker or answering no saves nothing; a team with no plans, a plan whose draft is gone, and a missing team file |
| Create Practice Plan and Start New Season, for a team with no team file | `flows/bvr/no-team-file-flow-test.js` | Create Practice Plan stops before any prompt with an error saying the team has no team file and to run Start New Season, and writes no file. Start New Season creates the team file with the new season current. No recording: it asserts its events directly |
| Start New Season and Start New Season Dry Run | `flows/bvr/start-new-season-flow-test.js` | One prompt with the season ID and every Edit Season field. The new season saved current with the typed name, first and last day, recipients, coaches and team email CC, the score form link cut to its base and shared for its term, the season record draft made, and the team's roster draft kept with the switch off (`start-new-season.events`). With the switch on, a new roster draft is made and opened. The dry run shows the same prompt, then one page listing what would be saved, and writes no file and makes or opens no draft (`start-new-season-dry-run.events`). The season record template's `[[BVR Coaching]]` link is the run's one unverified event |
| Email Team | `flows/bvr/email-team-flow-test.js` | Recipients from the team email list, CC staff, subject |
| Weekly Email (`bvr/create-weekly-schedule.js`) | `flows/bvr/weekly-email-flow-test.js` | The language model's request and summary, the title and subject with the week's date, To from the team email list and the season's staff on CC, the schedule lines as bullets with games in bold, the last-week page |
| Welcome Letter | `flows/bvr/welcome-letter-flow-test.js` | The level's real `welcome-letter.mustache` filled with the team, the head coach's years and the assistant coaches (a staff fixture with `coachingSince` and `headCoachSince`), addressed To the team email list with the season's staff on CC and its title as the subject, archived, tagged and opened. A level with no welcome letter makes nothing |
| Clean Up Coaching Document, run from the coaching document | `flows/bvr/coaching-clean-up-flow-test.js` | Plan links moved under their team, oldest week first, a stray copy removed and a plan whose draft is gone skipped. Also a tidy document (not saved), a plan name two active teams share (left with a warning), a second team out of season (ignored), and a missing coaching draft |
| Game Canceled | `flows/bvr/cancel-game-flow-test.js` | Today's calendar game picked, the cancellation email through Email Team |
| Game Day Tasks | `flows/bvr/game-day-tasks-flow-test.js` | Today's calendar game as the opponent, the team's game-day project (a fixture, `fixtures/bvr/sim/game-day-project.mustache`) filled with the game and queued to Things Parser, tagged for the team and not saved. The queued text is read by the real `ThingsParser` over the Things fakes, so the handoff is checked. An away game adds its items. A team with no game-day project says so before any prompt; a missing Things Parser action is an error naming it. Things Parser is a callback to Things in this flow (`actions` option), because the simulator lacks the Things JSON classes. Cancelling Day of Game or Name of Opponent is not covered: the run goes on to the next prompt and still queues the project |
| Edit Game Score, run from a game report | `flows/bvr/edit-game-flow-test.js` | One prompt starting on the recorded opponent, location and score. A new score is saved in the team file, the report's Result and Score sections (highlights kept), and the season record's row and tally, with a message naming the change (`edit-game.events`). Cancelling, or saving with no change, saves nothing. A submitted game asks to re-send the texts and open the score forms, and both go out with the new score (`edit-game-submitted.events`); No to both sends nothing. Run from a draft that is not a report, it says so before any prompt. A season record draft that is gone is named in an error after the team file is saved; a team with no team file stops with an error |
| Record Game Score | `flows/bvr/record-score-flow-test.js` | The calendar game, the season record draft (the run's own draft, so no write-back), its tally, the team file, the game report |
| Submit Game Report, run from a recorded game's report | `flows/bvr/submit-game-report-flow-test.js` | The three steps (the text to the message's staff, the prefilled score form with the report's highlights and comments, the Complete Game Day Tasks shortcut), each saved as finished in the team file as it ends. Also each step left unfinished and done alone on a second run: a cancelled Messages or Mail window, No or cancel at Google Form Submitted, a shortcut that times out or is cancelled, a blank form link. A fully submitted game asks which steps to do again (each one checked, none, cancelled), and old games saved with only `submitted` read as all or none done. Also several messages or forms, a message that renders empty, a team with no message, the season's own recipients, a draft that is not a report, and a message set up wrong (which stops the run, unless the message step is already finished). The team's messages and forms are fixtures, so the flow does not depend on `levels/us.yaml` or `forms.yaml` |
| Submit Game Report Test | `flows/bvr/submit-game-report-test-flow-test.js` | A run from a draft that is not the test report makes a fresh test game in its own file and its report from the team's template (flagged, tagged test, archived), then the text and email go only to the head coach, the form opens prefilled but not submitted (its `postData: true` ignored), and the shortcut runs. Every run ends with the report in the trash and open in the editor, and a summary dialog of each step's outcome. The team file and the season record draft stay unchanged byte for byte. A cancelled text, then a run from the trashed report, sends only the messages with no prompt before the summary; No at Google Form Submitted, then another run, opens only the form. A fully submitted test game asks the three-check-box question and runs only the checked step; nothing checked says it stopped. A head coach with no cell stops the run before any step, and the report is still trashed. A run from any other draft starts a fresh game |
| Update Status of Current Draft | `flows/cp/update-status-flow-test.js` | NocoDB lookup and PATCH, recent records, the old status tag replaced by the new one. Also a draft in NocoDB with no destination tag: after the status picker, the destination picker starts on NocoDB's destination, Ok keeps it and puts the tag back, another pick tags the draft and updates NocoDB, and cancelling either prompt changes nothing. A record with no destination stops with one error before any prompt |
| Add Draft to Pipeline | `flows/cp/add-draft-to-pipeline-flow-test.js` | The new NocoDB record (title, slug, status, destination), the draft tagged and archived, the record at the top of the recent records. An Author Update keeps its `Author Update:` prefix in the title. Cancelling the status or destination picker, here or in Update Status of Current Draft, cancels with no error, nothing sent, saved, tagged or queued. A draft in NocoDB that lost its tags is asked only for the destination: Ok puts NocoDB's destination and status back, another pick tags the draft and updates NocoDB, cancelling leaves it untagged in the inbox |
| Get URL | `flows/cp/get-url-flow-test.js` | The published posts from NocoDB, the picked post's link copied to the clipboard. Cancelling leaves the clipboard alone; a NocoDB error shows once and its report is what the clipboard holds |
| Welcome, Use Current Draft, Convert Draft, on a draft in the pipeline | `flows/cp/convert-draft-flow-test.js` | The new Ulysses sheet in the destination's group, its keywords (pipeline tag, destination, status) and default notes, the NocoDB record moved to the sheet, the draft trashed, the draft's recent entry replaced by the sheet's. Also a draft in NocoDB with no destination tag: the destination picker starts on NocoDB's destination, Ok converts there and puts the tag back, another pick converts there and updates NocoDB, cancelling changes nothing. A draft with no status tag gets its status back from NocoDB (also after the destination prompt), and a record with no status stops with one error before anything is sent. When Ulysses answers `new-sheet` with an error, only Ulysses's error shows, NocoDB is not changed and the draft is kept |
| `updateStatusWithUlyssesID`, `syncStatusWithUlyssesID` and Add Sheet to Pipeline, run on a draft holding a sheet ID as the sheet's note links do | `flows/cp/update-status-ulysses-flow-test.js` | Reading the sheet, the old status keyword removed and the new one attached with the 1 second wait between (a new sheet has nothing to remove, so no removal and no wait), the NocoDB PATCH (or POST for a new sheet) and recent records. Sync sets the sheet's keyword from NocoDB's status and writes nothing. Also a sheet missing its pipeline keyword (put back from NocoDB), a sheet Ulysses cannot find (Ulysses's error only), a cancelled status picker, a record with no status, and a sheet NocoDB does not know |
| Welcome menu steps | `flows/cp/welcome-flow-test.js` | Create or Add Content opens its menu, Add from Ulysses Sheet ID adds a sheet as Add Sheet to Pipeline does, cancelled pickers change nothing, a settings file naming an unknown step, a recent record with no document ID. Update Selected Content on a draft that lost its destination tag gets the same destination prompt as Update Status of Current Draft |
| Author Update, then Add Draft to Pipeline | `flows/cp/author-update-flow-test.js` | The month prompt offers this month and next as Date.js formats them, across a year end too. The picked month fills the real `cp/author-update.md`, and the draft is tagged, saved and opened before Add Draft to Pipeline runs on it: NocoDB gets it as an Author Update without a destination prompt, and it tops the recent records. Cancelling the month makes, queues, sends and opens nothing, with no message |
| Beyond The Book, then Add Draft to Pipeline | `flows/cp/beyond-the-book-flow-test.js` | The working title fills the real `cp/beyond-the-book.md`; the draft is tagged, saved and opened, and Add Draft to Pipeline sends it to NocoDB for Beyond The Book with the working title as its title. The title prompt cannot be cancelled |
| Create New Draft, Beyond The Book and Author Update with a missing template file | `flows/cp/missing-template-flow-test.js` | One error naming the file and a cancelled run, with no draft made, nothing sent to NocoDB, no recent records written and nothing opened |
| Send to Fastmail | `flows/nr/send-to-fastmail-flow-test.js` | The JMAP session, mailbox and `Email/set` calls, the signature, the draft left in place; a refused session fails the action with Fastmail's error |
| Send to Gmail | `flows/nr/send-to-gmail-flow-test.js` | The POST to the Apps Script web app, declining the signature, opening the Gmail app |
| Insert Things Area, Insert Things Tags and Insert Things Project, cancelled or failed | `flows/nr/things-insert-flow-test.js` | A dismissed menu, or Insert with no tags picked, cancels and leaves the draft alone. A Get Things Projects shortcut that does not return, or returns something other than the projects, fails the run once, naming the shortcut. No recording: it asserts its few events directly, and registers the actions through the `actions` option of `nrSimulation()` under assumed names. A project picked and inserted is not run: the simulator has no `editor.getSelectedRange()` |
| Items to Pack | `flows/nr/items-to-pack-flow-test.js` | The packing list from the real `nr/items-to-pack.md` template, filled with the destination and a deadline the day before departure (`adjustDate()`, across month and year ends, zero-padded), tagged `things` and queued to Things Parser. Modify first saves the list and queues nothing; a cancelled prompt makes nothing. No recording, so the owner's packing list stays out of a fixture. It registers the action under an assumed name and stands Things Parser in as a callback to Things, because the simulator lacks the Things JSON classes |
| Morning Pages, started then saved | `flows/nr/morning-pages-flow-test.js` | Both "default" workspace resets, the dated page, the queued Things and Day One actions, the Streaks callback, the trash |

Two deliberate changes to `DraftsUI` failed flows in more than one module on 2026-12-03, which is the suite's job: swapping a button's title and value in `buildMenu()` failed every BVR and CP flow, and showing success messages as info in `displayAppMessage()` failed attendance, both CP flows, Send to Fastmail and Send to Gmail.

**Action registry.** `action-registry.ts` maps each Drafts action name to a file under `src/Actions/` (`Record Attendance` to `bvr/record-attendance.js`, `Load Practice Plan` to `bvr/practice-plan-load.js`) or to a callback app (`Shortcut: Attendance Taken` to Shortcuts). It holds every action a flow runs or queues, by its exact name in Drafts (`Add Draft to Pipeline` is also the `nextAction` of CP templates). An action whose script file is in `src/Actions/` runs that file, even when it is only queued (`Send To-do’s to things`, with the curly apostrophe). An app action stays a callback (`DayOne` to Day One). Names were checked against the Drafts action list on 2026-12-03, and `Add Sheet to Pipeline`, `updateStatusWithUlyssesID` and `syncStatusWithUlyssesID` on 2026-12-05. `Welcome Letter` and `Clean Up Coaching Document` come from the Drafts export in `docs/reports/actions-audit-2026-12-06.md`. `Start New Season` is in that export too, and so are `Bus Home`, `Clear Attendance`, `Update Roster`, `Game Day Tasks`, `Edit Game Score` (`bvr/edit-game.js`), `Author Update` and `Beyond The Book`. `Start New Season Dry Run` and `Submit Game Report Test` are the names given to the new actions on 2026-12-06, before they were made in Drafts. The owner has since run Submit Game Report Test in Drafts (2026-12-06), but neither name has been checked against the action list. `Things Parser` is not registered: its script needs the Things JSON classes, so the flows that queue it (Game Day Tasks, Items to Pack) stand it in as a callback to Things. `New from selection` is not registered: it is a Drafts action with no script here, and Morning Pages only queues it when text is selected, which the simulator never has. The simulator runs only an action's script: a draft is left where it is afterwards, because After Success is the user's setting. `Action.find()` returns `undefined` for a name the registry lacks. A test can add or replace entries with the `actions` option. A callback action only records leaving Drafts and coming back. The simulator never calls Shortcuts or any other app.

**Platform.** `platform` defaults to `"iOS"`, the only one simulated. It sets `device`. The callback behavior below is verified on iOS only, so the Mac is left out until it is checked.

**What it simulates, and where each fact comes from.** Code has no comments, so this table is where the citations live. Entries are in [Drafts Runtime Behavior](drafts-runtime.md).

| Simulated behavior | `drafts-runtime.md` entry | Verified in the app |
|---|---|---|
| Each run gets a fresh context: globals and class statics reset, drafts and files persist | Every action run starts from scratch | Yes, 2026-10-12 |
| `app.queueAction()` runs queued actions in order, after the current script ends | Drafts API return values: `app.queueAction()` | Yes |
| A callback action leaves Drafts, comes back, and only then does the next queued action start. The clock moves on `callbackSeconds` (2) | Drafts API return values: x-callback step | Yes on iOS, 2026-12-03. Mac not simulated |
| `Action.find()` returns `undefined` for an unknown name, and `app.queueAction(undefined)` does nothing | Drafts API return values: check `Action.find()` | Yes |
| `ActionGroup.find()` finds only the groups in `actionGroups`, each with its actions in order, and returns `undefined` for any other name | None | No, assumed |
| `alert()` is recorded and marked as blocking. `bun run lint` bans it, and no script calls it | Prompts and previews: `alert()` blocks | Yes |
| `setTemplateTag()` takes strings only, and logs "Invalid tag name and value strings" otherwise | Drafts API return values: `draft.setTemplateTag()` | Yes |
| Setting `flagType` flags the draft | Drafts API return values: flag colors | Yes |
| `Draft.find()` returns a separate copy, saved only by `update()` | Drafts writes the global `draft` back | Yes |
| When a run's draft was open in the editor, the global `draft` is written back as the script ends. Text changes saved through another copy, `editor.setText()` included, are undone. Logged as `write back` only when it changes the saved draft | Drafts writes the global `draft` back | Yes, PR #5 |
| The write-back also saves changes the script never `update()`d, undoes tag, flag, archive and trash changes made through another copy, and still happens after the script loaded another draft into the editor | Drafts writes the global `draft` back | No. Flagged `[not verified in Drafts]` |
| A picker's `fieldValues` entry is a list of row indexes, one per column | Prompts and previews: picker | Yes |
| A date picker cannot be left empty | Prompts and previews: date picker | Yes |
| A date picker in `date` mode gives the picked day at the time of day of its initial date, or of the simulated clock when the prompt was built. Untouched, it gives the initial date or that moment. Pickers in other modes, or with no mode, give the answer as it is | Prompts and previews: date picker | `date` mode yes, 2026-12-07. Other modes no |
| Prompt `show()` returns false when cancelled | None (Drafts script reference) | Not in the runtime doc |
| Prompt `fieldValues` start from each field's initial value | None | No, assumed |
| `editor.setText()` saves to the draft loaded in the editor | None | No, assumed |
| `new Date()` and `Date.now()` read the simulated clock, which moves only on callbacks and waits. Date-only strings still parse as UTC | Dates and calendars: date-only strings | Parsing yes; the clock is the simulator's own |
| Each run loads Date.js as Drafts bundles it: the Datejs 1.0 Alpha-1 build and its extras, from the `datejs-coolite` package (1.0.0 on npm, the same code as `build/` in github.com/datejs/Datejs), after the clock, so its methods read the simulated clock. The run's count of clock reads restarts once it has loaded (`Clock.forgetReads()`), so loading never counts toward a busy-wait. It has the same `Date` and `Date.prototype` members as Drafts' and none of the later fork's (`getDayName()`, `Date.i18n`, `TimeSpan`). `format("%B Y")` gives "December 2026" and `format("MMMM yyyy")` gives "DecDecDecDec 26262626". `Date.parse()` is Date.js's: null for a timestamp with milliseconds, local time for one without | Drafts API return values: Date.js; Dates and calendars: `Date.parse()` | Yes, on the Mac, 2026-12-07: every member name, those `format()` results, and `Date.parse()` on timestamps, a date-only string, words and empty text. The rest of the library is the same code, not checked call by call |
| `app.queueAction()` hands the queued action a copy of the draft, template tags set with `setTemplateTag()` included, whether or not it was saved | Drafts API return values: template tags and queued actions | Yes, on the Mac, 2026-12-07, for tags set before the draft was saved |
| A script that reads the clock more than `readsBeforeWaiting` (1000) times with no event in between is busy-waiting, as `DraftsRuntime.sleep()` does: each further read moves the clock on 1 ms, so the wait ends after the time it asked for. The next event is preceded by `sleep: <seconds>s`. A read right after a wait with no event in between still counts toward it | None | Not Drafts behavior: Drafts has no sleep, so the code busy-waits and the simulator has to see it |
| `Workspace.find()` finds only the workspaces in `workspaces`. `applyWorkspace(undefined)` resets the window to "Default", so `DraftsRuntime.loadWorkspace("default")` always resets | Workspaces: `applyWorkspace(undefined)` | Yes |
| `app.currentWorkspace` still works and writes a deprecation warning to the action log | Workspaces: `app.currentWorkspace` | Yes. The warning's wording is the simulator's |
| `CallbackURL.open()` with `waitForResponse` waits for the reply, so the clock moves on `callbackSeconds`. Without it the script carries on at once | Drafts API return values: x-callback step | The action step yes, on iOS. `CallbackURL` from a script no |
| `HTTP.request()` succeeds only for a 2xx status, and `responseData` is the parsed JSON body | None (Drafts script reference) | Not in the runtime doc |
| `Mail.send()` and `Message.send()` return `true` only when `status` is `sent`, which it is unless a reply says otherwise. The script waits for the send | None (Drafts script reference) | Not in the runtime doc |
| `Shortcut.run()` leaves Drafts, and with `waitForResponse` (default `true`) the script waits for Shortcuts to return, so the clock moves on `callbackSeconds`. It returns `true` only for a success reply. A `timeout` reply holds the script for `shortcutTimeoutSeconds` (120), then `run()` returns `false` with status `timeout` and an empty response. `Shortcut.create(name)` and `Shortcut.create(name, "")` both run with no input | Shortcuts | Yes for success and timeout with `waitForResponse`. A `cancel` or `error` reply, and `waitForResponse = false`, are flagged `[not verified in Drafts]` |
| `AnthropicAI.request({ path })` sends to `https://api.anthropic.com/v1` plus the path, with the credential Drafts holds | None | No, assumed |
| `Credential` returns the test's values or `SIM-<key>` and never asks | None | Not Drafts behavior: a stand-in so no secret is read |
| `Calendar.find()` finds only the calendars in `calendars`, and `events(start, end)` returns the events that overlap the range | None | No, assumed |
| `MustacheTemplate` keeps the newline after a section tag on its own line | Drafts API return values: `MustacheTemplate` | Yes |
| `MustacheTemplate` escapes `{{name}}` as HTML unless `contentType` is `"text"`, which every caller sets, and treats lists, objects and other truthy values the usual Mustache way | None | No, assumed. Partials and lambdas are not simulated |
| `draft.processTemplate()` fills the tags set with `setTemplateTag()` and leaves any other `[[...]]`, such as `[[BVR Coaching]]`, as typed. Built-in tags (`[[date]]`, `[[title]]`, ...) are not simulated and fail the run | None | No. Leaving a tag as typed is flagged `[not verified in Drafts]` |
| `draft.append(text, separator)` adds the separator (a newline by default), then the text | None (Drafts script reference) | Not in the runtime doc |
| `context.cancel()` and `context.fail()` are logged and the script runs on. Queued actions still run, so a run that queues and then cancels or fails also logs a `warning` event naming what it queued. `DraftsRuntime.cancel()` and `fail()` reach the same `context` calls | Drafts API return values: `context.cancel` and `context.fail` | Yes, on the Mac, 2026-12-03 |
| Nothing happens to a draft after its action ends | Drafts API return values: After Success | Yes. It is the user's setting, so code must not rely on it |
| `[[date\|format]]` in a template, and `adjustDate()`, use the simulated clock. `adjustDate()` takes `(+\|-)(integer) (unit)` parts; a month past the end of the next month rolls over the JavaScript way | None (Drafts script reference) | No, assumed. Plain `[[date]]` is not simulated |
| No text is ever selected: `draft.selectionStart` and `selectionLength` are 0, and `editor.getSelectedText()` is empty. `editor.setSelectedRange()` is recorded | None | Not Drafts behavior: the simulator has no selection |
| `GitHubMarkdown.render()` is not simulated. It returns the Markdown under a marker comment, so a flow shows it was called, not the HTML Drafts would make | None | Not simulated |

Not simulated: the memory `applyWorkspace()` keeps per call, and the editor's own copy of a draft opened in it (Create Practice Plan marks its draft before opening it for this reason). Also not simulated: the Things JSON classes (`TJSContainer`, ...), so a flow that sends to-dos to Things fails until they are added.

#### Interactive mode

`bun run drafts` runs one action in the simulator from the terminal (`scripts/drafts.ts`, with its logic in `scripts/lib/drafts-cli/` and tests beside it in `bun run test:scripts`). It is for trying a change before taking it to Drafts: the user answers the prompts by hand, and an agent passes an answers file and reads the events.

```
bun run drafts <action> [--draft <file.md|uuid>] [--answers <file.json>] [--replies <file.json>] [--world <name>]
bun run drafts --list
```

- **`<action>`** is a Drafts action name from the action registry (quote names with spaces), or the path of a file under `src/Actions/`, which runs under its path (`nr/things-insert-area.js`, also for a `.ts`). A callback action such as `DayOne` needs `--world`. An action file only runs if its world's fixtures seed what it reads. `bun run drafts src/Actions/nr/things-insert-area.js` fails on `areas.map`, because the nr fixture settings (`Library/Tests/fixtures/nr/sim/nr-settings.json`) have no `things.areas`. Add the missing data to the world's `sim/` fixtures, and keep it fictional.
- **Worlds.** A run never touches real settings, team files or services. It happens in the fictional world a flow test uses, built by `Library/Tests/fixtures/<world>-sim.ts` (`bvrSimulation()`, `cpSimulation()`, `nrSimulation()`). Any `<world>-sim.ts` there that defines `<world>Simulation()` is a world. The world is the action's folder under `src/Actions/` (`bvr`, `cp`, `nr`), or `--world` for an action outside them or one that needs another world: Author Update lives in `nr/` but adds to the Content Pipeline, so it runs with `--world cp`. The builder runs unchanged in the same context as the tests. The command only swaps the `DraftsSimulator` class it calls for one that adds the answers, replies, the extra draft, the terminal and the event printer.
- **`--draft`** is a Markdown file, seeded as the draft `CLI-DRAFT` with the file as its content and no tags, or the uuid of a draft the world seeds (Record Attendance runs on `SIM-ATTENDANCE-FU`). With neither, the action runs on a new blank draft, as `run()` does.
- **`--answers`** is a JSON file in the form a flow test's `answers` takes (see Answers above): keyed by prompt title, a string presses a button, an object gives `button`, `fields` and `cancel: true`, and a list answers each showing in turn. A date picker's value is text, `"YYYY-MM-DD"` or `"YYYY-MM-DDTHH:MM"`, in local time. Flow tests may use the same text.
- **The terminal.** When stdin is a terminal, a prompt the file does not answer is asked there, right after its `prompt:` event, which already shows its message, fields and buttons. So the questions only add what answering needs. Each field is asked in turn with its current value, below a select's values or a picker's rows numbered by index: Enter keeps the value. A switch takes y or n. A select takes indexes or values separated by commas, or `-` for none. A picker takes one row index per column. A date takes the text above, and `\n` in a text view starts a new line. Then a button: the buttons are listed by number, with `c) cancel` only when the prompt can be cancelled. Answer by number, title or value, Enter for the default, or `c`. Input that would fail as a scripted answer is explained and asked again. Input is read one line at a time with a blocking read, because `Prompt.show()` is synchronous.
- **No terminal.** A missing answer stops the run with the prompt's message, fields and buttons, and the entry to add to the answers file, filled in with the prompt's current values and default button.
- **`--replies`** is a JSON file `{ "http": [...], "callbacks": [...] }` in the form of a flow's `replies` (see Replies above). `--list` names each world's reply fixtures. A request with no reply fails with its method and URL and points here.
- **Output.** Each event is printed as it happens, then come the drafts the run created or changed (with their content), the action log, and any event marked `[not verified in Drafts]`. A failed run prints the failure on stderr, then the summary, and exits 1. There are two views of the same events (`scripts/lib/drafts-cli/render.ts`):
  - **Plain**, whenever stdout is not a terminal, or with `--plain`: the event lines with the details a recording has, so a run with the attendance flow's answers prints `Library/Tests/flows/bvr/attendance.events` line for line. This is the view for agents.
  - **Styled**, when stdout is a terminal (`styled.ts`, with the escape codes in `ansi.ts` and no package). It opens with the draft the action runs on, as it stands before the run, under a `Starting draft` double rule: the same title line and gutter the Summary uses, so the two read as before and after. With no `--draft`, one dim line says the action runs on a new blank draft. Each action run is a section under a rule with its name, up to 80 columns wide, and a queued run's rule names the action that queued it. Events sit under it with their kind in a label column (`editor`, `queue`, `success banner`), and long URLs and requests wrap under the text column. Each prompt is a block with a blank line before and after: its title, its message as written, then the questions, or `↳` and the answer when the answers file gave it. Colors follow what an event means to a person: what Drafts shows on screen (prompts in bold magenta, banners green, red, yellow or blue by kind), what goes on outside the run (queue, leaving and returning to Drafts, URLs, requests, callbacks) in cyan, bookkeeping (workspace, editor, draft, file, clipboard and the like) dimmed, and simulator warnings and anything `[not verified in Drafts]` in yellow. The table is `eventStyles` in `styled.ts`. `NO_COLOR=1` keeps the layout and drops the color. The summary follows a double rule, with each changed draft's content in a gutter.
- **`--list`** prints the registry's actions, and for each world its workspaces, the drafts it seeds, the Markdown fixtures to pass to `--draft`, and the reply fixtures to pass to `--replies`.

A user trying Record Attendance on the fixture roster, answering by hand:

```
bun run drafts "Record Attendance" --draft SIM-ATTENDANCE-FU
```

An agent checking Add Draft to Pipeline with no terminal, from the repo root:

```
cat > /tmp/add-draft.json <<'JSON'
{
  "Add to Pipeline": "yes",
  "Choose Status:": "Drafting",
  "Choose destination:": { "button": "ok", "fields": { "destination": [0] } }
}
JSON
bun run drafts "Add Draft to Pipeline" --draft Library/Tests/fixtures/cp/sim/essay.md \
  --answers /tmp/add-draft.json --replies Library/Tests/fixtures/cp/sim/replies/add-draft.json < /dev/null
```

When the run stops at a prompt the file lacks, add the printed entry, change its values to the answer wanted, and run again.

Not built: an `--answers` shortcut for the flow tests' answers (they live in the flow test files as JavaScript), choosing a fixed clock time (each world's builder sets its own `now`), and tags or flags for a `--draft` file.

## BVR migration edge cases

Beyond what [BVR Team File](bvr-team-file.md#forward) covers:

- A top-level key in `practicePlans.json` that is not a team is left alone by the migration. None is left today; the old `practicePlanFile` key is gone, and the code no longer reads it.
- Reverse writes a practice plan map only when there is one. The old (`main`) code reads an empty map as "plans exist" and then fails to find the draft.

## Community builds

Actions shared on the Drafts Directory cannot `require()` files from this repo. `bun run community` inlines each `require("<path>")` line from `src/Scripts/` (a `.ts` transpiled), once per file even when several files require it. Rerun it after changing a module a community action uses; the built file does not update itself. See `community/README.md`.

## new-team

`bun run new-team` copies the `--from` team's templates with its names swapped, including the abbreviation split from its level ("MSGS" at level ms also matches "MS GS"). Replacements run longest string first, so a tag is replaced whole before its parts. Entries are appended to `teams.yaml` and `sports.yaml` as text so the files' layout survives, with dates always quoted. `--calendar` takes a value (`--calendar MSGB`).

## Google Form tool

`bun run gform` reads a form's `viewform` page (format in [External Services](integrations.md#google-forms)). The `pageHistory` it prints, every page from 0, fits only a direct submit of a form read straight through without branching.
