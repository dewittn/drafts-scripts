# Type definitions

Type information for checking the Drafts scripts with `bun run typecheck`. Nothing
here is synced to Drafts or used at runtime.

| File | What it is |
|------|------------|
| `drafts.d.ts` | Official Drafts definitions, vendored and patched. Do not edit by hand. |
| `drafts-extensions.d.ts` | Project additions: globals and fixes the official file lacks. |
| `checker-shim.d.ts` | Names used only by `scripts/typecheck.ts` (see that file's header). |
| `test-runner.d.ts` | Globals `scripts/lib/simulator/library-test.ts` gives the tests in `Library/Tests/` (`loadRepoYAML`). |

## Vendored source

`drafts.d.ts` comes from
[agiletortoise/drafts-script-reference](https://github.com/agiletortoise/drafts-script-reference),
file `src/drafts.d.ts`, commit `c91a3cdf3500b2bd9c0d599882b4de09a03e1ae1`
(committed 2026-09-11, retrieved 2026-12-04). The first line of the file records the
same information.

## Patch

`scripts/update-drafts-types.ts` applies two idempotent patches. Only type positions
are rewritten. Comments are left alone.

- One-element tuples become arrays. Upstream writes `lines: [string]` where it means
  `string[]`, so `draft.lines[3]` is reported as out of range.
- `{ string: any }` becomes `{ [x: string]: any }`. Upstream declares
  `context.previewValues` and `context.configuredValues` that way, a typo for a string
  map, so `context.previewValues["link"]` is reported as missing. A merged interface in
  `drafts-extensions.d.ts` cannot change a property's type, so this is a patch.

## Refreshing

```bash
bun scripts/update-drafts-types.ts   # download upstream main, re-apply the patch
bun run typecheck                    # look for new or vanished errors
git diff types/drafts.d.ts           # review what upstream changed
```

After a refresh, check each block in `drafts-extensions.d.ts` against the new file.
If upstream fixed one of the problems it works around, delete that block.

## What `drafts-extensions.d.ts` covers

- `console`, which Drafts provides but the official file does not declare. The DOM
  lib that normally supplies it is left out on purpose.
- `Context.cancel()` and `Context.fail()` with no message. Upstream marks the message
  required while documenting it as optional.
- `FileManager.readJSON()` returning `any` instead of `object`.
- `Prompt.addButton()` taking text or a number as its value, as its own doc comment
  shows, where upstream types it `object`.
- `HTTP.request()` taking any JSON values in `data`, where upstream types it as a map
  of strings while documenting it as an object encoded into the body.
- Methods `src/Scripts/vendor/nr.js` adds to `Draft.prototype`.
- `MustacheTemplate.createWithTemplate()` and `createWithPath()` as statics. Upstream
  declares them as instance methods while documenting static use.
- `birchoutline`, the global `vendor/birchoutline.js` defines. Its webpack bundle reads
  as a CommonJS module to TypeScript, so the global is not picked up from source.

The file starts with a `/// <reference path="drafts.d.ts" />`. That makes the
official file load first, so the overloads declared here take priority.
