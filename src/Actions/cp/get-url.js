require("modules/cp/core/ContentPipeline.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

const cp = new ContentPipeline();
const link = cp.getPublishedPostURL();

if (typeof link == "string") app.setClipboard(link);

if (draft.selectionLength > 0) DraftsRuntime.queueAction("Markdown Link", draft);
