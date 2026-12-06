# How Ghost Makes a Slug

`TextUtilities.convertTitleToSlug()` is meant to give the slug Ghost would give the same title. This records what Ghost does, read from its source and run through its real package on 2026-12-06. Where the two differ, the converter is wrong.

## Where Ghost's code lives

| Piece | Repo and path | Version read |
|---|---|---|
| `slugify` | TryGhost/SDK, `packages/string/lib/slugify.js` | `@tryghost/string` 0.3.9, which Ghost pins. The file has not changed since 2019 apart from tooling |
| `stripInvisibleChars` | TryGhost/SDK, `packages/string/lib/strip-invisible-chars.js` | same |
| Its tests | TryGhost/SDK, `packages/string/test/slugify.test.js` | same |
| `generateSlug` | TryGhost/Ghost, `ghost/core/server/models/base/plugins/generate-slug.js` | Ghost 6.81 |

`slugify` depends on the `unidecode` package (1.1.0), which turns any Unicode text into ASCII.

## The steps, in order

1. Nothing, or an empty title, becomes an empty string.
2. Invisible characters are deleted: control characters, the soft hyphen, zero-width characters and the byte order mark. Tabs and line breaks are control characters, so they are deleted here and the words on either side join up. They never become hyphens.
3. `£` becomes a hyphen.
4. `unidecode` turns everything into ASCII (table below).
5. Each of these becomes a hyphen: any whitespace, and `. @ : / ? # [ ] ! $ & ( ) * + , ; = \ % < > | ^ ~ " { }` and the backtick.
6. Straight apostrophes are deleted.
7. The text is lowercased.
8. Runs of hyphens become one, then one hyphen is removed from the end and one from the start.
9. The result is trimmed.

Only `a` to `z`, `0` to `9`, the hyphen and the underscore can be left. The underscore is kept.

What `unidecode` does in step 4:

| Input | Becomes | In the slug |
|---|---|---|
| Accented Latin letters (é, Ü, ñ) | the plain letter | `e`, `u`, `n` |
| ß, Æ, Ø | `ss`, `AE`, `O` | `ss`, `ae`, `o` |
| Curly apostrophes ’ ‘ and ´ ′ | `'` | deleted, so the word joins up |
| Curly quotes “ ” | `"` | a hyphen |
| Em dash, en dash | `--`, `-` | a hyphen |
| Ellipsis … | `...` | a hyphen |
| `&` | unchanged | a hyphen; never "and" |
| Emoji | nothing | dropped |
| Chinese and Japanese characters | Pinyin, one word per character | `日本語` gives `ri-ben-yu` |
| Cyrillic, Korean, Arabic | romanised | `Привет мир` gives `privet-mir` |
| €, ×, ½, ™, © | `EUR`, `x`, `1/2`, `tm`, `(c)` | `eur`, `x`, `1-2`, `tm`, `c` |
| Non-breaking space | a space | a hyphen |

## What Ghost adds when it saves a post

These happen in Ghost itself, after `slugify`. The converter does not need them, but a slug sent to Ghost can still come back changed for these reasons. Read from `generate-slug.js`, not run.

- A slug longer than 185 characters is cut to 185. The cut is not tidied, so it can end in a hyphen.
- `ghost`, `rss` and `amp` are protected and get `-post` added.
- An empty slug becomes `post`.
- A slug another post or page already has gets `-2`, `-3` and so on.
- A slug sent through the Admin API is run through `slugify` again.

## Titles and the slugs Ghost gives

Every row was run through `@tryghost/string` 0.3.9 with `unidecode` 1.1.0. Use them as the converter's test table.

| Title | Slug |
|---|---|
| `What’s Next` | `whats-next` |
| `What's Next` | `whats-next` |
| ` leading and trailing ` | `leading-and-trailing` |
| `Title - Subtitle` | `title-subtitle` |
| `Title — Subtitle` | `title-subtitle` |
| `Title – Subtitle` | `title-subtitle` |
| `Version 2.0` | `version-2-0` |
| `Rock & Roll` | `rock-roll` |
| `A/B Testing` | `a-b-testing` |
| `Hello, World!` | `hello-world` |
| `édition spéciale` | `edition-speciale` |
| `Ünïcödé` | `unicode` |
| `100% Done` | `100-done` |
| `C++ & C#` | `c-c` |
| `tabs<tab>and<newline>newlines` | `tabsandnewlines` |
| `multiple   spaces` | `multiple-spaces` |
| `under_score` | `under_score` |
| `MiXeD CaSe` | `mixed-case` |
| `trailing-hyphen-` | `trailing-hyphen` |
| `(parentheses)` | `parentheses` |
| `question?` | `question` |
| `colon: here` | `colon-here` |
| `emoji 🎉 party` | `emoji-party` |
| `日本語` | `ri-ben-yu` |
| `it's "quoted"` | `its-quoted` |
| `semi;colon` | `semi-colon` |
| `plus+sign` | `plus-sign` |
| `star*` | `star` |
| `“Curly” quotes` | `curly-quotes` |
| `‘single’ curly` | `single-curly` |
| `It’s the “Best” — Really` | `its-the-best-really` |
| `Ellipsis… here` | `ellipsis-here` |
| `l'été` and `l’été` | `lete` |
| `don´t` | `dont` |
| `Straße` | `strasse` |
| `naïve café` | `naive-cafe` |
| `Ñandú` | `nandu` |
| `Æon Øre` | `aeon-ore` |
| `über-cool` | `uber-cool` |
| `Привет мир` | `privet-mir` |
| `£5 deal` | `5-deal` |
| `€5 deal` | `eur5-deal` |
| `$100` | `100` |
| `5 × 5` | `5-x-5` |
| `½ price` | `1-2-price` |
| `™ and ©` | `tm-and-c` |
| `a.b.c` | `a-b-c` |
| a non-breaking space between two words | `non-breaking` |
| a zero-width space inside a word | the word, joined |
| `back` + backtick + `tick`, `tilde~x`, `at@sign`, `eq=uals` | `back-tick`, `tilde-x`, `at-sign`, `eq-uals` |
| `x<y>z`, `a\|b`, `a^b` | `x-y-z`, `a-b`, `a-b` |
| `{curly}`, `[square]` | `curly`, `square` |
| `dash--double` | `dash-double` |
| `-leading`, `--leading-two`, `trailing--` | `leading`, `leading-two`, `trailing` |
| `🎉`, an empty title, three spaces, `---` | empty (Ghost then makes it `post`) |

Three rows are easy to get wrong: tabs and line breaks join words with no hyphen, `£` becomes a hyphen while `€` becomes `eur`, and curly apostrophes vanish like straight ones.

## How far the converter goes

Decided 2026-12-06: the converter carries a short table of its own, not `unidecode`'s. It covers accented Latin letters, curly quotes and apostrophes, dashes, the ellipsis and common symbols, which is everything in the table above except the rows in other alphabets (`日本語`, `Привет мир`). The owner's titles are in English and Spanish. A character the table does not know is dropped.

Accented letters are not listed one by one. The converter splits each letter from its accent (Unicode NFD) and drops the accent, so `é` gives `e` and `Ñ` gives `n`. The table lists only what that misses: letters with no accent to drop (`ß`, `æ`, `ø`, `œ`, `ł` and a few more), quotes, apostrophes, dashes, the ellipsis and the symbols. Invisible characters are every control and format character in Unicode, which takes in the soft hyphen, the zero-width characters and the byte order mark.

## A slug already in NocoDB is kept

A document whose NocoDB record already has a slug sends that slug back on every update. Only a record with no slug gets one from the converter, so a change to the converter or to a title never moves a published post's URL.

## The destination's prefix

Two settings on a destination in `Library/Data/cp/destinations.yaml` handle a series prefix such as "Author Update: ".

| Key | What it does |
|---|---|
| `scrubText` | The prefix. Matched as plain text, in any case, only at the start of the title. The slug is always made from the title without it, because a Ghost collection gives each series its own path (`author-update/<slug>/`). |
| `keepPrefixInTitle` | `true` keeps the prefix in the title the pipeline shows and saves: the recent records list in Drafts and the Title in NocoDB. Left out, the prefix is hidden there too. Author Update sets it, because "December 2026" on its own is hard to recognise. |

`Destinations.shownTitle()` and `Destinations.slugFor()` apply both. Each document's `scrubbedTitle` is the shown title.
