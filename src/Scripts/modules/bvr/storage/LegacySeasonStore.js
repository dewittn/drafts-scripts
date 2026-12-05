class LegacySeasonStore {
  #teamID;
  #year;
  #startDate;
  #loadRecords;
  #loadPracticePlans;
  #records;
  #ppData;

  /**
   * @param {{ teamID: string, year: number, startDate: string | undefined, loadRecords: () => DataFile, loadPracticePlans: () => DataFile }} options
   */
  constructor({ teamID, year, startDate, loadRecords, loadPracticePlans }) {
    this.#teamID = teamID;
    this.#year = year;
    this.#startDate = startDate;
    this.#loadRecords = loadRecords;
    this.#loadPracticePlans = loadPracticePlans;
  }

  /**
   * @returns {false}
   */
  get isTeamFile() {
    return false;
  }

  get records() {
    if (this.#records == undefined) this.#records = this.#loadRecords();
    return this.#records;
  }

  get ppData() {
    if (this.#ppData == undefined) this.#ppData = this.#loadPracticePlans();
    return this.#ppData;
  }

  get teamHistory() {
    if (this.records[this.#teamID] == undefined) this.records[this.#teamID] = {};
    return this.records[this.#teamID];
  }

  /**
   * @returns {number}
   */
  get seasonID() {
    return this.#year;
  }

  /**
   * @returns {string}
   */
  get label() {
    return `${this.#year}`;
  }

  /**
   * @returns {LegacySeasonData}
   */
  get season() {
    if (this.teamHistory[this.#year] == undefined) this.teamHistory[this.#year] = {};
    return this.teamHistory[this.#year];
  }

  /**
   * @returns {GameRecord[]}
   */
  get games() {
    const record = this.season.seasonRecordData;
    return record != undefined ? record : [];
  }

  /**
   * @param {GameRecord[]} list
   */
  set games(list) {
    this.season.seasonRecordData = list;
  }

  /**
   * @returns {string | undefined}
   */
  get seasonRecordDraftID() {
    return this.teamHistory[this.#year]?.seasonRecordDraftID;
  }

  set seasonRecordDraftID(draftID) {
    this.season.seasonRecordDraftID = draftID;
  }

  /**
   * @returns {string | undefined}
   */
  get startDate() {
    return this.#startDate;
  }

  /**
   * @returns {PracticePlanIDs | undefined}
   */
  get practicePlans() {
    return this.ppData[this.#teamID];
  }

  /**
   * @returns {FormURLs}
   */
  get formURLs() {
    return this.season.formURLs ? this.season.formURLs : {};
  }

  /**
   * @param {string} formName
   * @param {string} url
   * @returns {void}
   */
  saveFormURL(formName, url) {
    this.season.formURLs = { ...this.formURLs, [formName]: url };
    this.save();
  }

  /**
   * @param {string} weekID
   * @returns {string}
   */
  practicePlanKey(weekID) {
    return `${this.#year}${weekID}`;
  }

  /**
   * @param {string} key
   * @param {string} draftID
   * @returns {void}
   */
  savePracticePlan(key, draftID) {
    if (this.practicePlans == undefined) this.ppData[this.#teamID] = {};
    this.practicePlans[key] = draftID;
    this.ppData.save();
  }

  /**
   * @param {string} key
   * @returns {void}
   */
  deletePracticePlan(key) {
    if (this.practicePlans?.[key] == undefined) return;
    delete this.practicePlans[key];
    this.ppData.save();
  }

  get hasTeamData() {
    const hasKeys = (value) => value != undefined && Object.keys(value).length > 0;
    return hasKeys(this.records[this.#teamID]) || hasKeys(this.ppData[this.#teamID]);
  }

  /**
   * @returns {void}
   */
  save() {
    this.records.save();
  }
}
