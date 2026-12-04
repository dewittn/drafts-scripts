require("vendor/nr.js");
require("shared/libraries/DraftsUI.js");
require("shared/libraries/MarkdownSections.js");
require("modules/nr/ThingsParser.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

function sendTodosToThings() {
  const { todoHeading } = loadSettings("nr-settings.json").things;
  const lines = draft.content.split("\n");
  const todos = MarkdownSections.body(lines, todoHeading)?.join("\n");
  if (todos == undefined) return;

  const parser = new ThingsParser();
  const items = parser.parse(todos);
  if (items.length && !parser.send(items)) {
    DraftsRuntime.fail("Things did not add the to-dos");
    return;
  }

  const unsent = parser.unsent(todos);
  if (unsent.length) {
    new DraftsUI().displayWarningMessage(`Not sent to Things, so To-Dos stays on the page: ${unsent.join(", ")}`);
    return;
  }

  draft.content = MarkdownSections.removeSection(lines, todoHeading).join("\n");
  draft.update();
}

sendTodosToThings();
