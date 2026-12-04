require("modules/nr/BoldListItems.js");

draft.content = new BoldListItems().text(draft.content);
draft.update();
editor.activate();
