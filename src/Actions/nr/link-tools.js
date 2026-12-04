require("shared/libraries/ActionMenu.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

function isUrl(s) {
  var regexp =
    /(ftp|http|https):\/\/(\w+:{0,1}\w*@)?(\S+)(:[0-9]+)?(\/|\/([\w#!:.?+=&%@!\-\/]))?/;
  return regexp.test(s);
}

function main() {
  const selected = editor.getSelectedText();
  const clipboard = app.getClipboard();
  const actionMenu = ActionMenu.createFromGroup("Link Actions");

  if (isUrl(selected)) return actionMenu.selectAction("Insert Website Title");

  if (isUrl(clipboard)) {
    actionMenu.selectAction("Markdown Link");
    DraftsRuntime.queueAction("Clear Clipboard", draft);
    return;
  }

  actionMenu.select();
}

main();
