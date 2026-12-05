class MarkdownSections {
  static titleIndex(lines: string[]): number {
    return lines.findIndex((line) => line.startsWith("# "));
  }

  static headingIndex(lines: string[], heading: string): number {
    return lines.findIndex((line) => line.trimEnd() == heading);
  }

  static body(lines: string[], heading: string): string[] | undefined {
    const start = MarkdownSections.headingIndex(lines, heading);
    if (start == -1) return undefined;
    return lines.slice(start + 1, MarkdownSections.#bodyEnd(lines, start));
  }

  static replaceTitle(lines: string[], title: string): string[] {
    const index = MarkdownSections.titleIndex(lines);
    const updated = [...lines];
    if (index != -1) updated[index] = title;
    return updated;
  }

  static replaceBody(lines: string[], heading: string, bodyLines: string[]): string[] {
    const start = MarkdownSections.headingIndex(lines, heading);
    if (start == -1) return [...lines];
    const end = MarkdownSections.#bodyEnd(lines, start);
    return [...lines.slice(0, start + 1), ...bodyLines, ...lines.slice(end)];
  }

  static removeSection(lines: string[], heading: string): string[] {
    const start = MarkdownSections.headingIndex(lines, heading);
    if (start == -1) return [...lines];
    return [...lines.slice(0, start), ...lines.slice(MarkdownSections.#bodyEnd(lines, start))];
  }

  static transplant(target: string[], source: string[], headings: string[]): { lines: string[]; missing: string[] } {
    const missing: string[] = [];
    let lines = [...target];

    const sourceTitle = source[MarkdownSections.titleIndex(source)];
    if (sourceTitle == undefined || MarkdownSections.titleIndex(lines) == -1) {
      missing.push("title");
    } else {
      lines = MarkdownSections.replaceTitle(lines, sourceTitle);
    }

    for (const heading of headings) {
      const sourceBody = MarkdownSections.body(source, heading);
      if (sourceBody == undefined || MarkdownSections.headingIndex(lines, heading) == -1) {
        missing.push(heading);
        continue;
      }
      lines = MarkdownSections.replaceBody(lines, heading, sourceBody);
    }
    return { lines, missing };
  }

  static #bodyEnd(lines: string[], headingIndex: number): number {
    const level = MarkdownSections.#level(lines[headingIndex]);
    const next = lines.findIndex((line, i) => {
      const lineLevel = MarkdownSections.#level(line);
      return i > headingIndex && lineLevel > 0 && lineLevel <= level;
    });
    return next == -1 ? lines.length : next;
  }

  static #level(line: string): number {
    return line.match(/^(#{1,6}) /)?.[1].length ?? 0;
  }
}
