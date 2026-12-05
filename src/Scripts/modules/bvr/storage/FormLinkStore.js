if (typeof DataFile == "undefined") require("modules/cp/filesystems/CloudFS.js");

class FormLinkStore {
  static schemaVersion = 1;
  #file;

  constructor(file) {
    this.#file = file;
  }

  /**
   * @param {string} path
   * @returns {FormLinkStore}
   */
  static load(path) {
    const file = DataFile.loadValidated(path, (data) => this.validate(data));
    if (file != undefined) return new FormLinkStore(file);
    return new FormLinkStore(DataFile.create(path, { schemaVersion: this.schemaVersion, terms: {} }));
  }

  static validate(data) {
    const isObject = DataFile.isObject;
    if (!isObject(data)) return "the file is empty or not a JSON object";
    if (data.schemaVersion !== this.schemaVersion) return `unknown schemaVersion ${JSON.stringify(data.schemaVersion)}`;
    if (!isObject(data.terms)) return "terms is missing or not an object";
    const badTerm = Object.keys(data.terms).find((term) => !isObject(data.terms[term]));
    if (badTerm != undefined) return `term ${badTerm} is not an object`;
    return undefined;
  }

  /**
   * @param {string | number | null} seasonID
   * @returns {string | undefined}
   */
  static termFor(seasonID) {
    const match = /^(\d{4})-(fall|winter|spring)$/i.exec(`${seasonID}`);
    return match == null ? undefined : `${match[1]}-${match[2].toLowerCase()}`;
  }

  link(term, formName) {
    return this.#file.terms?.[term]?.[formName];
  }

  setLink(term, formName, url) {
    this.#file.terms[term] = { ...(this.#file.terms[term] || {}), [formName]: url };
  }

  clearLink(term, formName) {
    if (this.#file.terms[term] != undefined) delete this.#file.terms[term][formName];
  }

  /**
   * @returns {boolean}
   */
  save() {
    return DataFile.saveValidated(this.#file, (data) => FormLinkStore.validate(data), "Form links");
  }
}
