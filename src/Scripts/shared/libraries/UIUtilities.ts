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

  addRecordColumnsToMenuPicker(menuPicker: MenuPicker, menuSettings: MenuSettings, records: (TitledRecord | null)[] | undefined): void {
    if (menuPicker["columns"] != undefined) return;

    menuPicker["columns"] = this.createPickerFromRecords(records);
    menuSettings.menuItems.push({ type: "picker", data: menuPicker });
  }

  getTextFieldValueFromMenu(menu: Prompt): string {
    return menu.fieldValues[Object.keys(menu.fieldValues)[0]];
  }

  getFieldValuesFromPrompt(menu: Prompt, field: string): unknown {
    return menu.fieldValues[field];
  }
}
