class UIUtilities implements UIUtilitiesService {
  constructor() {}

  createPickerFromRecords(records: (TitledRecord | null)[] | undefined): string[][] {
    if (records == undefined) return [[]];
    return [records.filter((record) => record != null).map((record) => record.fields.Title)];
  }

  getRecordFromPromptPicker<T>(prompt: Prompt, menuPicker: MenuPicker, records: T[]): T | undefined {
    const index = prompt.fieldValues[menuPicker.name][0];
    return records[index];
  }

  getIndexFromPromptPicker(prompt: Prompt, menuPicker: MenuPicker): number {
    return prompt.fieldValues[menuPicker.name][0];
  }

  menuWithRecordPicker(menuSettings: MenuPrompt, menuPicker: MenuPicker, records: (TitledRecord | null)[] | undefined): MenuPrompt {
    const picker: MenuItem = { type: "picker", data: { ...menuPicker, columns: this.createPickerFromRecords(records) } };
    return { ...menuSettings, menuItems: [...menuSettings.menuItems, picker] };
  }

  getTextFieldValueFromMenu(menu: Prompt): string {
    return menu.fieldValues[Object.keys(menu.fieldValues)[0]];
  }

  getFieldValuesFromPrompt(menu: Prompt, field: string): unknown {
    return menu.fieldValues[field];
  }
}
