class ThingsTags {
  static noteBreak(line: string): string {
    const indent = line.match(/^\s*/)?.[0] ?? "";
    const withoutTags = line.replace(/(\s+@[^\s(]+(\([^)]*\))?)+\s*$/, "").trimEnd();
    const isItem = /^\s*[-*+] /.test(line) || withoutTags.endsWith(":");
    return `\n${indent}${isItem ? "\t" : ""}`;
  }

  static area(name: string): string {
    return `@area(${name})`;
  }

  static tags(names: string[] = []): string | null {
    return names.length ? `@tags(${names.join(", ")})` : null;
  }

  static project({ title, id }: ThingsProject, projects: ThingsProject[] = []): string {
    const sharedTitle = projects.filter((other) => other.title == title).length > 1;
    return sharedTitle ? `@listID(${id})` : `@project(${title})`;
  }

  static when(date: Date, reminder: boolean = false): string {
    const day = strftime(date, "%Y-%m-%d");
    return reminder ? `@when(${day}@${strftime(date, "%H:%M")})` : `@when(${day})`;
  }

  static due(date: Date): string {
    return `@due(${strftime(date, "%Y-%m-%d")})`;
  }
}
