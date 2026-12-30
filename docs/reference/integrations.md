# External Services

How the apps and services these scripts talk to actually behave, and the workarounds the code relies on. One section per service. For Drafts itself, see [Drafts Runtime Behavior](drafts-runtime.md).

Credentials (API tokens, addresses, secrets) live in Drafts' Credentials, never in settings files. Drafts asks for each one the first time it is needed.

## Bear

`shared/libraries/bear.ts` talks to Bear through x-callback-url.

- Bear issues a separate API token on each device, so the credential is stored per device model, named `Bear (<model>)`. Ulysses works the same way. The token is sent with `open-tag`.
- By default Drafts waits for Bear's x-success, and that brings Drafts back to the front. Opening a plain URL instead (`returnToDrafts: false`, and `open-tag`) leaves Bear in front. Send to Bear and Stay uses the plain URL. Send to Bear and Return passes `open_note` and `show_window` "no" and waits for the callback. `openNote` and `showWindow` are Bear's "yes"/"no" flags.
- `grab-url` is not a read. It makes a new note from a web page. To read a note without showing it, use `open-note`, which replies with the note's text, title, tags and trash state.
- Reply shapes differ by call:
  - `open-note` sends the text as `note`, plus `identifier`, `title`, `tags` as a JSON array inside a string, and `is_trashed` as "yes" or "no".
  - `create` sends `identifier` and `title` only.
  - `search` sends one `{ note: "<JSON>" }` per result, with tags as a real array.
- Bear's API cannot remove a tag. A tag can only go by rewriting the note's text.
- `Bear.readNote()` has unit tests against Bear's documented reply but has only been run with a stub `CallbackURL`, never against Bear itself.

### Bear in the Content Pipeline: remaining work

`modules/cp/documents/BearDocument.ts` (class `BearDoc`) is built but not switched on. Nothing reaches it today. `DocumentFactory` loads it for a `BearID` record or creates it for `convertTo: note`. The only destination with `convertTo: note` is "book review" in `destinations.yaml`, and it has no `statusWhenToConvert`, so it never converts.

Before switching it on:

- Give book review a `statusWhenToConvert`, and add a `bearDoc` section under `documentFactory` in `cp/settings.yaml.tpl`. The class does not read one yet.
- `#updateTags` only appends the new tag. Bear's API cannot remove a tag, so an old status stays on the note until the text is rewritten.
- Setting `inPipeline` to false does not remove the pipeline tag, for the same reason.
- Run it on the Test Table first. `readNote()` (`open-note`) has unit tests with Bear's documented reply but has not been run against Bear.

## Ulysses

`shared/libraries/ulysses-v2.ts` talks to Ulysses through x-callback-url.

- These actions need authorization (an access token): `update-note`, `remove-note`, `remove-keywords`, `set-group-title`, `set-sheet-title`, `move`, `trash`, `get-item`, `get-root-items`, `read-sheet`. The token is stored per device model.
- `get-quick-look-url` works only in Ulysses for Mac.
- Ulysses never calls back after `trash`, so `trash()` opens the URL without waiting. Waiting would hang Drafts.
- Ulysses uses Markdown XL marks: highlights are `::text::`, comments `++text++`, deletions `||text||`. `TextUtilities.convertMarkdown` turns CriticMarkup into these. It keeps the text of additions and only the new text of substitutions, drops padding spaces inside marks, and removes empty marks.
- Ulysses escapes Markdown XL marks on any normal import. Send to Ulysses therefore copies the converted text to the clipboard. Paste it with Edit > Paste > Raw Source Block, then remove the block to keep the formatting.

## Things

- Drafts cannot read Things directly. Open projects come from an Apple Shortcut, Get Things Projects (name in `things.projectsShortcut` in `nr-settings.yaml`), whose output is `{"projects": [{"title": "...", "id": "..."}, ...]}`.
- Area and tag names in `nr-settings.yaml` (`things.areas`, `things.tags`, `lunchReminders.area`) must be spelled exactly as they are named in Things.
- A Things to-do has no area field. It goes in an area through its list (`listID` or `list`). Things Parser and Lunch Reminders both rely on this.
- Things headings hold no notes, so Things Parser puts notes under a heading on the project, in order.
- When another open project has the same title, Insert Things Project writes `@listID(id)` instead of `@project(title)`, so the to-do lands in the project picked.
- `@when(2026-10-28@14:15)`, a time after the day, makes Things set a reminder at that time. Deadlines have no time, so `@due` drops any picked time.
- Things Parser waits for Things to return to Drafts (callback), so actions queued after it run in Drafts.

### Things Parser and Birch

Things Parser reads the draft with Birch (`vendor/birchoutline.js`), which has its own rules:

- A note line ending in ":" reads as a project. Inside a to-do, Things Parser keeps it as a note, with any lines under it.
- Blank lines read as empty notes, so blank lines before and after note text are dropped.
- A blank `- ` line keeps the dash as its text (its title reads "-"), so it is treated as no task.

Things Parser fills a Mustache template first with `MustachePrompt`, adapted from Things Parser 3 by pdavisonreiber. Tag forms, all optional and combinable:

| Tag | Prompt field |
|---|---|
| `{{name}}` | Text field |
| `{{date:name}}` | Date picker, rendered with `dateFormat` |
| `{{bool:name}}` | Switch, for `{{#name}}...{{/name}}` sections |
| `{{#name}}` | Section. A comma list typed in becomes an array |
| `{{^name}}` | Inverted section |
| `{{date:name+1w}}` | The date offset by days (`d`), weeks (`w`) or months (`m`) |

Adding months keeps the day of the month, or uses the month's last day when that month is too short.

## NocoDB

NocoDB is the Content Pipeline's database (`shared/libraries/nocodb.ts`, `modules/cp/databases/NocoDB.ts`).

- Unknown fields make NocoDB answer HTTP 422. Before saving, `NocoController` removes fields that are not in the table's `defaultFields`.
- The v3 API takes a list of `{ id }` objects for delete, but Drafts' `HTTP` sends an array body that NocoDB rejects with 400. `delete()` sends one request per record.
- When a draft has a NocoDB record but no destination tag, NocoDB is taken as right: `BaseManager.restoreMissingDestination()` asks with the destination picker set to the record's destination, and cancelling changes neither the draft nor NocoDB. The owner's reason (2026-12-06): a tag is easier to lose from a draft than a NocoDB entry is to change.
- Recent Records never hold two entries for one document. Converting a draft replaces its entry with the new sheet's.
- Recent Records entries are matched by document ID, not record ID. A document opened from a menu has no database record ID, and older entries keep the ID in `fields.DraftsID` or `fields.UlyssesID` instead of `fields.docID`.

## Kutt

`shared/libraries/kutt.ts` is the link shortener behind Shorten Link, Find Short Link, Edit Short Link and Sync Kutt Links.

- The Kutt address in Drafts' Credentials should be Kutt's default domain (its `DEFAULT_DOMAIN`), because the address's host is treated as the default short-link domain.
- Kutt returns at most 50 links per list request.
- Kutt ignores blank values on update. A field can be changed but not cleared, so Edit Short Link can change a description but not remove it, and blank fields are left out of the update.
- A rejected request comes back as `{ error: "..." }`. A request that never reached Kutt has the reason in `response.error` instead.
- Kutt's reply to an update can give a custom-domain link the default domain, so the short link is worked out locally.
- The Shorten Link description is sent only when a new link is made. An existing link for the same page keeps its own description.
- A short address typed in Shorten Link is sent as Kutt's `customurl` with `reuse: false`, so it always makes a new link with that address, even when the page already has one. Kutt refuses an address that is already in use.

## Fastmail

- Creating a Fastmail draft needs only the JMAP mail scope, not submission, so the API token can be limited to mail access.
- Fastmail matches the From address to the user's identity when the draft is opened.

## Gmail

Drafts' built-in `GmailMessage` can only send, and the Gmail API needs a Google Cloud app whose sign-in expires weekly until it is verified. Send to Gmail instead posts to a Google Apps Script web app, which can create a real draft with neither.

`scripts/gmail-drafts/Code.gs` is that web app. It is Google Apps Script, not a Drafts script: it runs on Google's servers as the account that deployed it. The file in the repo is the tracked copy. Changes must be pasted into the Apps Script project and redeployed.

To deploy, at script.google.com:

1. Create a project and paste `Code.gs` in.
2. Project Settings > Script Properties: add `SECRET` with a long random value.
3. Deploy > New deployment > Web app. Execute as: Me. Access: Anyone. Drafts cannot sign in to Google, so `SECRET` is what guards the address.
4. Approve the permissions. Google warns that the app is unverified, which is expected for your own script.
5. Run Send to Gmail. Drafts asks for the web app URL and the secret once per device (credential "Gmail Drafts").

Other behaviour:

- The web app replies in JSON, but Google answers with an HTML page when the deployment is wrong or the script crashed. `gmail.ts` then logs the page and reports that the web app did not create a draft.
- A `CC:` line in the draft, read like `To:`, becomes the draft's CC (`cc` in the request). Fastmail sends it as the JMAP `cc` field. The web app echoes `cc` back. A web app deployed before 2026-12-01 ignores it, so Send to Gmail reports an error when CC was asked for and not confirmed: redeploy `Code.gs`.
- Recipient names are quoted in the To header, because a comma in a name would otherwise split the recipient list.
- After creating the draft, Send to Gmail asks whether to open Gmail. Yes opens the Gmail app on iPhone and iPad (`gmail.draftsAppURL` in `nr-settings.yaml`) and the web Drafts folder on a Mac (`gmail.draftsURL`, ending `/mail/u/0/#drafts`). The number after `/u/` is the account's position among those signed in to the browser, from 0.

## Morning Pages webhook

`shared/libraries/MorningPagesWebhook.ts` tells the owner's assistant that Morning Pages are saved. The Morning Pages Webhook action runs it, and Morning Pages queues that action last, after the to-dos and Day One. The assistant also checks at a set time, so a missed webhook costs little and is not retried.

- It is a `POST` with an empty body and no page text. `X-Webhook-Timestamp` is the time in whole unix seconds. `X-Webhook-Signature-V2` is the lowercase hex HMAC-SHA256 of the timestamp and a full stop (`1798650000.`), keyed with the secret.
- The server answers 202 when it accepts. A wrong signature, or a clock more than 5 minutes off, gets a 404, so a 404 can mean the secret is wrong as well as the address.
- The address and secret are in the "Morning Pages Webhook" credential, which Drafts asks for once on each device. The repo is public, so neither is written here or in a test.
- Every failure shows one warning and logs the reason. It never cancels, fails or makes an error draft. A reason that names the address or the secret is left out of the log.
- Redirects are not followed, because a followed one could answer 200 without the webhook being accepted.

## Language models

`shared/libraries/LanguageModel.ts` writes generated text, such as the weekly email's opening. BVR configures it with `languageModel` in `bvr/settings.yaml.tpl`, and Clean Up Query Tracker with `queryTracker.languageModel` in `nr-settings.yaml`. Removing BVR's key skips generated text.

- `{ provider: "apple", mode }` uses Drafts' `ModelSession` (iOS and macOS 27, Apple Intelligence) with Drafts' tools turned off. `mode` is `onDevice` (the default), `pcc` (Private Cloud Compute), or another mode `ModelSession.availableModes()` lists.
- `{ provider: "anthropic", model, maxTokens, thinking }` uses Drafts' `AnthropicAI`. The API key lives in Drafts' credentials. `thinking` is sent as the API's thinking type (`"thinking": { "type": <thinking> }`); left out, the model's default applies. The value that turns thinking off depends on the model: Haiku 5.5 takes `disabled`, and Sonnet 5.5 refuses `disabled` and takes `between_tools` (Clean Up Query Tracker's first run in Drafts, 2026-12-11). With `between_tools`, Sonnet 5.5 cleaned up a full weekly QueryTracker email (18 agents in, 11 out) within the time Drafts waits for `AnthropicAI.request()` (verified in Drafts 2026-12-11).
- Both take optional `instructions` (a list of strings) and `temperature`.
- Use `AnthropicAI.request()`, not `quickPrompt()`. Newer models such as Haiku 5.5 can open the reply with a thinking block, and `quickPrompt` reads only the first block, so it returns nothing.
- Thinking counts toward `max_tokens`. A limit of 1024 cut off a two-sentence reply on 2026-11-06, hence the 4096 default.
- The weekly summary prompt spells the record out ("7 wins, 2 losses, 1 draw") so the model does not have to guess what "7-2-1" means.

## Google Forms

BVR fills in school forms (`bvr/forms.yaml`; see [BVR Settings](bvr-settings.md#formsyaml)). `bun run gform` reads a form's structure (see [Build and Tooling](build-tooling.md#google-form-tool)).

- A form's `viewform` page carries `var FB_PUBLIC_LOAD_DATA_ = [...];`. In it, `d[3]` is the form title and `d[1][1]` the items, each `[itemId, title, description, typeCode, answers, ...]`. `answers` is a list of `[entryId, options, required, ...]`, and each option is `[value, ?, goToSectionId, ...]`.
- Type 8 is a section break, which starts a new page. Items without answers are display only. A grid has one answer entry per row.
- A direct submit needs a `pageHistory` listing every page from 0. That only fits a form read straight through, without branching.
- A checkbox accepts only its exact option text. The US attendance form's "All athletes are present" box takes `Yes, all the athletes are present` character for character, as listed in `forms.yaml`.
- `baseFormURL()` in `scripts/lib/gform.ts` matches `GoogleForm.baseURL` in the Drafts scripts: it drops the query string, a trailing `/viewform`, `/formResponse` or `/edit`, and the trailing slash. A `forms.gle` link is fetched as is and redirects.

## Known issues

See [bug-backlog.md](../plans/bug-backlog.md).
