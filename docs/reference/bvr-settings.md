# BVR Settings

What each BVR settings file and key means. The YAML files carry no comments, so this page is their explanation. Files are under `Library/Data/bvr/`. Per-season values (start and end dates, recipients and coaches for a season, roster and season record drafts) live in the team file, described in [BVR Team File](bvr-team-file.md).

## Layers

Settings come in layers, merged by `TeamConfig`:

1. `levels/<level>.yaml` gives the defaults for a school level: who gets absence and score messages, and which forms to submit.
2. A team's entry in `teams.yaml` overrides any part of its level. Objects merge key by key; lists replace.
3. A season can replace recipients and coaches in Edit Season, saved in the team file only where they differ from the defaults.

People are named everywhere by initials from `staff.yaml.tpl`. That is the only file with contact details.

## settings.yaml.tpl

| Key | Meaning |
|---|---|
| `headCoach` | The usual head coach's initials, for a team without its own `headCoach` in `teams.yaml` and a season without one from Edit Season. The `hc_` template tags come from whoever the head coach is |
| `attendanceOffice` | Initials of the attendance office. Its email gives the `attendance_email` template tag |
| `languageModel` | The model that writes generated text, such as the weekly email's opening. Options are in [External Services](integrations.md#language-models). Remove it to skip generated text |
| `teamFilesDir` | Folder of the per-team files. `bvr:migrate` reads the same key |
| `formLinksFile` | The shared per-term form links file (`formLinks.json`) |
| `gameReportTestFile` | Submit Game Report Test's scratch file of test games, one per team, kept apart from the team files (see [Submit Game Report Test](bvr-team-file.md#submit-game-report-test)) |
| `coachingDraftID` | The BVR Coaching draft, which holds links to the practice plans. Clean Up Coaching Document and the practice plan actions update it |

## staff.yaml.tpl

People keyed by initials. Each entry has only the fields some message or template uses. `bun run inject` renders it to `staff.yaml` (deleted after sync) and `staff.json`; neither is ever committed.

| Field | Meaning |
|---|---|
| `name`, `email`, `cell` | Contact details. Text messages use `cell`, emails use `email` |
| `coachName` | How the weekly email signs off and `hc_coach_name` reads. Falls back to `name` |
| `coachingSince` | Quoted `"YYYY-MM-DD"`. Gives `hc_years_coaching` as an ordinal |
| `headCoachSince` | One quoted date per sport, keyed by `sport` from `teams.yaml`. Gives `hc_year` |

Each anniversary of a `coachingSince` or `headCoachSince` date starts the next year. Pick a date a little before the season, so a welcome letter written ahead of it already counts the new year.

## levels/ms.yaml and levels/us.yaml

| Key | Meaning |
|---|---|
| `attendance.absences`, `attendance.noAbsences` | The message sent when someone is or is not absent. See "Messages" below |
| `attendance.form` | A form from `forms.yaml` that Record Attendance fills in. Only `us.yaml` sets it (`us-attendance`) |
| `gameReport.messages` | Messages sent with a game report |
| `gameReport.forms` | Score forms submitted with a game report. A team's top-level `forms` in `teams.yaml` replaces this list |
| `weeklySchedule.practiceTime` | The practice time the weekly email prints, such as `"2:35 - 3:35"` |
| `templates.welcomeLetter` | The letter Create Welcome Letter fills in for every team at this level |

Middle school texts attendance to coaches and staff. Upper school uses the school's attendance form instead: Record Attendance asks which absences are unexcused, fills in the form, and opens it to submit by hand.

`us.yaml` has no `attendance.absences` message, since the form replaced the email to the attendance office. To send that email again, add an `absences` email message there (see "Messages" below). It is sent after the form when both are set; remove `form` to send only the email. While there is no `absences` message, Start New Season and Edit Season show the attendance recipients field blank, and anything typed there is unused.

### Messages

A message has `type` (`text` or `email`), `recipients` (initials), and `bodyText`. An email also takes `subjectLine` and `ccRecipients`. Text messages go to each person's `cell`, emails to their `email`. `bodyText` and `subjectLine` take Drafts template tags such as `[[team_name]]` and `[[date|%m-%d-%Y]]`.

A season's recipient list (from Start New Season or Edit Season) replaces only `recipients`. Type, text, cc and subject stay with the level or team.

## teams.yaml

One entry per team under `teamsData`. A new team needs only an entry here (`bun run new-team` writes one).

| Key | Meaning |
|---|---|
| `id` | Team ID. Names the team file and derived template files |
| `level` | `ms` or `us`, picking `levels/<level>.yaml` |
| `name`, `abbr` | Display name and abbreviation |
| `sport` | Key into `sports.yaml`, and into `headCoachSince` in staff |
| `season` | `fall`, `winter` or `spring`. Names seasons created by `bvr:migrate` (`2026-fall`) |
| `startDate` | Quoted `"YYYY-MM-DD"`. Belongs to the season of the same year; a team file season's own `startDate` wins |
| `calendar` | Name of the team's calendar, read for games and the weekly email |
| `attendanceDraftID` | The roster draft, used when the season has none |
| `defaultTag` | The team's tag. A draft carrying it picks this team, and several tags derive from it |
| `recapTag` | Tag for game recap drafts. Default `<defaultTag>/game/recap` |
| `headCoach` | Initials. Default `headCoach` in `settings.yaml.tpl` |
| `assistantCoaches` | List of initials. The first gives the `ac_name` and `ac_email` tags |
| `forms` | Score forms to submit, replacing the level's `gameReport.forms` |
| `attendance.formTeam` | US teams: the value of the attendance form's Team dropdown |
| `attendance`, `gameReport`, `weeklySchedule` | Override the level's sections (objects merge, lists replace) |
| `practicePlan.draftTags` | Tags added to new practice plan drafts |
| `templateTags` | Plain template tags for this team |
| `templates.*` | Template file overrides, listed below |

The Team dropdown on the US attendance form lists only the current term's teams (the winter form lists winter teams only), so confirm each team's `attendance.formTeam` against the spring form.

### Derived tags and templates

Tags and template files follow from `id` and `defaultTag`. Each can be overridden under `templates` in the level or team.

A blank or `null` value in `teams.yaml` keeps the level's default. To switch a default off for one team, write `false`. Only the three templates a team can do without take `false`: `welcomeLetter`, `thingsProject` and `practicePlan`. The team then has none, as if its level named none: Welcome Letter says the team has no welcome letter, Game Day Tasks says it found none, and Create Practice Plan says the team has no practice plan. The settings check (`bun run typecheck`) rejects `false` anywhere else, and in a level file.

Why `false` (owner, 2026-12-06): blanks were only ever a convenience, so that a team with no welcome letter or practice plan would not break, and now that settings are type checked a blank should not override. In YAML a blank and `null` are the same value, so neither can mean "off". An empty string was turned down because it has the same type as a real value, so the check could not tell "off" from a value someone forgot to fill in.

| What | Default | Override |
|---|---|---|
| Game report | `bvr/game-report.md` | `templates.gameReport` |
| Game-day Things project | `bvr/<id>-game-day-project.mustache`, if it exists | `templates.thingsProject`, or `false` for none |
| End of season Things project | `bvr/end-of-season-project.mustache` | `templates.endOfSeasonProject` |
| Practice plan | `bvr/<id>-practice-plan.md` | `templates.practicePlan: false` for none (the file name cannot be changed) |
| Weekly email | `bvr/weekly-schedule.mustache`, tagged `<defaultTag>/weekly-email` | `templates.weeklySchedule` |
| Weekly summary prompt | `bvr/weekly-summary-prompt.mustache`, the prompt for the email's opening | `templates.weeklySummaryPrompt` |
| Roster draft | `bvr/attendance.md` | `templates.attendance` |
| Team email | `bvr/team-email.mustache`, the email Email Team and Cancel Game write | `templates.teamEmail` |
| Team email list | `bvr/team-emails.mustache`, the draft of player and parent addresses Email Team makes when the season has none | `templates.teamEmailList` |
| Season record row and table | `bvr/game-record-row.md`, `bvr/game-season-record.md` | `templates.recordRow`, `templates.seasonRecord` |
| Welcome letter | The level's `templates.welcomeLetter` | `templates.welcomeLetter`, or `false` for none |

## Template tags

- `hc_name`, `hc_email`, `ac_name`, `ac_email` are set to `""` when the person has no name or email, rather than left out, so the usual head coach's value never shows through. `hc_coach_name` is the exception (see "Known issues").
- `hc_years_coaching` and `hc_year` are left out when the date is missing.
- `ac_names` joins every assistant's name ("A and B", "A, B, and C"). `ac_many` is true with more than one assistant. `assistants` is a list for Mustache only; Drafts template tags cannot hold lists, so email and text messages skip it.
- `current_year` exists because Mustache templates cannot use Drafts' `[[date|%Y]]`.
- Only the team's own `level_<level>` tag is set (`level_ms: true`). Mustache treats the missing ones as false.
- `week_id` and `roster_link` are set only for a practice plan. Their names come from `weekIDTemplateTag` and `rosterLinkTemplateTag` in `settings.yaml.tpl`.
- `roster_link` is a wiki-link to the team's roster draft, by the title it has when the plan is made. It is blank when the team has no roster draft or the draft is not on this device. Use it in a practice plan template instead of a typed link, because the roster's title changes every season.
- `current_season` is the season ID and `current_season_label` its label. Both are `""`, never "null", for a team file with no current season.

## forms.yaml

The school-wide score and attendance forms, by name. The athletic department copies each form every year, so the entry IDs stay put and only the link changes. Links are not here: they are shared per term in `formLinks.json`, entered in Drafts at Start New Season or the first submit. A season's own `formURLs` is only an override, or the home for a season with no term. See [Form links](bvr-team-file.md#form-links).

| Key | Meaning |
|---|---|
| `title` | Display name |
| `postData` | `true` submits the form directly; `false` opens it prefilled to review and send |
| `fields[].key` | Which value fills the field (`teamName`, `opponent`, `scoreUs`, ...) |
| `fields[].entryID` | The form's `entry.<id>` for the field |
| `fields[].options` | The exact option texts the form offers |
| `fields[].title`, `fields[].message` | The form's question and its help text, for whoever edits the file |

Run `bun run gform <url> --check <form-name>` each season to confirm the entry IDs and options still match.

The US attendance form (`us-attendance`) is never posted from code. Nothing may reach it without the coach pressing Submit, so `Attendance` forces `postData` off whatever `forms.yaml` says. The draft is marked submitted, and the completion action queued, only after the coach confirms the form was sent.

- Its entry IDs were read from the winter form on 2026-11-07. Check them again on the spring form (`bun run gform --check us-attendance`).
- It has three pages and no branching. Page 2 ("Which Fall Team(s)", entry 1059059554, and "Spring Teams", entry 818161226, checkboxes, not required) is left blank.
- The "All athletes are present" checkbox accepts only its exact option text, so the `options` entry must match the form character for character.

## ui.yaml

Prompt text and menus. Most of it reads for itself. These sections carry behaviour:

| Section | Meaning |
|---|---|
| `getTeamIDFromPrompt` | The team picker. It lists only teams in season, unless none are (then every team) or the action is Start New Season or its Dry Run. One team in season is used without asking, except in Create Weekly Schedule, Email Team and Cancel Game, which always ask |
| `editGame` | Edit Game rewrites only the report sections listed in `reportSections` (from `game-report.md`). The rest of the report (Highlights, Other/Comments) is left as typed |
| `attendanceForm` | Record Attendance for a level with an attendance form: pick the unexcused absences, then confirm the opened form was submitted |
| `deletePracticePlan` | The plan picker (one button per plan is added) and the confirmation, which gets the plan's title added below the message |
| `practicePlanWeek` | Create Practice Plan's week picker. The first `weekMenu` button is the coming week; any other opens `datePrompt` |
| `practicePlanMarks` | How a new plan draft is marked. A real plan gets `plan`; Create Practice Plan (Test) gets `test`, so the test draft stands apart from the week's real plan, and shows its message |
| `gameReportTest` | Submit Game Report Test: `game` is the test game's opponent, location and score (the result is worked out from it), `mark` how its report draft is marked, `summary` the dialog shown at the end of every run (a line for a new or continued game, `doneBefore` with `{steps}` filled from each step's `name`, each step's `done` or `notDone` outcome, `stopped` when no step ran, `repeated` for a fully submitted game, and `next`, how to continue or start over), and `messages` the errors for a season with no head coach or a head coach with no cell or email (`{team}`, `{initials}`, `{field}`) |
| `weeklySchedule.wording` | `{name}` placeholders are filled per event. `subject` is both the email's subject and its draft title (`{week_of}` is the Monday, like `12/7/26`). `{time}` is the practice time (`weeklySchedule.practiceTime` from the level or team, else the calendar's). A game's `{details}` and a No Practice `{reason}` come from the event's notes. All-day events are left out unless they are a practice, a No Practice day or a game, so notes meant for practice plans don't reach parents. A school day with nothing left gets `emptyDay`; a weekend day with nothing is left off. Days in a row whose lines read the same are listed once, named by `dayRange` ("Monday through Thursday"). `lastWeekGame` words each of last week's recorded games |
| `weeklySchedule.lastWeekPage` | The pop-up of last week's games, shown after a summary is written |
| `teamEmail.messages` | Email Team and Clean Team Emails. `{title}`, `{addresses}`, `{initials}` and `{count}` are filled in when the message is shown |
| `recordDate` | Record Score lists up to `count` calendar games from the last `daysBack` days that have started and have no score yet, newest first, above Today and Another Day. A game counts as scored when the season record has one on the same day against the same opponent (ignoring case). Picking one takes its date, opponent, and home or away from the calendar. Game Day Tasks uses the same prompt without the list |
| `cancelGame` | Cancel Game lists the next `count` calendar games within `daysAhead` days that have not started, so today's game is listed until its start time, then Pick a Date. A picked date with two games asks which one. `wording` builds the email: `{when}` is the `today`, `tomorrow` or `later` line for the game's day, `{day}` reads like "Wednesday 12/2", and `{sign_off}` is the season's coaches as in the weekly email. The email goes through Email Team, so it has the same recipients and CC |
| `seasonForm` | The fields Start New Season and Edit Season share, in the order both show them, so the two prompts cannot drift apart. `wording` holds the text the code builds around them: `teamDefault` marks a list or coach with no season override, `sharedLink` a form link shared for the term (`{term}` reads like "2026 Fall"), `rosterDraft` names the roster draft (`{title}`) |
| `startNewSeason` | Start New Season shows `seasonIDField`, then the `seasonForm` fields. `noRosterText` is the roster line for a team with no roster draft. `messages` are shown when the season already exists, and when the form's links were shown for another term than the season typed (`{shown}`). `dryRun` words Start New Season Dry Run's page: the field labels from `seasonForm` with what would be saved, then `roster` with `keepRoster` or `newRoster`. For a season that already exists the page is `existingSeason` alone |
| `editSeason` | Edit Season shows the `seasonForm` fields. `noRosterText` is the roster line for a season with no roster draft |

## Drafts and calendars the code depends on

- **Roster draft layout.** Attendance code reads lines by position, following `Templates/bvr/attendance.md`. Counting from 0, line 2 is the `_For:` date line, lines 3 and 4 are the Recorded and Submitted checkboxes, and players start at line 5, so the checkboxes are never flipped as players. Changing the template's line layout breaks Record Attendance, Bus Ride Home, Clear Attendance and Copy Player Names.
- **Submitted checkbox.** It stays checked until the next Record Attendance resets the draft, so "already submitted" also requires the date line to be today.
- **Calendar game titles.** Team calendar game events are titled like `Game: Home vs Milton (B)`: location, then opponent. `Game.parseCalendarTitle` reads that shape, and Weekly Schedule and Practice Plan rely on it. Any other title (`Practice`) is not a game.
- **Coaching draft links.** Clean Up Coaching Document never re-adds a plan link that is no longer in the coaching draft, because deleting the link by hand is how old weeks get cleared.
- **Team email list.** Email Team and Clean Team Emails read only the `## Player Emails` and `## Parent Emails` sections (`TeamEmailList.headings`), and the new-list template gets those headings as tags. Clean Team Emails puts each section's good addresses on one comma line and any malformed ones on the line after. Email Team, Cancel Game, Weekly Email and Welcome Letter all address their draft through `TeamEmail.addresses()`: To is everyone in both sections, CC is the season's `ccStaff`, written as `To:`/`CC:`/`Subject:` lines for Send to Gmail. Each refuses to run while a malformed line exists. When the season has no list, each makes and opens a new one and stops without writing its email, so it is run again once the list is filled in.
- **Season record draft.** Its table is rebuilt from the team file's games rather than patched, so edits made by hand to the table are lost on the next write.

## Known issues

See [bug-backlog.md](../plans/bug-backlog.md).
