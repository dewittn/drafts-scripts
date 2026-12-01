# Build and Tooling

Rules the Bun tooling under `scripts/` follows, and why. The commands themselves are listed in `CLAUDE.md` under "Development Commands". BVR migration and backup have their own page, [BVR Team File](bvr-team-file.md#commands). Checkpoints are covered in `.claude/skills/drafts-change-workflow/references/checkpoints.md`.

## Sync pipeline

`scripts/build.ts` runs these tasks. `bun scripts/build.ts <task>` runs any one of them. `sync` (also the default) runs them all, in this order:

1. **data** pulls runtime `.json` from iCloud.
2. **inject** renders `<name>.yaml.tpl` to `<name>.yaml` with `op inject`.
3. **yaml2json** converts every `.yaml` under `Library/Data/` to `.json`.
4. **push** sends `Library/` to iCloud.
5. **clean** deletes the rendered `.yaml` files.

The order matters. `data` pulls `.json` from iCloud, so it runs before yaml2json, and generated files win over pulled copies. `clean` runs last, so the rendered `.yaml` exists for yaml2json but not afterwards.

Commands run without a shell, so glob characters in rsync arguments (`--exclude=*`) stay literal and need no quoting.

### data

The rsync filter needs its final `--exclude=*`. Without it, every file type not otherwise excluded (`.mustache`, for example) is pulled back over local edits. Built and committed `.json` are excluded before the include rules, because rsync uses the first rule that matches.

### inject

The rendered `.yaml` exists only between inject and clean, so inject cannot compare file times to decide what is current. `.build/inject-manifest.json` records, per template, a hash of the template and a hash of the `.json` it produced. A template is rendered again when either differs, so a `.json` pulled from iCloud or replaced by hand never stands in for a render. Old manifest entries (a bare template hash) count as having no recorded output and render once more. `--force` renders every template.

### yaml2json

It writes two-space JSON with no trailing newline, the same as the old gulp output. A file that fails to convert is logged and skipped; it does not stop the build.

### push

`rsync -crRv --progress --delete`, with the old gulp-rsync options. There is no `-t`, so unchanged files are detected by checksum, not modification time.

push never sends `*.tpl`, `*.yaml`, `.DS_Store`, `Library/Data/bvr/teams/` or `Library/Data/bvr/formLinks.json`. Team files and `formLinks.json` are runtime data written in iCloud: team files by Drafts and by `bvr:migrate`, `formLinks.json` by Drafts only. The local copies exist only because `data` pulls them, and they can be older than iCloud's. Excluded paths are also safe from `--delete`. The teams folder matches `teamFilesDir` in `Library/Data/bvr/settings.yaml.tpl`.

`bun scripts/build.ts push` runs push alone. It has no `package.json` script.

## Watch

`bun run watch` runs `sync` once, then rebuilds on changes under `Library/`.

- It skips dotfiles, and under `Data/` every `.json` and every `.yaml` rendered from a `.yaml.tpl`, because rebuilds write and delete those themselves.
- `fs.watch` reports several events per save, so the watcher acts once a path has been quiet for 100 ms.
- Rebuilds are serialized, so a burst of saves cannot interleave `op inject` with yaml2json or run two rsyncs at once.
- Every rebuild that pushes pulls runtime `.json` from iCloud first, as `sync` does. Otherwise a `records.json` Drafts wrote since the last pull would be overwritten by the older local copy.
- The watcher tracks the files it has seen. A path that vanishes without ever being known (an editor's temp file during an atomic save) is not a deletion. Removals reach iCloud only through push's `--delete`.

## Gulp fallback

`gulpfile.js` is the old pipeline, kept as a fallback. In its watcher, each task must be wrapped in `series()` so its returned stream or promise signals completion. Calling `rsyncLibrary` bare never signals and stalls the queue.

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

## Known issues

- The gulp pipeline does not match `scripts/build.ts`. Its sync never runs clean, so rendered `.yaml` files with secrets stay on disk. It has no inject manifest. Its `data` pulls every `.json`, so a stale iCloud copy can replace build output. Its push excludes only `*.tpl`, `*.yaml` and `.DS_Store`, so it pushes stale local team files and `formLinks.json` over iCloud's with `--delete`.
