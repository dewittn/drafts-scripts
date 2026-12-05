if (typeof DataFile == "undefined") require("modules/cp/filesystems/CloudFS.js");

class TeamFileStore {
  static schemaVersion = 1;
  #file;
  #hasFile = true;

  constructor(file) {
    this.#file = file;
  }

  /**
   * @param {string} path
   * @returns {TeamFileStore | undefined}
   */
  static load(path) {
    const file = DataFile.loadValidated(path, (data) => this.validate(data));
    return file == undefined ? undefined : new TeamFileStore(file);
  }

  static validate(data) {
    const isObject = DataFile.isObject;
    if (!isObject(data)) return "the file is empty or not a JSON object";
    if (data.schemaVersion !== this.schemaVersion) return `unknown schemaVersion ${JSON.stringify(data.schemaVersion)}`;
    if (typeof data.teamID != "string" || data.teamID == "") return "teamID is missing";
    if (!isObject(data.seasons)) return "seasons is missing or not an object";
    if (data.currentSeason != null && typeof data.currentSeason != "string") return "currentSeason is not a string";
    return undefined;
  }

  static activeTeams(teamsData, teamFilePath, today) {
    return teamsData.flatMap((team) => {
      try {
        const store = this.load(teamFilePath(team.id));
        return store?.isActiveOn(today) == true ? [{ team, store }] : [];
      } catch (error) {
        return [];
      }
    });
  }

  static isValidSeasonID(seasonID) {
    return /^\d{4}-[A-Za-z0-9][A-Za-z0-9-]*$/.test(`${seasonID}`);
  }

  static create(path, teamID) {
    const file = DataFile.create(path, {
      schemaVersion: this.schemaVersion,
      teamID: teamID,
      currentSeason: null,
      seasons: {},
    });
    const store = new TeamFileStore(file);
    store.#hasFile = false;
    return store;
  }

  static seasonLabel(seasonID) {
    const match = /^(\d{4})-([a-z]+)$/i.exec(`${seasonID}`);
    if (match == null) return `${seasonID}`;
    return `${match[1]} ${match[2].charAt(0).toUpperCase()}${match[2].slice(1)}`;
  }

  static emptySeason(seasonID) {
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

  /**
   * @returns {boolean}
   */
  get hasFile() {
    return this.#hasFile;
  }

  /**
   * @returns {string | null}
   */
  get seasonID() {
    return this.#file.currentSeason;
  }

  /**
   * @returns {string | null}
   */
  get label() {
    return this.season?.label != undefined ? this.season.label : this.seasonID;
  }

  /**
   * @returns {SeasonData | undefined}
   */
  get season() {
    return this.#file.seasons?.[this.seasonID];
  }

  /**
   * @returns {GameRecord[]}
   */
  get games() {
    return this.season?.games != undefined ? this.season.games : [];
  }

  /**
   * @param {GameRecord[]} list
   */
  set games(list) {
    this.season.games = list;
  }

  /**
   * @returns {string | undefined}
   */
  get seasonRecordDraftID() {
    const draftID = this.season?.seasonRecordDraftID;
    return draftID ? draftID : undefined;
  }

  set seasonRecordDraftID(draftID) {
    this.season.seasonRecordDraftID = draftID;
  }

  /**
   * @returns {string | undefined}
   */
  get startDate() {
    return this.season?.startDate ? this.season.startDate : undefined;
  }

  isActiveOn(today) {
    if (this.season == undefined) return false;
    const endDate = this.season.endDate;
    return endDate == undefined || endDate >= today;
  }

  /**
   * @returns {PracticePlanIDs | undefined}
   */
  get practicePlans() {
    return this.season?.practicePlans;
  }

  /**
   * @returns {FormURLs}
   */
  get formURLs() {
    return this.season?.formURLs ? this.season.formURLs : {};
  }

  /**
   * @param {string} formName
   * @param {string} url
   * @returns {void}
   */
  saveFormURL(formName, url) {
    this.updateSeason(this.seasonID, { formURLs: { ...this.formURLs, [formName]: url } });
    this.save();
  }

  /**
   * @param {string} weekID
   * @returns {string}
   */
  practicePlanKey(weekID) {
    return weekID;
  }

  /**
   * @param {string} key
   * @param {string} draftID
   * @returns {void}
   */
  savePracticePlan(key, draftID) {
    if (this.season.practicePlans == undefined) this.season.practicePlans = {};
    this.season.practicePlans[key] = draftID;
    this.save();
  }

  /**
   * @param {string} key
   * @returns {void}
   */
  deletePracticePlan(key) {
    if (this.practicePlans?.[key] == undefined) return;
    delete this.season.practicePlans[key];
    this.save();
  }

  hasSeason(seasonID) {
    return this.#file.seasons?.[seasonID] != undefined;
  }

  seasonFor(seasonID) {
    return this.#file.seasons?.[seasonID];
  }

  addSeason(seasonID, details = {}) {
    if (this.#file.seasons == undefined) this.#file.seasons = {};
    this.#file.seasons[seasonID] = {
      ...TeamFileStore.emptySeason(seasonID),
      ...details,
    };
  }

  setCurrentSeason(seasonID) {
    this.#file.currentSeason = seasonID;
  }

  updateSeason(seasonID, fields) {
    const entry = this.seasonFor(seasonID);
    Object.assign(entry, fields);
    if ("formURLs" in fields && entry.formURL === null) delete entry.formURL;
  }

  /**
   * @returns {boolean}
   */
  save() {
    const saved = DataFile.saveValidated(this.#file, (data) => TeamFileStore.validate(data), "Team file");
    if (saved) this.#hasFile = true;
    return saved;
  }
}
