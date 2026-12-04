require("vendor/nr.js");
require("shared/libraries/DraftsUI.js");
require("modules/nr/WhatsForLunch.js");

const settings = loadSettings("nr-settings.json");
new WhatsForLunch(settings.whatsForLunch, new DraftsUI()).show();
