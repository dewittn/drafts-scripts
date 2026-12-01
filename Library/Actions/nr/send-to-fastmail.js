require("vendor/nr.js");
require("shared/libraries/DraftsUI.js");
require("modules/nr/FastmailSender.js");

function sendToFastmail() {
  const settings = loadSettings("nr-settings.json");
  new FastmailSender(settings.fastmail, new DraftsUI()).send(draft.content, draft.displayTitle);
}

sendToFastmail();
