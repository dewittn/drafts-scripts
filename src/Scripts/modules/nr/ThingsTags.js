class ThingsTags {
  static noteBreak(line) {
    const indent = line.match(/^\s*/)[0];
    const withoutTags = line.replace(/(\s+@[^\s(]+(\([^)]*\))?)+\s*$/, "").trimEnd();
    const isItem = /^\s*[-*+] /.test(line) || withoutTags.endsWith(":");
    return `\n${indent}${isItem ? "\t" : ""}`;
  }

  static area(name) {
    return `@area(${name})`;
  }

  static tags(names = []) {
    return names.length ? `@tags(${names.join(", ")})` : null;
  }

  static project({ title, id }, projects = []) {
    const sharedTitle = projects.filter((other) => other.title == title).length > 1;
    return sharedTitle ? `@listID(${id})` : `@project(${title})`;
  }

  static when(date, reminder = false) {
    const day = strftime(date, "%Y-%m-%d");
    return reminder ? `@when(${day}@${strftime(date, "%H:%M")})` : `@when(${day})`;
  }

  static due(date) {
    return `@due(${strftime(date, "%Y-%m-%d")})`;
  }
}
