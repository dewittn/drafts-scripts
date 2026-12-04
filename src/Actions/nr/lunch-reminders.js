require("vendor/nr.js");
require("shared/libraries/DraftsUI.js");
require("modules/nr/LunchReminders.js");

const settings = loadSettings("nr-settings.json");
new LunchReminders(settings.lunchReminders, new DraftsUI()).create();
