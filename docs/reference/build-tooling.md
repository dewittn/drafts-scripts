# Build and Tooling

Rules the Bun tooling under `scripts/` follows, and why, starting with every command. BVR migration and backup have their own page, [BVR Team File](bvr-team-file.md#commands). Checkpoints are covered in `.claude/skills/drafts-change-workflow/references/checkpoints.md`.

## Commands

The build runs on Bun (`scripts/build.ts`). `package.json` lists the `bun run` scripts.

- `bun run sync` - Full pipeline: pull runtime JSON from iCloud, inject secrets, convert YAML to JSON, push `Library/` to iCloud, then delete the rendered `.yaml` files so secrets and contact details do not stay on disk. Always runs every step
- `bun run watch` - Run `sync` once, then rebuild on every change under `Library/`
- `bun run debug` - Display sync paths for debugging
- `bun run test [filter] [--all]` - Run unit tests locally under Bun with a Drafts-style `require()` shim. Covers loading and pure logic only; tests that touch Drafts objects (Draft, editor, Workspace, ...) are reported as "needs Drafts" and must run in the app
- `bun run test:scripts` - Run the `bun test` suites for the Bun tooling in `scripts/` (`*.test.ts`, such as the BVR team file migration). `bun run test` cannot load TypeScript, so these live apart from `Library/Tests/`
- `bun run typecheck` - Type-check the scripts against `types/` (see `scripts/typecheck.ts`). Fails only on errors not in `scripts/typecheck-baseline.json`; `--all` shows every error, `--update-baseline` rewrites the baseline after fixing one (also update `docs/reference/typecheck-findings.md`)
- `bun run lint` - Lint `Library/Scripts`, `Library/Actions` and `Library/Tests` with the project rules in [Lint Rules](lint-rules.md). Fails only on violations not in `eslint-suppressions.json`; `bun run lint --prune-suppressions` drops baselined violations that no longer occur, after fixing one
- `bun run inject [--force]` - Render `<name>.yaml.tpl` files to `<name>.yaml` with the 1Password CLI. Skips templates whose content has not changed since the last render and whose `.json` is still exactly what that render produced (both tracked by hash in `.build/inject-manifest.json`); `--force` renders all, e.g. after rotating a secret
- `bun run data` - Copy runtime JSON from iCloud to local Library: only `.json` with no source in the repo (records, practice plans, team files, recent records). JSON built from a `.yaml` or `.yaml.tpl`, and committed JSON, is never pulled, so a stale iCloud copy cannot replace it
- `bun run yaml2json` - Convert YAML config files to JSON (runs automatically during sync)
- `bun run clean` - Delete the `.yaml` files rendered from `.yaml.tpl` files (`sync` already does this as its last step)
- `bun run claude` - Run `clean`, then start Claude Code, so a session never opens with rendered secrets on disk
- `bun scripts/build.ts push` - Run only the push step: rsync `Library/` to iCloud with `--delete`, never sending `.tpl`, `.yaml`, `Library/Data/bvr/teams/` or `formLinks.json`. Has no `package.json` script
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
4. **push** sends `Library/` to iCloud.
5. **clean** deletes the rendered `.yaml` files.

The order matters. `data` pulls `.json` from iCloud, so it runs before yaml2json, and generated files win over pulled copies. `clean` runs last, so the rendered `.yaml` exists for yaml2json but not afterwards. It runs even when an earlier step fails, so rendered secrets never stay on disk after a failed sync.

Commands run without a shell, so glob characters in rsync arguments (`--exclude=*`) stay literal and need no quoting.

### data

The rsync filter needs its final `--exclude=*`. Without it, every file type not otherwise excluded (`.mustache`, for example) is pulled back over local edits. Built and committed `.json` are excluded before the include rules, because rsync uses the first rule that matches.

### inject

The rendered `.yaml` exists only between inject and clean, so inject cannot compare file times to decide what is current. `.build/inject-manifest.json` records, per template, a hash of the template and a hash of the `.json` it produced. A template is rendered again when either differs, so a `.json` pulled from iCloud or replaced by hand never stands in for a render. Old manifest entries (a bare template hash) count as having no recorded output and render once more. `--force` renders every template.

### yaml2json

It writes two-space JSON with no trailing newline, the same as the old Gulp build. The conversion itself is in `scripts/lib/yaml-data.ts`.

A file that fails to convert stops the sync before push, so Drafts never gets new code with stale settings. Every other file still converts, and the error lists each failed file with the reason and line. It leaves out js-yaml's code snippet, because a rendered `.yaml` holds secrets. The failed file keeps its previous `.json`. In `watch`, the same failure skips that rebuild's push and the watcher keeps running.

### push

`rsync -crRv --progress --delete`, with the options the old Gulp build used. There is no `-t`, so unchanged files are detected by checksum, not modification time.

push never sends `*.tpl`, `*.yaml`, `.DS_Store`, `Library/Data/bvr/teams/` or `Library/Data/bvr/formLinks.json`. Team files and `formLinks.json` are runtime data written in iCloud: team files by Drafts and by `bvr:migrate`, `formLinks.json` by Drafts only. The local copies exist only because `data` pulls them, and they can be older than iCloud's. Excluded paths are also safe from `--delete`. The teams folder matches `teamFilesDir` in `Library/Data/bvr/settings.yaml.tpl`.

`bun scripts/build.ts push` runs push alone. It has no `package.json` script.

## Watch

`bun run watch` runs `sync` once, then rebuilds on changes under `Library/`.

- It skips dotfiles, and under `Data/` every `.json` and every `.yaml` rendered from a `.yaml.tpl`, because rebuilds write and delete those themselves.
- `fs.watch` reports several events per save, so the watcher acts once a path has been quiet for 100 ms.
- Rebuilds are serialized, so a burst of saves cannot interleave `op inject` with yaml2json or run two rsyncs at once.
- Every rebuild that pushes pulls runtime `.json` from iCloud first, as `sync` does. Otherwise a `records.json` Drafts wrote since the last pull would be overwritten by the older local copy.
- The watcher tracks the files it has seen. A path that vanishes without ever being known (an editor's temp file during an atomic save) is not a deletion. Removals reach iCloud only through push's `--delete`.

## Type definitions

`scripts/update-drafts-types.ts` refreshes `types/drafts.d.ts` and applies two idempotent patches (see `types/README.md`): it cuts the official `declare class Airtable` and its JSDoc block, and rewrites one-element tuples `[T]` to `T[]` in type positions only.

- `bun scripts/update-drafts-types.ts` downloads upstream main.
- `bun scripts/update-drafts-types.ts <path/to/drafts.d.ts>` patches a local copy instead.

## Type check

`scripts/typecheck.ts` works around what plain `tsc` cannot model about Drafts loading. [Type Check Findings](typecheck-findings.md#fixed-in-the-definitions) explains the CommonJS rewrite and per-run scope. Details that page does not cover:

- The rewrite is in memory and keeps lengths: `require(` becomes `Require(` and `module.exports` becomes `module.Exports` (both declared in `types/checker-shim.d.ts`), so line and column numbers match the file.
- Library files are checked in one program, and each action or test in its own program with only what it transitively requires.
- Require check: "Cannot find name" errors (TS2304, TS2552) in library files within an action's program are reported once per file and position, naming the first action by path. The action is not part of the baseline key. Load order is not checked.
- Vendor files are excluded from checking but still loaded, so the globals they define (`CryptoJS`, ...) resolve.
- A baseline entry matches on file, error code, message and the trimmed source line. Edits elsewhere in a file keep it valid; editing the offending line does not.
- The Bun tooling under `scripts/` uses its own strict `scripts/tsconfig.json` and is never baselined.

## Lint

`bun run lint` runs ESLint under Bun (`bun --bun eslint`). `eslint.config.ts` re-exports `scripts/lib/lint-config.ts`, and Bun loads the TypeScript config natively. [Lint Rules](lint-rules.md) covers each rule and how to add one. Details it does not cover:

- The baseline is ESLint's bulk suppressions file, `eslint-suppressions.json`. It counts violations per file and rule, not per line, so it holds no source text and survives edits anywhere in the file.
- A baselined violation that no longer occurs fails the run, unlike typecheck, which only prints a note. `bun run lint --prune-suppressions` updates the file.
- `scripts/lint-hook.ts` is the `PostToolUse` hook in `.claude/settings.json`. It lints the one edited file through ESLint's Node API with `applySuppressions`, in about 50 ms, and ignores stale suppressions.
- The lint scripts are tooling, so `bun run typecheck` checks them with `scripts/tsconfig.json`.

## Test runner

`scripts/test-runner.js` runs `bun run test`.

- Each test file runs in its own fresh context, so globals cannot leak between tests.
- The only Drafts stub is a read-only `FileManager` over the local `Library/`. Writes are refused, so a test that needs them reports "needs Drafts" instead of passing. Any other Drafts global used without a stub also gives "needs Drafts", not a failure.
- `loadRepoYAML(path)` parses a committed `Library/Data` YAML file as yaml2json would. It refuses a `.yaml` that has a `.yaml.tpl` beside it, because that file holds secrets.
- Require paths resolve relative to `Library/Scripts/`, falling back to the requiring file's folder for older tests. `typecheck.ts` resolves the same way.

In `bun run test:scripts`, loading `TeamFileStore.js` needs `CloudFS.js` loaded first, because `validate` uses `DataFile.isObject`.

## BVR migration edge cases

Beyond what [BVR Team File](bvr-team-file.md#forward) covers:

- `practicePlans.json` has top-level keys that are not teams (`practicePlanFile`). The migration leaves them alone.
- Reverse writes a practice plan map only when there is one. The old (`main`) code reads an empty map as "plans exist" and then fails to find the draft.

## Community builds

Actions shared on the Drafts Directory cannot `require()` files from this repo. `bun run community` inlines each `require("<path>")` line from `Library/Scripts/`, once per file even when several files require it. Rerun it after changing a module a community action uses; the built file does not update itself. See `community/README.md`.

## new-team

`bun run new-team` copies the `--from` team's templates with its names swapped, including the abbreviation split from its level ("MSGS" at level ms also matches "MS GS"). Replacements run longest string first, so a tag is replaced whole before its parts. Entries are appended to `teams.yaml` and `sports.yaml` as text so the files' layout survives, with dates always quoted. `--calendar` takes a value (`--calendar MSGB`).

## Google Form tool

`bun run gform` reads a form's `viewform` page (format in [External Services](integrations.md#google-forms)). The `pageHistory` it prints, every page from 0, fits only a direct submit of a form read straight through without branching.
