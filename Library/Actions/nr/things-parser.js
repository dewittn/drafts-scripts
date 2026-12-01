require("shared/libraries/DraftsUI.js");
require("shared/libraries/MustachePrompt.js");
require("modules/nr/ThingsParser.js");

function thingsParser() {
  const text = new MustachePrompt(new DraftsUI(), { title: "Things Parser" }).render(draft.content);
  if (text == null) return context.cancel();

  const parser = new ThingsParser();
  const items = parser.parse(draft.processTemplate(text));
  if (items.length == 0) return context.cancel("No projects or to-dos to send to Things");

  parser.open(items);
}

thingsParser();
