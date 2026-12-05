class PracticePlanTodos {
  static sectionHeading = /^##\s+todos\s*$/i;
  static openTask = /^\s*- \[ \]\s*(.*)$/;
  static groupLabel = /^([^-].*):\s*$/;

  static outstanding(content: string): TodoGroup[] {
    const groups: TodoGroup[] = [{ label: "", items: [] }];
    PracticePlanTodos.#sectionLines(content).forEach((line) => {
      const label = line.trim().match(PracticePlanTodos.groupLabel)?.[1].trim();
      if (label) return groups.push({ label, items: [] });

      const item = line.match(PracticePlanTodos.openTask)?.[1].trim();
      if (item) groups[groups.length - 1].items.push(item);
    });
    return groups.filter((group) => group.items.length > 0);
  }

  static message(groups: TodoGroup[]): string {
    return groups
      .map(({ label, items }) => [label, ...items.map((item) => `- ${item}`)].filter((line) => line != "").join("\n"))
      .join("\n\n");
  }

  static #sectionLines(content: string): string[] {
    const lines = `${content || ""}`.split("\n");
    const start = lines.findIndex((line) => PracticePlanTodos.sectionHeading.test(line.trim()));
    if (start == -1) return [];

    const rest = lines.slice(start + 1);
    const end = rest.findIndex((line) => line.startsWith("## "));
    return end == -1 ? rest : rest.slice(0, end);
  }
}
