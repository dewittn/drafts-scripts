require("vendor/nr.js");
require("shared/libraries/DraftsUI.js");
require("modules/nr/ThingsTags.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

function insertThingsDate() {
  const { dateMenu } = loadSettings("nr-settings.json").things;
  const ui = new DraftsUI();

  const menu = ui.buildMenu(dateMenu);
  if (!menu.show()) return DraftsRuntime.cancel();

  const { date, reminder } = menu.fieldValues;
  const tagFor = {
    when: () => ThingsTags.when(date, reminder),
    due: () => ThingsTags.due(date),
  };
  ui.insertAtCursor(tagFor[menu.buttonPressed]());
}

insertThingsDate();
