if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");
if (typeof Dates == "undefined") require("shared/libraries/Dates.js");

class ItemsToPack {
  static tripMenu: MenuPrompt = {
    menuTitle: "Prepare for a trip.",
    menuMessage: "Fill out these details about your trip:",
    menuItems: [
      { type: "textField", data: { name: "destination", label: "Destination" } },
      { type: "datePicker", data: { name: "departure", label: "Departure Date:", options: { mode: "date" } } },
      { type: "button", data: { name: "Create in Things", value: "create", isDefault: true } },
      { type: "button", data: { name: "Modify first", value: "modify" } },
    ],
  };

  #ui: UIService;

  constructor(ui: UIService) {
    this.#ui = ui;
  }

  static templateTags(destination: string, departure: Date): { destination: string; deadline: string } {
    return { destination, deadline: Dates.formatYMD(ItemsToPack.dayBefore(departure)) };
  }

  static dayBefore(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  }

  prepare(): void {
    const tripPrompt = this.#ui.buildMenu(ItemsToPack.tripMenu);
    if (!tripPrompt.show()) return;

    const { destination, departure } = tripPrompt.fieldValues;
    const packingList = new Template({
      templateFile: "nr/items-to-pack.md",
      templateTags: ItemsToPack.templateTags(destination, departure),
      draftTags: ["things"],
    });
    if (packingList.templateMissing) return;

    if (tripPrompt.buttonPressed == "modify") {
      packingList.save().activate();
      return;
    }
    DraftsRuntime.queueAction("Things Parser", packingList.draft);
  }
}
