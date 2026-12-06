# BVR Season Cleanup

Written 2026-12-06. What is left of the BVR season rebuild (merged into `dev` 2026-10-20, PR #9), which moved every team onto a team file. Remove this file when the last item is done.

How the team file and the settings work now is in [BVR Team File](../reference/bvr-team-file.md) and [BVR Settings](../reference/bvr-settings.md).

## Left to do

1. **Delete the old per-team settings folders.** `Library/Data/bvr/ms-ultimate/`, `msg-soccer/` and `us-ultimate/` still hold rendered `attendanceSettings.json`, `gameReportSettings.json` and `templateSettings.json`, with contact details in them. Nothing has read them since the config layering of 2026-10-18. Delete them in iCloud first, then locally: `data` pulls any `.json` with no source in the repo, so a local delete alone comes back on the next sync. This is the owner's to do, since Claude Code must not read those files.
2. **Retire `records.json` and `practicePlans.json`.** The Drafts scripts on `dev` stopped reading them on 2026-12-05 (`f911018`), but `main` still has `LegacySeasonStore`, which falls back to them. Leave both files in iCloud, unchanged, until `main` has that commit. Then stop `data` pulling and push sending them, delete them, and decide whether `bvr:migrate` (which exists to move data between them and the team files) and its tests are still worth keeping.
3. **Drop `startDate` from `teams.yaml`.** Seasons carry their own start date. Three things still read the `teams.yaml` one: `Season`'s fallback for a season with a null `startDate`, `bvr:migrate` forward, and `bun run new-team --start`. Check that every current season in the team files has a `startDate` before removing the fallback.
4. **Retire the `Score Report` items in 1Password.** The score form link moved to `formLinks.json`, and no `.yaml.tpl` refers to these items any more. This is the owner's to do in 1Password.
5. **Drop `attendanceDraftID` from `teams.yaml`.** `Team.attendanceDraftID` reads the current season's roster draft and falls back to the `teams.yaml` one. Once every team's current season has its own roster draft, drop the fallback from the getter, `attendanceDraftID` from `TeamData` in `bvr.d.ts`, and the three IDs from `teams.yaml`. Only the owner can check the team files (they hold contact details), so ask him first, together with item 3. Noted by the owner on 2026-12-04.
