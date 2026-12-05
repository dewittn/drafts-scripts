if (typeof DataFile == "undefined") require("modules/cp/filesystems/CloudFS.js");

class TeamFileStore {
  static schemaVersion = 1;
  #file: TeamFile;
  #hasFile = true;

  constructor(file: TeamFile) {
    this.#file = file;
  }

  static load(path: string): TeamFileStore | undefined {
    const file = DataFile.loadValidated(path, (data) => this.validate(data)) as TeamFile | undefined;
    return file == undefined ? undefined : new TeamFileStore(file);
  }

  static validate(data: unknown): string | undefined {
    const isObject = DataFile.isObject;
    if (!isObject(data)) return "the file is empty or not a JSON object";
    if (data.schemaVersion !== this.schemaVersion) return `unknown schemaVersion ${JSON.stringify(data.schemaVersion)}`;
    if (typeof data.teamID != "string" || data.teamID == "") return "teamID is missing";
    if (!isObject(data.seasons)) return "seasons is missing or not an object";
    if (data.currentSeason != null && typeof data.currentSeason != "string") return "currentSeason is not a string";
    return undefined;
  }

  static activeTeams(teamsData: TeamData[], teamFilePath: (teamID: string) => string, today: string): ActiveTeam[] {
    return teamsData.flatMap((team) => {
      try {
        const store = this.load(teamFilePath(team.id));
        return store?.isActiveOn(today) == true ? [{ team, store }] : [];
      } catch (error) {
        return [];
      }
    });
  }

  static isValidSeasonID(seasonID: string): boolean {
    return /^\d{4}-[A-Za-z0-9][A-Za-z0-9-]*$/.test(`${seasonID}`);
  }

  static create(path: string, teamID: string): TeamFileStore {
    const file = DataFile.create(path, {
      schemaVersion: this.schemaVersion,
      teamID: teamID,
      currentSeason: null,
      seasons: {},
    }) as TeamFile;
    const store = new TeamFileStore(file);
    store.#hasFile = false;
    return store;
  }

  static seasonLabel(seasonID: string): string {
    const match = /^(\d{4})-([a-z]+)$/i.exec(`${seasonID}`);
    if (match == null) return `${seasonID}`;
    return `${match[1]} ${match[2].charAt(0).toUpperCase()}${match[2].slice(1)}`;
  }

  static emptySeason(seasonID: string): SeasonData {
    return {
      label: this.seasonLabel(seasonID),
      startDate: null,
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

  get hasFile(): boolean {
    return this.#hasFile;
  }

  get seasonID(): string | null {
    return this.#file.currentSeason;
  }

  get label(): string | null {
    return this.season?.label != undefined ? this.season.label : this.seasonID;
  }

  get season(): SeasonData | undefined {
    return this.seasonFor(this.seasonID);
  }

  get #currentSeason(): SeasonData {
    return this.#requireSeason(this.seasonID);
  }

  get games(): GameRecord[] {
    return this.season?.games != undefined ? this.season.games : [];
  }

  set games(list: GameRecord[]) {
    this.#currentSeason.games = list;
  }

  get seasonRecordDraftID(): string | undefined {
    const draftID = this.season?.seasonRecordDraftID;
    return draftID ? draftID : undefined;
  }

  set seasonRecordDraftID(draftID: string) {
    this.#currentSeason.seasonRecordDraftID = draftID;
  }

  get startDate(): string | undefined {
    return this.season?.startDate ? this.season.startDate : undefined;
  }

  isActiveOn(today: string): boolean {
    if (this.season == undefined) return false;
    const endDate = this.season.endDate;
    return endDate == undefined || endDate >= today;
  }

  get practicePlans(): PracticePlanIDs | undefined {
    return this.season?.practicePlans;
  }

  get formURLs(): FormURLs {
    return this.season?.formURLs ? this.season.formURLs : {};
  }

  saveFormURL(formName: string, url: string): void {
    this.updateSeason(this.seasonID, { formURLs: { ...this.formURLs, [formName]: url } });
    this.save();
  }

  practicePlanKey(weekID: string): string {
    return weekID;
  }

  savePracticePlan(key: string, draftID: string): void {
    const season = this.#currentSeason;
    if (season.practicePlans == undefined) season.practicePlans = {};
    season.practicePlans[key] = draftID;
    this.save();
  }

  deletePracticePlan(key: string): void {
    const plans = this.practicePlans;
    if (plans?.[key] == undefined) return;
    delete plans[key];
    this.save();
  }

  seasonFor(seasonID: string | null): SeasonData | undefined {
    if (seasonID == null) return undefined;
    return this.#file.seasons?.[seasonID];
  }

  addSeason(seasonID: string, details: Partial<SeasonData> = {}): void {
    if (this.#file.seasons == undefined) this.#file.seasons = {};
    this.#file.seasons[seasonID] = {
      ...TeamFileStore.emptySeason(seasonID),
      ...details,
    };
  }

  setCurrentSeason(seasonID: string): void {
    this.#file.currentSeason = seasonID;
  }

  updateSeason(seasonID: string | null, fields: Partial<SeasonData>): void {
    const entry = this.#requireSeason(seasonID);
    Object.assign(entry, fields);
    if ("formURLs" in fields && entry.formURL === null) delete entry.formURL;
  }

  save(): boolean {
    const saved = DataFile.saveValidated(this.#file, (data) => TeamFileStore.validate(data), "Team file");
    if (saved) this.#hasFile = true;
    return saved;
  }

  #requireSeason(seasonID: string | null): SeasonData {
    const season = this.seasonFor(seasonID);
    if (season == undefined) throw new Error(`The team file for ${this.#file.teamID} has no season ${seasonID}.`);
    return season;
  }
}
