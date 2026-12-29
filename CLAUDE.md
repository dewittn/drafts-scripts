# CLAUDE.md

JavaScript actions, scripts and templates for the [Drafts app](https://getdrafts.com), synced to iCloud. NocoDB is the data source.

Scripts and actions live in `src/Scripts/` and `src/Actions/`. `Library/Scripts/` and `Library/Actions/` are their gitignored build output: never edit them. The rest of `Library/` (data, templates, tests) is source.

## Commands

- `bun run build` - Build `src/` into `Library/Scripts/` and `Library/Actions/` (`.ts` transpiled, everything else copied), with no push
- `bun run sync` - Pull runtime JSON from iCloud, inject secrets, build YAML to JSON, build `src/`, push `Library/` to iCloud, then delete the rendered `.yaml` files. `DRAFTS_DEST=<dir> bun run sync` sends it to a scratch folder instead
- `bun run check` - The gate: typecheck, lint and every test. Run it before each commit
- `bun run test [-t <pattern>]` - All tests with `bun test`: unit tests, simulator flow tests and the tooling suites. A unit or flow test is named by its path, as in `-t cp/update-status`
- `bun run test:record <pattern>` - Rewrite the matching flow recordings; read the diff before committing
- `bun run typecheck` - Fails only on errors not in `scripts/typecheck-baseline.json`
- `bun run lint` - Project lint rules; fails only on violations not in `eslint-suppressions.json`
- `bun run checkpoint [promote]` - Which dev commits have settled enough to move to main

Use `bun` for everything here, global tools included: `bun add`, `bun install`, `bunx`. Never `npm` or `npx`.

Every other command, and how each works, is in `docs/reference/build-tooling.md`.

## Which sources to trust

The code is the authority. `docs/reference/drafts-runtime.md` records Drafts behaviour the code can't show, so read it before editing. Check any claim from the rest of `docs/` against the code before relying on it.

`docs/reference/` is kept true to the code. `docs/reports/` holds dated one-time looks, and `docs/plans/` holds work in progress: both go stale, and neither describes how the code works now.

A new document goes in the place that fits what it is, never in `docs/reference/` by default: `docs/README.md` has the four places and the rule for each.

## Secrets and personal data

- Secrets live in `<name>.yaml.tpl` files and are injected with the 1Password CLI (`op inject`). Never commit keys or credentials.
- Never read rendered settings: any `.json` under `Library/Data/`, or a `.yaml` that has a `.yaml.tpl` sibling. They hold secrets and contact details. Work from the `.tpl`.
