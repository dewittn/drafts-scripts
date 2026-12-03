require("vendor/nr.js");
require("shared/libraries/DraftsUI.js");
require("modules/nr/ThingsTags.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

function insertThingsTags() {
  const { tags, tagMenu } = loadSettings("nr-settings.json").things;
  const ui = new DraftsUI();
  const menuItems = [
    { type: "select", data: { name: "tags", label: "", values: tags, allowMultiple: true } },
    { type: "button", data: { name: "Insert", value: "insert", isDefault: true } },
  ];

  const menu = ui.buildMenu({ ...tagMenu, menuItems });
  if (!menu.show()) return DraftsRuntime.cancel();

  const picked = ThingsTags.tags(menu.fieldValues.tags);
  if (picked == null) return DraftsRuntime.cancel("No tags picked");

  ui.insertAtCursor(picked);
}

insertThingsTags();
