if (typeof ActionMenu == "undefined") require("shared/libraries/ActionMenu.js");

const actionMenu = ActionMenu.createFromList(actionList);
actionMenu.select();
