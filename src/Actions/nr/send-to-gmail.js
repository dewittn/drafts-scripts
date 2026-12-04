require("vendor/nr.js");
require("shared/libraries/DraftsUI.js");
require("modules/nr/GmailSender.js");

function sendToGmail() {
  const settings = loadSettings("nr-settings.json");
  new GmailSender(settings.gmail, new DraftsUI()).send(draft.content, draft.displayTitle);
}

sendToGmail();
