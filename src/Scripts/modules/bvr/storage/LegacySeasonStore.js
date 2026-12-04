class LegacySeasonStore {
  #teamID;
  #year;
  #startDate;
  #loadRecords;
  #loadPracticePlans;
  #records;
  #ppData;

  constructor({ teamID, year, startDate, loadRecords, loadPracticePlans }) {
    this.#teamID = teamID;
    this.#year = year;
    this.#startDate = startDate;
    this.#loadRecords = loadRecords;
    this.#loadPracticePlans = loadPracticePlans;
  }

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

  get seasonID() {
    return this.#year;
  }

  get label() {
    return `${this.#year}`;
  }

  get season() {
    if (this.teamHistory[this.#year] == undefined) this.teamHistory[this.#year] = {};
    return this.teamHistory[this.#year];
  }

  get games() {
    const record = this.season.seasonRecordData;
    return record != undefined ? record : [];
  }

  set games(list) {
    this.season.seasonRecordData = list;
  }

  get seasonRecordDraftID() {
    return this.teamHistory[this.#year]?.seasonRecordDraftID;
  }

  set seasonRecordDraftID(draftID) {
    this.season.seasonRecordDraftID = draftID;
  }

  get startDate() {
    return this.#startDate;
  }

  get practicePlans() {
    return this.ppData[this.#teamID];
  }

  get formURLs() {
    return this.season.formURLs ? this.season.formURLs : {};
  }

  saveFormURL(formName, url) {
    this.season.formURLs = { ...this.formURLs, [formName]: url };
    this.save();
  }

  practicePlanKey(weekID) {
    return `${this.#year}${weekID}`;
  }

  savePracticePlan(key, draftID) {
    if (this.practicePlans == undefined) this.ppData[this.#teamID] = {};
    this.practicePlans[key] = draftID;
    this.ppData.save();
  }

  deletePracticePlan(key) {
    if (this.practicePlans?.[key] == undefined) return;
    delete this.practicePlans[key];
    this.ppData.save();
  }

  get hasTeamData() {
    const hasKeys = (value) => value != undefined && Object.keys(value).length > 0;
    return hasKeys(this.records[this.#teamID]) || hasKeys(this.ppData[this.#teamID]);
  }

  save() {
    this.records.save();
  }
}
