if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");
//------------
// Extend Draft Object

Draft.prototype.insertTemplate = function (templateName) {
  if (templateName == undefined) return;

  const fmCloud = FileManager.createCloud();
  const templateDir = "/Library/Templates/";
  const template = fmCloud.readString(templateDir + templateName);

  this.content = this.processTemplate(template);
  this.update();
};

Draft.prototype.activate = function (actionGroup, workspaceName = "default") {
  editor.load(this);
  editor.activate();

  DraftsRuntime.loadWorkspace(workspaceName);

  if (actionGroup != undefined) {
    const group = ActionGroup.find(actionGroup);
    app.loadActionBarGroup(group);
  }
};

Draft.prototype.archive = function () {
  this.isAchived = true;
  this.update();
};

Draft.prototype.trash = function () {
  this.isTrashed = true;
  this.update();
};

//---------//
// Global Functions

function newDraft(draftTags, template, templateTags) {
  const d = Draft.create();
  draftTags.forEach((tag) => d.addTag(tag));

  if (templateTags != undefined) {
    for (const [key, value] of Object.entries(templateTags)) {
      d.setTemplateTag(key, value);
    }
  }

  if (template != undefined) d.insertTemplate(template);

  return d;
}

function fetchTemplate(templateName) {
  var template;
  if (templateName) {
    let fmCloud = FileManager.createCloud();
    let templateDir = "/Library/Templates/";
    template = fmCloud.readString(templateDir + templateName);
  } else {
    template = "";
  }
  return template;
}

function capitalize(str, lower = false) {
  if (lower) {
    return str.toLowerCase();
  } else {
    return str.replace(/(?:^|\s|["'([{])+\S/g, (match) => match.toUpperCase());
  }
}

function appendTags() {
  var appendText = "\n";
  var tags = draft.tags;

  if (tags.length > 0) {
    tags.forEach(splitTags);
    function splitTags(tag, index) {
      var endText = /\s/.test(tag) ? "#" : "";
      tags[index] = "#" + capitalize(tag) + endText;
    }

    appendText += tags.join("\n");
    draft.content += appendText;
    draft.update();
  }
}

function hashTags(spaceReplaceChar = "/") {
  var appendText = "\n";
  var tags = draft.tags;

  if (tags.length > 0) {
    tags.forEach(splitTags);
    function splitTags(tag, index) {
      tags[index] = "#" + capitalize(tag).replace(/ /g, spaceReplaceChar);
    }

    draft.setTemplateTag("hashTags", tags.join(" "));
  }
}

function actionMenu(actions) {
  const draftAction = draft.getTemplateTag("draft_action");
  const nextAction = Action.find(
    draftAction == undefined ? draftAction : chooseAction(actions),
  );

  app.queueAction(nextAction, draft);
}

function chooseAction(actions) {
  let p = Prompt.create();
  p.title = "Choose Next Action";
  actions.forEach((action) => p.addButton(action));

  if (p.show() == false) DraftsRuntime.cancel();

  return actions.filter((action) => p.buttonPressed == action)[0];
}

function openCallback(
  baseURL,
  params = {},
  waitForResponse = true,
  message = "Sucess!",
) {
  const cb = CallbackURL.create();
  cb.waitForResponse = waitForResponse;
  cb.baseURL = baseURL;

  for (const [key, value] of Object.entries(params)) {
    cb.addParameter(key, value);
  }

  if (cb.open() == false) {
    console.log(cb.status);
    return DraftsRuntime.fail();
  }

  console.log(message);
  return cb.callbackResponse;
}

function displayMessage(title, message) {
  const p = Prompt.create();
  p.title = title;
  p.message = message;
  p.addButton("OK", true);
  p.isCancellable = false;
  return p.show();
}

function setCursorLocation(d) {
  let loc = d.content.search("<|>");
  if (loc != -1) {
    editor.setText(editor.getText().replace("<|>", ""));
    editor.setSelectedRange(loc, 0);
  }
}

function parseJSONFromiCloudFile(file, filesPath = "/Library/Data/") {
  let fmCloud = FileManager.createCloud();
  return fmCloud.readJSON(filesPath + file);
}

function getWorkingTitle() {
  let p = Prompt.create();
  p.title = "Working title?";
  p.message = "Please enter a working title for your draft (no markdown):";

  p.addTextField("workingTitle", "", "");
  p.addButton("Ok");

  if (p.show() == false) return "";

  return p.fieldValues["workingTitle"];
}

function loadSettings(file) {
  const fmCloud = FileManager.createCloud();
  if (file.endsWith(".yaml")) {
    if (typeof CloudFS == "undefined") require("modules/cp/filesystems/CloudFS.js");
    CloudFS.warnDeprecatedYAML(file, "loadSettings");
  }
  const jsonFile = file.replace(/\.yaml$/, ".json");
  return fmCloud.readJSON(`/Library/Data/${jsonFile}`);
}
