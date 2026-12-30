require("vendor/nr.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");
const defaultTag = "morning pages";

Draft.prototype.isMorningPage = (tagName = defaultTag) => draft.hasTag(tagName);

function startMorningPages(tagName = defaultTag) {
  DraftsRuntime.loadWorkspace("default");

  let p = Prompt.create();
  p.title = "Morning Pages";
  p.message =
    "Do not over-think Morning Pages\njust write three pages of anything...\nand then do it again tomorrow.";
  p.addButton("Go");
  p.isCancellable = false;
  p.show();

  const template = tagName.replace(" ", "-") + ".md";
  let d = newDraft([tagName], template);
  d.update();

  d.activate();
  setCursorLocation(d);
}

function saveMorningPages() {
  let actions = ["Send To-do’s to things"];
  if (draft.selectionLength) actions.unshift("New from selection");

  actions.forEach((name) => DraftsRuntime.queueAction(name, draft));

  let d = Draft.find(draft.uuid);
  d.setTemplateTag("journal", "Journal");
  DraftsRuntime.queueAction("DayOne", d);
  DraftsRuntime.queueOptionalAction("Morning Pages Webhook", draft);

  const baseURL =
    "streaks://x-callback-url/completed/80A47244-0FF2-4F55-919A-D783EF8CF3F2";
  if (device.model != "Mac") openCallback(baseURL);

  draft.trash();
}

if (draft.isMorningPage()) {
  saveMorningPages();
} else {
  startMorningPages();
}
