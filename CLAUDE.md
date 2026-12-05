# CLAUDE.md

JavaScript actions, scripts and templates for the [Drafts app](https://getdrafts.com), synced to iCloud. NocoDB is the data source.

Scripts and actions live in `src/Scripts/` and `src/Actions/`. `Library/Scripts/` and `Library/Actions/` are their gitignored build output: never edit them. The rest of `Library/` (data, templates, tests) is source.

## Commands

- `bun run build` - Build `src/` into `Library/Scripts/` and `Library/Actions/` (`.ts` transpiled, everything else copied), with no push
- `bun run sync` - Pull runtime JSON from iCloud, inject secrets, build YAML to JSON, build `src/`, push `Library/` to iCloud, then delete the rendered `.yaml` files. `DRAFTS_DEST=<dir> bun run sync` sends it to a scratch folder instead
- `bun run test [filter] [--all] [--record]` - Unit tests and simulator flow tests under Bun. Tests that need Drafts objects are reported as "needs Drafts" and run in the app. `--record` rewrites the flow recordings; read the diff before committing
- `bun run test:scripts` - `bun test` suites for the tooling in `scripts/`
- `bun run typecheck` - Fails only on errors not in `scripts/typecheck-baseline.json`
- `bun run lint` - Project lint rules; fails only on violations not in `eslint-suppressions.json`
- `bun run checkpoint [promote]` - Which dev commits have settled enough to move to main

Use `bun` for everything here, global tools included: `bun add`, `bun install`, `bunx`. Never `npm` or `npx`.

Every other command, and how each works, is in `docs/reference/build-tooling.md`.

## Which sources to trust

The code is the authority. `docs/reference/drafts-runtime.md` records Drafts behaviour the code can't show, so read it before editing. The rest of `docs/` is the user's reference: check any claim from it against the code before relying on it.

## Secrets and personal data

- Secrets live in `<name>.yaml.tpl` files and are injected with the 1Password CLI (`op inject`). Never commit keys or credentials.
- Never read rendered settings: any `.json` under `Library/Data/`, or a `.yaml` that has a `.yaml.tpl` sibling. They hold secrets and contact details. Work from the `.tpl`.
