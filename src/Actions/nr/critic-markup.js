require("shared/libraries/CriticMarkup.js");
require("shared/libraries/DraftsUI.js");

const markName =
  CriticMarkup.innermostMarkName(editor.getText(), editor.getSelectedRange()) || chooseMark();

if (markName) CriticMarkup.toggleInEditor(editor, markName);
else editor.activate();

function chooseMark() {
  const menu = new DraftsUI().buildMenu({ menuTitle: "CriticMarkup", menuItems: CriticMarkup.menuItems() });
  return menu.show() ? menu.buttonPressed : null;
}
