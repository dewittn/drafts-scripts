// --- shapes ------------------------------------------------------------------

export interface Game {
  draftID?: string;
  [field: string]: unknown;
}

export interface LegacySeason {
  seasonRecordDraftID?: string | null;
  seasonRecordData?: Game[];
  [field: string]: unknown;
}

export type LegacyRecords = Record<string, Record<string, LegacySeason | Game[]>>;

export type LegacyPracticePlans = Record<string, Record<string, string> | unknown>;

export interface TeamConfig {
  id: string;
  season?: string;
  startDate?: string;
}

export interface SeasonEntry {
  label: string;
  startDate: string | null;
  endDate: string | null;
  formURLs: Record<string, string>;
  recipients: { attendance?: string[]; gameReport?: string[] } | null;
  coaches?: { head?: string; assistants?: string[] } | null;
  ccStaff?: string[] | null;
  attendanceDraftID: string | null;
  teamEmailsDraftID?: string | null;
  seasonRecordDraftID: string | null;
  games: Game[];
  practicePlans: Record<string, string>;
}

export interface TeamFile {
  schemaVersion: 1;
  teamID: string;
  currentSeason: string | null;
  seasons: Record<string, SeasonEntry>;
}

export type TeamFiles = Record<string, TeamFile>;

export interface SeasonSummary {
  teamID: string;
  seasonID: string;
  games: number;
  gamesAdded: number;
  practicePlans: number;
  plansAdded: number;
}

export const SCHEMA_VERSION = 1;

// --- season IDs ----------------------------------------------------------------

export function seasonIDFor(year: string | number, seasonName?: string): string {
  return seasonName ? `${year}-${seasonName}` : `${year}`;
}

export function seasonLabel(seasonID: string): string {
  const match = /^(\d{4})-([a-z]+)$/i.exec(seasonID);
  if (!match) return seasonID;
  const [, year, name] = match;
  return `${year} ${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

export function seasonYear(seasonID: string): string | undefined {
  return /^(\d{4})/.exec(seasonID)?.[1];
}

export function emptySeason(seasonID: string, startDate: string | null = null): SeasonEntry {
  return {
    label: seasonLabel(seasonID),
    startDate,
    endDate: null,
    formURLs: {},
    recipients: null,
    coaches: null,
    ccStaff: null,
    attendanceDraftID: null,
    teamEmailsDraftID: null,
    seasonRecordDraftID: null,
    games: [],
    practicePlans: {},
  };
}

export function emptyTeamFile(teamID: string): TeamFile {
  return { schemaVersion: SCHEMA_VERSION, teamID, currentSeason: null, seasons: {} };
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value == "object" && value != null && !Array.isArray(value);

export function teamFileProblem(data: unknown): string | undefined {
  if (!isObject(data)) return "the file is empty or not a JSON object";
  if (data.schemaVersion !== SCHEMA_VERSION) return `unknown schemaVersion ${JSON.stringify(data.schemaVersion)}`;
  if (typeof data.teamID != "string" || data.teamID == "") return "teamID is missing";
  if (!isObject(data.seasons)) return "seasons is missing or not an object";
  if (data.currentSeason != null && typeof data.currentSeason != "string") return "currentSeason is not a string";
  return undefined;
}

export function isSafeTeamID(teamID: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(teamID) && !teamID.includes("..");
}

function startDateFor(team: TeamConfig, year: string): string | null {
  return team.startDate?.startsWith(year) ? team.startDate : null;
}

function ensureSeason(file: TeamFile, seasonID: string, startDate: string | null): SeasonEntry {
  const entry = (file.seasons[seasonID] ??= emptySeason(seasonID, startDate));
  if (entry.startDate == null && startDate != null) entry.startDate = startDate;
  entry.games ??= [];
  entry.practicePlans ??= {};
  entry.formURLs ??= {};
  return entry;
}

function seasonStart(seasonID: string, entry: SeasonEntry): string {
  const year = seasonYear(seasonID);
  return entry.startDate ?? (year ? `${year}-01-01` : "");
}

export function chooseCurrentSeason(seasons: Record<string, SeasonEntry>, today: string): string | null {
  const starts = Object.entries(seasons)
    .map(([id, entry]) => ({ id, start: seasonStart(id, entry) }))
    .filter(({ start }) => start != "")
    .sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id));

  const started = starts.filter(({ start }) => start <= today);
  if (started.length > 0) return started[started.length - 1].id;
  return starts[0]?.id ?? null;
}

// --- games -------------------------------------------------------------------

export function gameKey(game: Game): string {
  return game.draftID ? game.draftID : `json:${JSON.stringify(game)}`;
}

export const gameLabel = (game: Game): string => game.draftID || "(game without draftID)";

export function mergeGames(
  target: Game[] | null | undefined,
  incoming: Game[] | null | undefined,
  prefer: "target" | "incoming",
): { games: Game[]; added: number } {
  const games = (target ?? []).map((game) => structuredClone(game));
  const slots = new Map<string, number[]>();
  games.forEach((game, i) => slots.set(gameKey(game), [...(slots.get(gameKey(game)) ?? []), i]));
  let added = 0;

  for (const game of incoming ?? []) {
    const at = slots.get(gameKey(game))?.shift();
    if (at == undefined) {
      games.push(structuredClone(game));
      added++;
    } else if (prefer == "incoming") {
      games[at] = structuredClone(game);
    }
  }
  return { games, added };
}

const legacyGames = (season: LegacySeason | Game[] | null | undefined): Game[] =>
  Array.isArray(season) ? season : season?.seasonRecordData ?? [];

function legacySeasonObject(season: LegacySeason | Game[] | undefined): LegacySeason {
  if (season == undefined) return {};
  if (Array.isArray(season)) return { seasonRecordDraftID: null, seasonRecordData: structuredClone(season) };
  return structuredClone(season);
}

const isPlanMap = (value: unknown): value is Record<string, string> =>
  typeof value == "object" && value != null && !Array.isArray(value);

// --- forward: old files → team files -----------------------------------------

export interface ForwardInput {
  records: LegacyRecords;
  practicePlans: LegacyPracticePlans;
  teams: TeamConfig[];
  existing?: TeamFiles;
  today: string;
}

export interface ForwardResult {
  teamFiles: TeamFiles;
  summary: SeasonSummary[];
  warnings: string[];
}

export function forwardMigrate({ records, practicePlans, teams, existing = {}, today }: ForwardInput): ForwardResult {
  const teamFiles: TeamFiles = {};
  const summary: SeasonSummary[] = [];
  const warnings: string[] = [];
  const teamIDs = new Set(teams.map((team) => team.id));

  for (const team of teams) {
    const file = existing[team.id] ? structuredClone(existing[team.id]) : emptyTeamFile(team.id);
    const counts: Record<string, { gamesAdded: number; plansAdded: number }> = {};
    const countFor = (seasonID: string) => (counts[seasonID] ??= { gamesAdded: 0, plansAdded: 0 });
    if (!team.season) warnings.push(`${team.id}: no season in teams.yaml, so its season IDs are bare years`);

    for (const [year, season] of Object.entries(records[team.id] ?? {})) {
      if (!/^\d{4}$/.test(year)) {
        warnings.push(`${team.id}: skipped records.json key "${year}", which is not a year`);
        continue;
      }
      const seasonID = seasonIDFor(year, team.season);
      const entry = ensureSeason(file, seasonID, startDateFor(team, year));
      const { games, added } = mergeGames(entry.games, legacyGames(season), "target");
      entry.games = games;
      countFor(seasonID).gamesAdded += added;

      const legacyDraftID = Array.isArray(season) ? undefined : season.seasonRecordDraftID;
      if (!entry.seasonRecordDraftID && legacyDraftID != undefined) entry.seasonRecordDraftID = legacyDraftID;
    }

    const plans = practicePlans[team.id];
    for (const [planID, draftID] of Object.entries(isPlanMap(plans) ? plans : {})) {
      const match = /^(\d{4})(W\d+)$/.exec(planID);
      if (!match) {
        warnings.push(`${team.id}: skipped practice plan key "${planID}", which is not <year>W<week>`);
        continue;
      }
      const [, year, week] = match;
      const seasonID = seasonIDFor(year, team.season);
      const entry = ensureSeason(file, seasonID, startDateFor(team, year));
      if (entry.practicePlans[week] == undefined) {
        entry.practicePlans[week] = draftID;
        countFor(seasonID).plansAdded++;
      } else if (entry.practicePlans[week] != draftID) {
        warnings.push(`${team.id}: kept the team file's plan for ${seasonID} ${week}; practicePlans.json points elsewhere`);
      }
    }

    const hasCurrentSeason = file.currentSeason != null && file.seasons[file.currentSeason] != undefined;

    if (team.startDate) {
      const seasonID = seasonIDFor(team.startDate.slice(0, 4), team.season);
      if (!hasCurrentSeason || file.seasons[seasonID]) ensureSeason(file, seasonID, team.startDate);
    }

    if (!hasCurrentSeason) file.currentSeason = chooseCurrentSeason(file.seasons, today);

    teamFiles[team.id] = file;
    for (const [seasonID, entry] of Object.entries(file.seasons).sort(([a], [b]) => a.localeCompare(b))) {
      summary.push({
        teamID: team.id,
        seasonID,
        games: entry.games.length,
        gamesAdded: counts[seasonID]?.gamesAdded ?? 0,
        practicePlans: Object.keys(entry.practicePlans).length,
        plansAdded: counts[seasonID]?.plansAdded ?? 0,
      });
    }
  }

  for (const teamID of Object.keys(records)) {
    if (!teamIDs.has(teamID)) warnings.push(`${teamID}: in records.json but not in teams.yaml, so not migrated`);
  }
  for (const [teamID, plans] of Object.entries(practicePlans)) {
    if (isPlanMap(plans) && !teamIDs.has(teamID)) {
      warnings.push(`${teamID}: in practicePlans.json but not in teams.yaml, so not migrated`);
    }
  }

  return { teamFiles, summary, warnings };
}

// --- reverse: team files → old files -------------------------------------------

export interface ReverseInput {
  teamFiles: TeamFiles;
  records?: LegacyRecords;
  practicePlans?: LegacyPracticePlans;
}

export interface ReverseResult {
  records: LegacyRecords;
  practicePlans: LegacyPracticePlans;
  summary: SeasonSummary[];
  warnings: string[];
}

export function reverseMigrate({ teamFiles, records = {}, practicePlans = {} }: ReverseInput): ReverseResult {
  const outRecords: LegacyRecords = structuredClone(records);
  const outPlans: LegacyPracticePlans = structuredClone(practicePlans);
  const summary: SeasonSummary[] = [];
  const warnings: string[] = [];

  const yearless = Object.entries(teamFiles).flatMap(([teamID, file]) =>
    Object.keys(file.seasons ?? {}).filter((id) => !seasonYear(id)).map((id) => `${teamID}/${id}`)
  );
  if (yearless.length > 0) {
    throw new Error(`These seasons have no leading year, so the old files cannot hold them: ${yearless.join(", ")}`);
  }

  for (const [teamID, file] of Object.entries(teamFiles)) {
    const teamRecords = (outRecords[teamID] ??= {});
    const existingPlans = outPlans[teamID];
    const teamPlans: Record<string, string> = isPlanMap(existingPlans) ? existingPlans : {};
    const seasonsForYear: Record<string, string[]> = {};
    const ordered = Object.entries(file.seasons ?? {}).sort(([a, entryA], [b, entryB]) =>
      seasonStart(a, entryA).localeCompare(seasonStart(b, entryB)) || a.localeCompare(b)
    );

    for (const [seasonID, entry] of ordered) {
      const year = seasonYear(seasonID) as string;
      (seasonsForYear[year] ??= []).push(seasonID);

      const season = legacySeasonObject(teamRecords[year]);
      const { games, added } = mergeGames(season.seasonRecordData, entry.games, "incoming");
      season.seasonRecordData = games;
      if (entry.seasonRecordDraftID || season.seasonRecordDraftID == undefined) {
        season.seasonRecordDraftID = entry.seasonRecordDraftID ?? null;
      }
      teamRecords[year] = season;

      const plans = entry.practicePlans ?? {};
      let plansAdded = 0;
      for (const [week, draftID] of Object.entries(plans)) {
        const planID = `${year}${week}`;
        if (teamPlans[planID] != draftID) plansAdded++;
        teamPlans[planID] = draftID;
      }

      if (Object.keys(teamPlans).length > 0) outPlans[teamID] = teamPlans;

      summary.push({
        teamID,
        seasonID,
        games: games.length,
        gamesAdded: added,
        practicePlans: Object.keys(plans).length,
        plansAdded,
      });
    }

    for (const [year, seasonIDs] of Object.entries(seasonsForYear)) {
      if (seasonIDs.length < 2) continue;
      const last = seasonIDs[seasonIDs.length - 1];
      warnings.push(
        `${teamID}: ${seasonIDs.join(" and ")} all land in ${year} for main. Their games are merged; ` +
          `practice plans with the same week and the season record draft come from ${last}`,
      );
    }
  }

  return { records: outRecords, practicePlans: outPlans, summary, warnings };
}

// --- verify ------------------------------------------------------------------

export function canonicalJSON(value: unknown): string {
  const sortKeys = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(sortKeys);
    if (typeof item != "object" || item == null) return item;
    return Object.fromEntries(
      Object.keys(item).sort().map((key) => [key, sortKeys((item as Record<string, unknown>)[key])]),
    );
  };
  return JSON.stringify(sortKeys(value));
}

export interface VerifyRow {
  teamID: string;
  year: string;
  legacyGames: number;
  missingGames: string[];
  changedGames: string[];
  teamFileOnlyGames: number;
  missingPlans: string[];
  changedPlans: string[];
}

export function verifyMigration(input: {
  records: LegacyRecords;
  practicePlans: LegacyPracticePlans;
  teamFiles: TeamFiles;
}): VerifyRow[] {
  const rebuilt = reverseMigrate({ teamFiles: input.teamFiles });
  const rows: Record<string, VerifyRow> = {};
  const rowFor = (teamID: string, year: string) =>
    (rows[`${teamID}/${year}`] ??= {
      teamID,
      year,
      legacyGames: 0,
      missingGames: [],
      changedGames: [],
      teamFileOnlyGames: 0,
      missingPlans: [],
      changedPlans: [],
    });

  const teamIDs = new Set([...Object.keys(input.records), ...Object.keys(rebuilt.records)]);
  for (const teamID of teamIDs) {
    const years = new Set([
      ...Object.keys(input.records[teamID] ?? {}),
      ...Object.keys(rebuilt.records[teamID] ?? {}),
    ]);
    for (const year of years) {
      const old = legacyGames(input.records[teamID]?.[year] ?? []);
      const fresh = legacyGames(rebuilt.records[teamID]?.[year] ?? []);
      const row = rowFor(teamID, year);
      row.legacyGames = old.length;

      const freshByKey = new Map<string, Game[]>();
      fresh.forEach((game) => freshByKey.set(gameKey(game), [...(freshByKey.get(gameKey(game)) ?? []), game]));
      for (const game of old) {
        const match = freshByKey.get(gameKey(game))?.shift();
        if (match == undefined) row.missingGames.push(gameLabel(game));
        else if (canonicalJSON(match) != canonicalJSON(game)) row.changedGames.push(gameLabel(game));
      }
      row.teamFileOnlyGames = [...freshByKey.values()].reduce((count, left) => count + left.length, 0);
    }
  }

  for (const [teamID, plans] of Object.entries(input.practicePlans)) {
    if (!isPlanMap(plans)) continue;
    const fresh = rebuilt.practicePlans[teamID];
    const freshPlans: Record<string, string> = isPlanMap(fresh) ? fresh : {};
    for (const [planID, draftID] of Object.entries(plans)) {
      const row = rowFor(teamID, planID.slice(0, 4));
      if (freshPlans[planID] == undefined) row.missingPlans.push(planID);
      else if (freshPlans[planID] != draftID) row.changedPlans.push(planID);
    }
  }

  return Object.values(rows).sort((a, b) => a.teamID.localeCompare(b.teamID) || a.year.localeCompare(b.year));
}

export const isClean = (row: VerifyRow): boolean =>
  row.missingGames.length + row.changedGames.length + row.missingPlans.length + row.changedPlans.length == 0;
