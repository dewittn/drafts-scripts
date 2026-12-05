if (typeof DataFile == "undefined") require("modules/cp/filesystems/CloudFS.js");

class FormLinkStore {
  static schemaVersion = 1;
  #file: FormLinksFile;

  constructor(file: FormLinksFile) {
    this.#file = file;
  }

  static load(path: string): FormLinkStore {
    const file = DataFile.loadValidated(path, (data) => this.validate(data)) as FormLinksFile | undefined;
    if (file != undefined) return new FormLinkStore(file);
    return new FormLinkStore(DataFile.create(path, { schemaVersion: this.schemaVersion, terms: {} }) as FormLinksFile);
  }

  static validate(data: unknown): string | undefined {
    const isObject = DataFile.isObject;
    if (!isObject(data)) return "the file is empty or not a JSON object";
    if (data.schemaVersion !== this.schemaVersion) return `unknown schemaVersion ${JSON.stringify(data.schemaVersion)}`;
    const terms = data.terms;
    if (!isObject(terms)) return "terms is missing or not an object";
    const badTerm = Object.keys(terms).find((term) => !isObject(terms[term]));
    if (badTerm != undefined) return `term ${badTerm} is not an object`;
    return undefined;
  }

  static termFor(seasonID: string | null): string | undefined {
    const match = /^(\d{4})-(fall|winter|spring)$/i.exec(`${seasonID}`);
    return match == null ? undefined : `${match[1]}-${match[2].toLowerCase()}`;
  }

  link(term: string, formName: string): string | undefined {
    return this.#file.terms?.[term]?.[formName];
  }

  setLink(term: string, formName: string, url: string): void {
    this.#file.terms[term] = { ...(this.#file.terms[term] || {}), [formName]: url };
  }

  clearLink(term: string, formName: string): void {
    if (this.#file.terms[term] != undefined) delete this.#file.terms[term][formName];
  }

  save(): boolean {
    return DataFile.saveValidated(this.#file, (data) => FormLinkStore.validate(data), "Form links");
  }
}
