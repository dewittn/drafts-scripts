require("shared/libraries/ulysses-v2.js");
require("modules/cp/utils/TextUtilities.js");

const INBOX_ID = "hZ7IX2jqKbVmPGlYUXkZjQ";

const markdownXL = new TextUtilities().convertMarkdown(draft.content);
const ulysses = Ulysses.create();
const sheet = ulysses.newSheet(markdownXL, INBOX_ID);

if (ulysses.error || sheet?.identifier == undefined) {
  DraftsUI.displayError(`Ulysses error ${ulysses.errorCode}: sheet not created`, { errorMessage: ulysses.errorMessage });
} else {
  app.setClipboard(markdownXL);
  app.displayInfoMessage("Sheet created. In Ulysses, select all, then Edit > Paste > Raw Source Block.");
}
