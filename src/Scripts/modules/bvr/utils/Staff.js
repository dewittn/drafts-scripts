class Staff {
  #people;

  constructor(people = {}) {
    this.#people = people;
  }

  static load(path) {
    if (typeof DataFile == "undefined") require("modules/cp/filesystems/CloudFS.js");
    const data = /** @type {StaffFile | undefined} */ (DataFile.load(path));
    return new Staff(data?.people);
  }

  static parseInitials(text) {
    const parts = `${text || ""}`.split(/[\s,;]+/).map((part) => part.trim().toUpperCase());
    return [...new Set(parts.filter((part) => part != ""))];
  }

  unknown(initialsList) {
    return initialsList.filter((initials) => !this.has(initials));
  }

  has(initials) {
    return this.#people[initials] != undefined;
  }

  contact(initials, field) {
    return this.contacts([initials], field)[0];
  }

  detail(initials, field) {
    return this.#people[initials]?.[field];
  }

  coachName(initials) {
    const person = this.#people[initials];
    if (person?.coachName) return person.coachName;
    return this.contact(initials, "name");
  }

  contacts(initialsList, field) {
    const missing = this.unknown(initialsList);
    if (missing.length > 0) {
      throw new Error(`No one in staff.yaml.tpl has the initials ${missing.join(", ")}`);
    }

    const lacking = initialsList.filter((initials) => !this.#people[initials][field]);
    if (lacking.length > 0) {
      throw new Error(`staff.yaml.tpl has no ${field} for ${lacking.join(", ")}`);
    }

    return initialsList.map((initials) => this.#people[initials][field]);
  }
}
