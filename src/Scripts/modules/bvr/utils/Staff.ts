class Staff {
  #people: Record<string, StaffMember>;

  constructor(people: Record<string, StaffMember> = {}) {
    this.#people = people;
  }

  static load(path: string): Staff {
    if (typeof DataFile == "undefined") require("modules/cp/filesystems/CloudFS.js");
    const data = DataFile.load(path) as StaffFile | undefined;
    return new Staff(data?.people);
  }

  static parseInitials(text: string | undefined): string[] {
    const parts = `${text || ""}`.split(/[\s,;]+/).map((part) => part.trim().toUpperCase());
    return [...new Set(parts.filter((part) => part != ""))];
  }

  unknown(initialsList: string[]): string[] {
    return initialsList.filter((initials) => !this.has(initials));
  }

  has(initials: string): boolean {
    return this.#people[initials] != undefined;
  }

  contact(initials: string, field: StaffContactField): string {
    return this.contacts([initials], field)[0];
  }

  detail<Field extends keyof StaffMember>(initials: string, field: Field): StaffMember[Field] | undefined {
    return this.#people[initials]?.[field];
  }

  coachName(initials: string): string {
    const person = this.#people[initials];
    if (person?.coachName) return person.coachName;
    return this.contact(initials, "name");
  }

  contacts(initialsList: string[], field: StaffContactField): string[] {
    const missing = this.unknown(initialsList);
    if (missing.length > 0) {
      throw new Error(`No one in staff.yaml.tpl has the initials ${missing.join(", ")}`);
    }

    const values = initialsList.map((initials) => this.#people[initials][field]);
    const lacking = initialsList.filter((_initials, index) => !values[index]);
    if (lacking.length > 0) {
      throw new Error(`staff.yaml.tpl has no ${field} for ${lacking.join(", ")}`);
    }

    return values.filter((value): value is string => Boolean(value));
  }
}
