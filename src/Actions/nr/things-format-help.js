require("vendor/nr.js");
require("shared/libraries/DraftsUI.js");

function thingsFormatHelp() {
  const { help } = loadSettings("nr-settings.json").things;
  new DraftsUI().showPages(help);
}

thingsFormatHelp();
