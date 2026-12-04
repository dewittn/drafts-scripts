require("shared/libraries/DraftsUI.js");
require("modules/nr/ThingsTags.js");

function addNote() {
  const ui = new DraftsUI();
  ui.insertAtLineEnd(ThingsTags.noteBreak(ui.currentLine()));
}

addNote();
