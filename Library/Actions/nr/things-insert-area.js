require("vendor/nr.js");
require("shared/libraries/DraftsUI.js");
require("modules/nr/ThingsTags.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

function insertThingsArea() {
  const { areas, areaMenu } = loadSettings("nr-settings.json").things;
  const ui = new DraftsUI();
  const menuItems = areas.map((area) => ({ type: "button", data: { name: area, value: area } }));

  const menu = ui.buildMenu({ ...areaMenu, menuItems });
  if (!menu.show()) return DraftsRuntime.cancel();

  ui.insertAtCursor(ThingsTags.area(menu.buttonPressed));
}

insertThingsArea();
