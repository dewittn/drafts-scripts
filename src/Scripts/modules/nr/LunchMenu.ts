class LunchMenu {
  static months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

  static imageOnly = /^\(image only/i;

  static find({ menuTag, menuDraftUUID }: LunchMenuSettings): Draft | undefined {
    const openDraft = typeof draft == "undefined" ? undefined : draft;
    if (openDraft?.hasTag(menuTag)) return openDraft;

    const byUUID = menuDraftUUID ? Draft.find(menuDraftUUID) : undefined;
    return byUUID ?? Draft.query("", "all", [menuTag], [], "created", true)[0];
  }

  static dayOn(days: LunchDay[], date: Date): LunchDay | undefined {
    return days.find((day) => day.date.toDateString() == date.toDateString());
  }

  static parse(content: string = ""): LunchDay[] {
    const week = LunchMenu.week(content);
    if (week == undefined) return [];

    return LunchMenu.daySections(content)
      .map((section) => LunchMenu.#day(section, week))
      .filter((day): day is LunchDay => day != null);
  }

  static week(content: string): LunchWeek | undefined {
    const match = content.match(/^#\s.*?(\w{3})\w*\s+\d+\s+to\s+(\w{3})\w*\s+\d+,\s*(\d{4})/m);
    if (match == null) return undefined;

    const [, start, end, year] = match;
    const startMonth = LunchMenu.monthIndex(start);
    const wraps = LunchMenu.monthIndex(end) < startMonth;
    return { startMonth, startYear: Number(year) - (wraps ? 1 : 0) };
  }

  static monthIndex(name: string = ""): number {
    return LunchMenu.months.indexOf(name.slice(0, 3).toLowerCase());
  }

  static daySections(content: string): string[] {
    return content
      .split(/^(?=##\s)/m)
      .filter((section) => section.startsWith("## "))
      .map((section) => section.split("\n----")[0]);
  }

  static #day(section: string, { startMonth, startYear }: LunchWeek): LunchDay | null {
    const [header, ...lines] = section.trim().split("\n");
    const match = header.match(/^##\s+(\w+),\s+(\w+)\s+(\d+)/);
    if (match == null) return null;

    const [, weekday, monthName, dayNumber] = match;
    const month = LunchMenu.monthIndex(monthName);
    const year = month < startMonth ? startYear + 1 : startYear;

    const blocks = LunchMenu.#blocks(lines);
    return {
      date: new Date(year, month, Number(dayNumber)),
      weekday,
      items: blocks.flatMap((block) => block.items),
      notes: blocks.map((block) => [block.heading, ...block.items.map((item) => `- ${item}`)].filter(Boolean).join("\n")).join("\n\n"),
    };
  }

  static #blocks(lines: string[]): LunchBlock[] {
    return lines
      .join("\n")
      .split(/\n\s*\n/)
      .map((block) => {
        const blockLines = block.trim().split("\n").map((line) => line.trim());
        const heading = blockLines.find((line) => !line.startsWith("- ")) ?? "";
        const items = blockLines
          .filter((line) => line.startsWith("- "))
          .map((line) => line.slice(2).trim())
          .filter((item) => item != "" && !LunchMenu.imageOnly.test(item));
        return { heading, items };
      })
      .filter((block) => block.items.length > 0);
  }
}
