class SeasonRecordTable {
  static separatorPattern = /^\|(\s*:?-+:?\s*\|)+$/;

  static tallyPattern = /\s*\(\d+-\d+-\d+\)\s*$/;

  static tally(games: TalliedGame[]): string {
    const recorded = games.filter((game) => game.recorded);
    const count = (result: GameResult) => recorded.filter((game) => game.result == result).length;
    return `${count("Win")}-${count("Loss")}-${count("Draw")}`;
  }

  static withTally(lines: string[], tally: string): string[] {
    if (typeof MarkdownSections == "undefined") require("shared/libraries/MarkdownSections.js");
    const title = MarkdownSections.titleIndex(lines);
    if (title == -1) return [...lines];

    const bareTitle = lines[title].replace(SeasonRecordTable.tallyPattern, "").trimEnd();
    return MarkdownSections.replaceTitle(lines, `${bareTitle} (${tally})`);
  }

  static separatorIndex(lines: string[]): number {
    return lines.findIndex((line) => SeasonRecordTable.separatorPattern.test(line.trim()));
  }

  static existingRows(lines: string[]): string[] {
    const separator = SeasonRecordTable.separatorIndex(lines);
    if (separator == -1) return [];
    return lines.slice(separator + 1).filter((line) => line.trim() != "");
  }

  static rebuild(lines: string[], rows: string[], expectedGone: string[] = []): RebuiltRecord | undefined {
    const separator = SeasonRecordTable.separatorIndex(lines);
    if (separator == -1) return undefined;

    const trailing = lines.length > separator + 1 && lines[lines.length - 1] == "" ? [""] : [];
    const updated = [...lines.slice(0, separator + 1), ...rows, ...trailing];
    const vanished = SeasonRecordTable.#missingFrom(SeasonRecordTable.existingRows(lines), rows);
    return { lines: updated, vanished: SeasonRecordTable.#missingFrom(vanished, expectedGone) };
  }

  static #missingFrom(from: string[], among: string[]): string[] {
    const unmatched = among.map((line) => line.trim());
    return from.filter((line) => {
      const index = unmatched.indexOf(line.trim());
      if (index == -1) return true;
      unmatched.splice(index, 1);
      return false;
    });
  }
}
