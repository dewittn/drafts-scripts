require("vendor/nr.js");
require("shared/libraries/DraftsUI.js");
require("modules/nr/QueryTrackerCleanup.js");

const settings = loadSettings("nr-settings.json");
new QueryTrackerCleanup(settings.queryTracker, new DraftsUI()).clean(draft);
