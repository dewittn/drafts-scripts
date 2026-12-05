class MustachePrompt {
  static variablePattern = /{{(?:(date|bool):)?([#^])?(\w+)\??([+-]\d+[dwm])?}}/g;
  static offsetPattern = /([+-])(\d+)([dwm])/;
  static fieldTypes: Record<string, MenuItemType> = { text: "textField", date: "datePicker", bool: "switch" };
  static fieldDefaults: Record<string, Partial<MenuItemData>> = { text: {}, date: { options: { mode: "date" } }, bool: { initialValue: false } };

  #ui: UIService;
  #dateFormat: string;
  #title: string;

  constructor(ui: UIService, { dateFormat = "%Y-%m-%d", title = "Fill in the template" }: MustachePromptOptions = {}) {
    this.#ui = ui;
    this.#dateFormat = dateFormat;
    this.#title = title;
  }

  render(text: string): string | null {
    const variables = MustachePrompt.findVariables(text);
    if (variables.size == 0) return text;

    const prompt = this.#ui.buildMenu(this.#menu(variables));
    if (!prompt.show()) return null;

    const template = MustacheTemplate.createWithTemplate(MustachePrompt.plainTags(text, variables));
    template.contentType = "text";
    return template.render(this.#values(variables, prompt.fieldValues));
  }

  static findVariables(text: string): Map<string, MustacheVariable> {
    const variables = new Map<string, MustacheVariable>();
    for (const [tag, type, modifier, name, offset] of text.matchAll(MustachePrompt.variablePattern)) {
      const variable: MustacheVariable = variables.get(name) ?? { name, tags: [] };
      variable.type ??= type;
      variable.isSection ||= modifier == "#";
      variable.tags.push({ tag, type, offset });
      variables.set(name, variable);
    }
    return variables;
  }

  static plainTags(text: string, variables: Map<string, MustacheVariable>): string {
    for (const variable of variables.values()) {
      for (const { tag, type, offset } of variable.tags) {
        let plain = type ? tag.replace(`${type}:`, "") : tag;
        if (offset) plain = plain.replace(offset, MustachePrompt.offsetKey(offset));
        text = text.replaceAll(tag, plain);
      }
    }
    return text;
  }

  static offsetKey(offset: string): string {
    return offset.replace("+", "_offset_forward_").replace("-", "_offset_backwards_");
  }

  static offsetDate(date: Date, offset: string): Date {
    const match = offset.match(MustachePrompt.offsetPattern);
    if (match == null) return new Date(date);

    const [, sign, amount, unit] = match;
    const count = (sign == "+" ? 1 : -1) * parseInt(amount);
    const result = new Date(date);

    if (unit == "d") result.setDate(result.getDate() + count);
    if (unit == "w") result.setDate(result.getDate() + count * 7);
    if (unit == "m") {
      const day = result.getDate();
      result.setMonth(result.getMonth() + count);
      if (result.getDate() != day) result.setDate(0);
    }
    return result;
  }

  #menu(variables: Map<string, MustacheVariable>): MenuPrompt {
    const fields = [...variables.values()].map(({ name, type = "text" }) => ({
      type: MustachePrompt.fieldTypes[type],
      data: { name, label: name, ...MustachePrompt.fieldDefaults[type] },
    }));
    const ok: MenuItem = { type: "button", data: { name: "OK", value: "ok", isDefault: true } };
    return { menuTitle: this.#title, menuItems: [...fields, ok] };
  }

  #values(variables: Map<string, MustacheVariable>, fieldValues: Record<string, unknown>): Record<string, unknown> {
    const data: Record<string, unknown> = {};
    for (const variable of variables.values()) {
      const value = fieldValues[variable.name];
      data[variable.name] = this.#value(variable, value);

      if (!(value instanceof Date)) continue;
      for (const { offset } of variable.tags.filter((tag): tag is MustacheTag & { offset: string } => Boolean(tag.offset))) {
        const offsetDate = MustachePrompt.offsetDate(value, offset);
        data[variable.name + MustachePrompt.offsetKey(offset)] = strftime(offsetDate, this.#dateFormat);
      }
    }
    return data;
  }

  #value(variable: MustacheVariable, value: unknown): unknown {
    if (value instanceof Date) return strftime(value, this.#dateFormat);
    if (typeof value == "string" && variable.isSection && value.includes(",")) {
      return value.split(",").map((item) => item.trim());
    }
    return value;
  }
}
