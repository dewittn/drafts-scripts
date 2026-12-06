# BVR Team File

Each BVR team has one runtime file holding all of its seasons. It replaced
`records.json` and `practicePlans.json`, which the Drafts scripts stopped reading
on 2026-12-05; only the `bvr:migrate` commands below still use them. Drafts
writes the team file, it lives in iCloud, and it is never in git.

```
<Drafts>/Library/Data/bvr/teams/<teamID>.json
```

The folder name comes from `teamFilesDir` in `Library/Data/bvr/settings.yaml.tpl`.
The Drafts scripts read it through `BVR.teamFilePath()`, and `bvr:migrate`
reads the same key from the template.

## Why a JSON file per team

Drafts has no database API: `FileManager` reads and writes strings and JSON,
nothing more. NocoDB was the other option and was turned down, because these
actions run on the sideline, on the bus and in gyms with bad reception, and a
second write path would have to be kept consistent. It is worth revisiting
only for reporting across seasons.

The file is per team, not per season, so starting a season never creates a
file. A team adds roughly 17 KB a season. If a file ever grows awkward,
retired seasons can move to an archive file without changing the current
file's shape.

## Schema (version 1)

```json
{
  "schemaVersion": 1,
  "teamID": "msg-soccer",
  "currentSeason": "2026-fall",
  "seasons": {
    "2026-fall": {
      "label": "2026 Fall",
      "startDate": "2026-08-31",
      "endDate": null,
      "formURLs": {},
      "recipients": null,
      "coaches": null,
      "ccStaff": null,
      "attendanceDraftID": null,
      "teamEmailsDraftID": null,
      "seasonRecordDraftID": "0A1B2C3D-...",
      "games": [],
      "practicePlans": { "W1": "4E5F6A7B-..." }
    }
  }
}
```

| Key | Type | Meaning |
|---|---|---|
| `schemaVersion` | `1` | Bumped when the shape changes incompatibly |
| `teamID` | string | Matches `id` in `teams.yaml` |
| `currentSeason` | string or null | Key into `seasons`. Every action works on this season |
| `seasons` | object | One entry per season, keyed by season ID |

Each season entry:

| Key | Type | Meaning |
|---|---|---|
| `label` | string | Display name, used by the `current_season_label` template tag |
| `startDate` | `YYYY-MM-DD` or null | Week 1 of the practice-plan counter. Null falls back to `startDate` in `teams.yaml` |
| `endDate` | `YYYY-MM-DD` or null | The season's last day. The team picker lists a team only while its current season has not passed this date; null keeps it listed (see "Choosing a team") |
| `formURLs` | object | Form name (from `forms.yaml`) to a link for this team's season only, overriding the term's shared link (see "Form links"). Usually empty. Files written before this key carry `formURL: null`, which reads as `{}` and is dropped on the first save |
| `recipients` | object or null | `{ attendance: [initials], gameReport: [initials] }`, either key optional: who gets this season's attendance and score messages, replacing the team's lists (`teams.yaml`, else the level). Only the lists change; message type, text, cc, and subject stay with the level or team, so for an email level `attendance` replaces `recipients` and leaves `ccRecipients` alone. Upper school sends no attendance message now (it uses the attendance form), so its `attendance` list is empty and unused. Null (the usual case) keeps the defaults, so a change to the level still reaches the team |
| `coaches` | object or null | `{ head: initials, assistants: [initials] }`, either key optional: this season's coaches, replacing the team's `headCoach` and `assistantCoaches` (`teams.yaml`, else `headCoach` in `settings.yaml.tpl`) key by key. They give the `hc_` and `ac_` template tags and the weekly email sign-off. Set by Edit Season; missing in older files, which reads as null (the team's coaches) |
| `ccStaff` | string[] or null | Initials of the staff copied on Email Team, resolved to addresses through `staff.yaml.tpl` when the email is made. Set by Edit Season; null (or missing in older files) copies no one |
| `attendanceDraftID` | string or null | The season's roster draft. Record Attendance and Update Roster use it first, then `attendanceDraftID` in `teams.yaml`. An empty string, left by an old migration, means no draft, the same as null |
| `teamEmailsDraftID` | string or null | The season's team email list (`## Player Emails` and `## Parent Emails`). Email Team creates it the first time it runs in a season |
| `seasonRecordDraftID` | string or null | The season record draft. Copied verbatim from `records.json`, so an old `""` stays `""` |
| `games` | Game[] | Exactly what `Game.toJSON()` writes, unchanged from `records.json`. Every game has a `date`; Submit Game Report, Edit Game and Weekly Email name a game without one and stop. Matched by `draftID`; a game without one is matched by its whole content, and repeats keep their count. Which game report steps have finished is in `submittedSteps` (see "Game report steps") |
| `practicePlans` | object | Week key (`W7`) to practice plan draft ID |

## Game report steps

Submit Game Report has three steps, and each game records which have finished:

```json
{ "submitted": false, "submittedSteps": { "message": true, "form": false, "shortcut": true } }
```

- `message`: every game report message with text was sent. A cancelled Messages or Mail
  window leaves it unfinished. With several messages, one cancelled leaves the step
  unfinished, and the next run sends all of them again. A message that renders empty is
  skipped, and a team with no message has the step finish with nothing sent.
- `form`: every score form the team submits was opened and answered Yes at "Google Form
  Submitted". No or cancel leaves it unfinished, and so does a form with no link for the
  season (the link prompt left blank). The next run asks for the link again. A team with
  no forms has the step finish.
- `shortcut`: Complete Game Day Tasks returned `true`. A timeout, cancel or error leaves it
  unfinished.

`submitted` is true only when all three are, and Drafts writes it beside `submittedSteps`
so older code still reads the game correctly. A step only ever goes from unfinished to
finished: doing a step again on a submitted game never unfinishes it. Record Game Score
starts a new game with all three unfinished. The team file is saved after each step that
runs, so a text that went out is on record before the form or the shortcut.

A game saved before steps were tracked has only `submitted`. `submitted: true` reads as all
three finished, and `submitted: false` or missing as none, so no migration is needed. The
first submit writes `submittedSteps`.

A run on a game that is not fully submitted does only the unfinished steps, in order, and
asks nothing about resubmitting. On a fully submitted game it asks once, with a check box
per step and none checked, and runs only the checked ones; cancelling runs nothing. A game
report message set up wrong stops the run before anything is sent, but only when the
message step is going to run.

Edit Game offers to re-send the texts only when the message step has finished, and to
reopen the forms only when the form step has. An unfinished step goes out with the new
score on the next Submit Game Report.

## Submit Game Report Test

Submit Game Report Test (`submit-game-report-test.js`) runs the real Submit Game Report steps on a test game, so a change can be tried in Drafts without a real game. `GameReportSubmission` takes a `GameReportTarget` that says where the messages go, which forms open and where the game is saved. Submit Game Report uses `GameReportSubmission.seasonRecord` (the season's recipients, the team file and the season record draft). The test uses `GameReportTest`, which changes three things:

- The game lives in its own file, `gameReportTestFile` in `settings.yaml.tpl` (`<Drafts>/Library/Data/bvr/tests/game-report-test.json`), keyed by team ID and read and written through `DataFile` like a team file. It is never written to the team file, the season record or the season record draft. push leaves `Library/Data/bvr/tests/` alone, as it does the team files.
- Every message is built as usual, then sent only to the season's head coach: a text to the coach's cell, an email to the coach's email, with no CC. A head coach without the cell or email a message needs, or a season with no head coach, stops the run with one error before anything is sent.
- Forms open prefilled for review, never submitted directly, even for a form with `postData: true`. The opponent reads "TEST - do not submit".

The shortcut runs as usual.

Which test game a run uses depends on the draft it is run from. Run from the team's saved test report, in the trash or not, it continues that game, so its steps carry over like a real game's. Run from any other draft, it makes a new one and replaces the team's saved test game: today's game, recorded, with the opponent, location and score in `ui.yaml` (`gameReportTest.game`) and no step finished. Its report comes from the team's game report template, and is flagged and tagged as test data (`gameReportTest.mark`), archived and saved, but not opened yet.

Every run that gets as far as a test game ends the same way, even when it stopped before any step ran:

1. The report goes to the trash, then opens in the editor. When the run started from the report, it is the global `draft`, so it is trashed through that object and is already open. A new report is trashed before it is opened, never after, so the editor has no untrashed copy to write back (see [Drafts Runtime Behavior](drafts-runtime.md)).
2. One dialog (`gameReportTest.summary`) sums up the run. It says whether the game is new or continued, names the steps done before this run, and gives the outcome of each step this run did, read from the game's steps before and after: messages sent or not, the form answered Yes or not, the shortcut ran or not. A fully submitted game only says the checked steps ran again, because a finished step stays finished. A run that stopped before any step ran (a cancelled prompt, or an error already shown) says so. The dialog ends by saying the report is in the trash: run the test again from it to continue, or from any other draft to start over.

`GameReportTest` knows a step ran because `GameReportSubmission` calls the target's `save()` after each one. Nothing in the production path changed for the summary.

## Season IDs

A season ID is an explicit string, decoupled from the calendar year.

- Migrated seasons are `<year>-<season>`, with `season` from `teams.yaml`
  (`2026-fall`, `2025-spring`). A team without `season` gets the bare year.
- Start New Season accepts any `<year>-<name>`, so a winter sport can use
  `2026-winter` or `2026-27`. A name without a leading year is refused and the
  prompt asks again, because the old files key seasons by that year.
- The label is derived from the ID: `2026-fall` reads `2026 Fall`. Any other
  shape is its own label.
- The old code keys seasons by calendar year. A reverse run files each season
  under the year its ID starts with, so `2026-27` lands under `2026`.

## Validity

A team file is usable only if it is a JSON object with `schemaVersion: 1`, a
non-empty `teamID`, a `seasons` object, and a `currentSeason` that is null or
a string. A half-synced iCloud copy reads as null or empty and fails this.
`TeamFileStore.validate` (Drafts) and `teamFileProblem` (`bvr:migrate`) make
the same checks, pinned by `Library/Tests/fixtures/bvr/schema-cases.json`.

- In Drafts, an unusable team file stops the action with an error. There is
  no fallback to `records.json` and nothing is written. `TeamFileStore` also
  refuses to save anything that would not load back.
- `bvr:migrate` stops before backing up or writing if any team file is
  unusable.

## How the Drafts scripts read it

`Season` loads the team file once per run, and `PracticePlan` and `Game` go
through it. The `current_season` template tag is the season ID (`2026-fall`)
and `current_season_label` is the label.

A team with no team file gets a new, empty one in memory. Start New Season
fills it in and saves it, which creates the file. Every action that needs a
season stops before any prompt with "<team> has no team file. Run Start New
Season first." Nothing writes the empty file until Start New Season saves it.

A team file with no current season (`currentSeason: null`) stops every action
that works on the season (Record Game Score, Submit Game Report, Edit Game,
the practice plan actions, Email Team, Edit Season, Update Roster, Welcome
Letter, Submit Game Report Test) once the team is chosen and before any other
prompt, with a message to run Start New Season. Weekly Email and Cancel Game
stop the same way, after asking for the week or the game.
`Season.ensureCurrentSeason()` makes the check and gives this message and the
no-team-file one. The season template tags render empty.

Start New Season shows one prompt: the season ID, then the same fields as
Edit Season, with the same labels in the same order (the shared `seasonForm`
section of `ui.yaml`, built by `SeasonForm`). The season ID is prefilled with
`<year>-<season>` and re-asked, with everything typed kept, up to three times
when it has no leading year or when a list names initials that are not in
`staff.yaml.tpl`. The other fields start as follows:

- **Name** is blank, meaning the label derived from the ID. A typed name is
  saved as the season's `label`.
- **First Day** is the coming Monday, or today when run on a Monday. **Has a
  last day** is off, and the last day is saved only when it is on.
- **Form links.** One field per score form the team submits (from its level or
  `forms` in `teams.yaml`), filled with the link the suggested season's term
  already shares. A link that differs from the term's is saved for the term,
  or on the season when its ID has no term. A blank field means no link yet;
  it is asked for at Submit Game Report. When the season typed is in another
  term than the suggested one, links left as shown are not saved for it, and a
  message says so.
- **Who gets messages, coaches, CC on team emails** are carried forward from
  the current season, else the team default, marked "(team default)" as in
  Edit Season. A blank recipient or coach field means the team default, and
  a blank CC copies no one. A recipient list that differs from the default
  in any order is saved in `recipients`, and coaches that differ from the
  team's (assistants in order) in `coaches`; otherwise they stay null.
- **Roster draft.** The line names the team's roster draft in use (the
  current season's, else `teams.yaml`'s). With "Start a new roster draft"
  off, the new season keeps it; on, or when the team has none, a new one is
  made from `bvr/attendance.md` (override: `templates.attendance` in
  `teams.yaml`), tagged with the team's `defaultTag`, titled
  `# Attendance: <abbr> <season label>`, with its `_For:` line set to today,
  and opened in the editor. The template fills these in itself with the
  `[[team_abbr]]`, `[[season_label]]`, and `[[date|%Y-%m-%d]]` tags, so an
  override template needs them too.

Start New Season with the name of a season that already exists completes it
instead of refusing: it becomes current, keeps its own start date (or takes
the typed one), takes typed links only for forms that have none, gets a
season record draft if it has none, and a roster draft (by the switch) if it
has none. Its other details are left as they are, and the message says to
change them with Edit Season. This covers a season `bvr:migrate` created from
`teams.yaml` before its first game. Practice plan actions on a season with no
start date, on a team with none in `teams.yaml` either, stop with a message
instead of counting weeks.

Start New Season Dry Run (`start-new-season-dry-run.js`) shows the same
prompt and checks, then one page listing what would be saved, and saves,
creates and opens nothing. For a season that already exists, the page says
only that Start New Season would make it current and fill in what is
missing.

A kept roster still carries last season's title. Update Roster, run any time
after Start New Season, retitles it for the current season and moves every
`(grade)` up one, after showing the result. A roster already titled for the
current season counts as updated, so running it twice changes nothing.

## Form links

The athletic department issues one link per score form per term each year,
and every team playing that term uses it. So links are shared per term, in
one runtime file beside the team files:

```
<Drafts>/Library/Data/bvr/formLinks.json     (name from formLinksFile in settings.yaml.tpl)

{
  "schemaVersion": 1,
  "terms": {
    "2026-fall":   { "varsity-score-report": "https://docs.google.com/forms/d/e/..." },
    "2026-winter": { "varsity-score-report": "https://docs.google.com/forms/d/e/..." }
  }
}
```

- **Term.** A season's term is its ID when the ID is `<year>-fall`,
  `<year>-winter`, or `<year>-spring` (any case, stored lowercase). Any other
  ID (`2026-27`) has no term, and its links live on the season, in
  `formURLs`.
- **Lookup order** when a form is submitted: the season's own `formURLs`
  entry (an override), then the term's shared link, then a prompt. A link
  given at the prompt is saved for the term when the season has one, else on
  the season.
- **The attendance form** (`us-attendance`, named by `attendance.form` in
  `levels/us.yaml`) uses the same links. It is not one of the team's score
  forms, so Start New Season and Edit Season do not list it; Record
  Attendance asks for it the first time it runs in a term. A team with no
  current season stops there, with the Start New Season message, and its
  draft is not marked submitted. The form is only ever opened prefilled
  (`viewform`), and the draft is marked submitted once the coach says it
  was sent.
- **Overrides** exist only if one is already in a team file; nothing in
  Drafts creates one. Edit Season changes an override in place.
- **Moving older links up.** A link saved on a season before sharing existed
  moves to the term the first time the season's links are used (Submit Game
  Report, Start New Season, Edit Season) if the term has none for that form.
  It is then removed from the season, with one save of each file. A season
  link that differs from the term's stays, as an override. The migrate
  scripts never read or write `formLinks.json`; this happens only in Drafts.
- **Validity and the build.** The same rules as team files: a missing file
  starts empty and is written on first save, an unusable one stops the
  action, and `bun run sync` pulls it but never pushes it.
  `bun run bvr:backup` copies it with the other JSON.

## Commands

```bash
bun run bvr:backup                          # copy the runtime JSON to ~/Backups/drafts-bvr/<stamp>/
bun run bvr:migrate --dry-run               # show what forward would write
bun run bvr:migrate                         # back up, then write teams/<id>.json
bun run bvr:migrate --verify                # is everything in the old files in the team files?
bun run bvr:migrate --reverse --out ~/tmp/bvr-reverse    # rebuild the old files for main
```

All of them take `DRAFTS_DEST=<scratch Drafts folder>` to work away from
iCloud. Output is counts and draft IDs only, never game contents.

### Forward

Reads `records.json`, `practicePlans.json`, and the committed `teams.yaml`,
and writes one team file per team in `teams.yaml`. It never changes the old
files, and it backs up the data folder before writing.

- Bare-array seasons from 2024 become ordinary entries with
  `seasonRecordDraftID: null`.
- `2026W7` in `practicePlans.json` becomes `W7` in season `2026-<season>`.
- The `teams.yaml` `startDate` goes on the season of the same year. Older
  seasons get null. The season `teams.yaml` describes is created even if it
  has no games yet.
- Once a team file has a current season, a re-run does not add the
  `teams.yaml` season beside it, so a season started under another name does
  not gain an empty sibling.
- `currentSeason` is the newest season that has started, counting a season
  without a start date from Jan 1 of its year. If every season is still ahead,
  it is the earliest upcoming one.
- Teams in the old files but not in `teams.yaml` are reported and skipped.

**Re-running is safe.** Existing team files are the starting point. Games are
matched by `draftID` and plans by week key. Anything the team file lacks is
added, and anything already in the team file wins, so a game recorded or
updated on the branch is never overwritten or dropped. An existing
`currentSeason` is kept. One consequence: an edit made on `main` to a game the
team file already has (marking it submitted, say) is not carried forward.
`--verify` lists such games under "different in team file".

### Verify

Rebuilds the old files from the team files alone and compares them with the
real ones, per team and year, pairing games key by key so a duplicate that
went missing is caught. A game counts as different only if its content
differs; key order is ignored. It lists draft IDs missing from or different in
the team files, practice-plan keys likewise, and counts games that exist only
in the team file. Exits 1 when anything differs.

### Reverse

Lays the team files over the current `records.json` and `practicePlans.json`
and writes the result to `--out`. Team-file games and plans win, and games
only the old files have are kept, as are teams and keys the team files do not
cover. Seasons come back in the object form even when they started as bare
arrays.

- Seasons are applied in start-date order. When two land in the same year
  (`2026-fall` and a `2026-winter` starting in November), their games merge
  and the later season's practice-plan weeks and season record draft win. A
  warning names both.
- A season whose ID has no leading year fails the run instead of being
  dropped.
- It refuses an `--out` that is a live data folder, comparing with symlinks
  resolved and case folded, against both the `DRAFTS_DEST` folder and the
  real iCloud one, because the migration never rewrites its own inputs. To hand data back to
`main`, back up, then copy the two files from `--out` into
`<Drafts>/Library/Data/bvr/`.

## Editing a season

The Edit Season action (`src/Actions/bvr/edit-season.js`) changes the
current season of a team-file team in one prompt, prefilled from the file.
Its fields are the ones Start New Season shows after the season ID, built by
the same code (`SeasonForm`):

- **Name** (`label`). A blank name keeps the old one. The season ID never
  changes.
- **First Day** (`startDate`). If the season has practice plans, a yes/no
  prompt warns first: weeks are counted from this date, and plans already
  made keep their `W<n>` keys.
- **Last Day** (`endDate`). A Drafts date picker cannot be left empty, so a
  "Has a last day" switch decides: off saves `null`, on saves the picked
  date.
- **One link per form** the team submits, showing the link in effect. A link
  that comes from the term is labeled "(shared for 2026 Fall)". A change is
  saved where the link came from: the season's override if it has one, else
  the term's shared entry (so every team in the term gets it), else the
  season. A field left blank clears the link from both places, only after a
  yes/no prompt; on no, blanks are ignored. Text that is not a link leaves
  the saved link and says so.

- **Attendance messages to / Score messages to**, as comma-separated
  initials. A list with no season override is labeled "(team default)".
  Unknown initials are named and the prompt asked again with what was typed,
  up to three times. A list that matches the default clears the override.
- **Head coach / Assistant coaches**, as initials, labeled "(team default)"
  without a season override. Blank keeps the team's; unknown initials ask
  again as for recipients. Coaches that match the team's clear the override.
- **CC on team emails**, as initials. Unknown initials ask again as for
  recipients. Blank copies no one.
- **Roster draft**, shown by title, with a "Start a new roster draft" switch
  that makes one as Start New Season does and opens it.

It saves once, through the store's validation, and the success message lists
what changed. A team with no team file is told to run Start New Season.

## Choosing a team

A BVR action run on a draft tagged with a team's `defaultTag` uses that team.
Otherwise it picks from the teams in season: those whose `currentSeason`
exists and whose `endDate` is null or today or later. A season counts from
Start New Season, before its first day, so preseason work (welcome letter,
Update Roster, the first practice plan) finds it.

- One team in season is used without asking ("Using MS Ultimate Frisbee."),
  except in Create Weekly Schedule, Email Team and Cancel Game, which always
  ask (`alwaysAsk` in the `Team` constructor).
- Two or more are offered in the Select Team prompt.
- None in season offers every team.
- Start New Season and its Dry Run always offer every team.

A team past its last day is reached by running the action from one of its
tagged drafts, such as its roster draft. A team file that cannot be read
counts as out of season in the picker.

## The build and team files

Team files are written in iCloud, by Drafts and by `bvr:migrate`. `data`
pulls them into the repo so the repo-side tools can read them, but push never
sends them back: `Library/Data/bvr/teams/` is excluded, which also keeps
`--delete` away from it. A stale local copy can therefore never overwrite a
newer one. Watch rebuilds now pull before they push, as `sync` does.
