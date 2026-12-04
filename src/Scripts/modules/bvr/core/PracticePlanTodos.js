class PracticePlanTodos {
  static sectionHeading = /^##\s+todos\s*$/i;
  static openTask = /^\s*- \[ \]\s*(.*)$/;
  static groupLabel = /^([^-].*):\s*$/;

  /**
   * @param {string} content
   * @returns {{ label: string, items: string[] }[]}
   */
  static outstanding(content) {
    const groups = [{ label: "", items: [] }];
    PracticePlanTodos.#sectionLines(content).forEach((line) => {
      const label = line.trim().match(PracticePlanTodos.groupLabel)?.[1].trim();
      if (label) return groups.push({ label, items: [] });

      const item = line.match(PracticePlanTodos.openTask)?.[1].trim();
      if (item) groups[groups.length - 1].items.push(item);
    });
    return groups.filter((group) => group.items.length > 0);
  }

  /**
   * @param {{ label: string, items: string[] }[]} groups
   * @returns {string}
   */
  static message(groups) {
    return groups
      .map(({ label, items }) => [label, ...items.map((item) => `- ${item}`)].filter((line) => line != "").join("\n"))
      .join("\n\n");
  }

  static #sectionLines(content) {
    const lines = `${content || ""}`.split("\n");
    const start = lines.findIndex((line) => PracticePlanTodos.sectionHeading.test(line.trim()));
    if (start == -1) return [];

    const rest = lines.slice(start + 1);
    const end = rest.findIndex((line) => line.startsWith("## "));
    return end == -1 ? rest : rest.slice(0, end);
  }
}
