require("vendor/nr.js");
require("shared/libraries/DraftsUI.js");
require("modules/nr/ShortLinks.js");

function shortenLink() {
  const settings = loadSettings("nr-settings.json").kutt;
  new ShortLinks(settings, new DraftsUI()).shortenPrompted();
}

shortenLink();
