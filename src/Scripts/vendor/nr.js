if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

/** @type {Draft["insertTemplate"]} */
Draft.prototype.insertTemplate = function (templateName) {
  if (templateName == undefined) return;

  const fmCloud = FileManager.createCloud();
  const templateDir = "/Library/Templates/";
  const template = fmCloud.readString(templateDir + templateName);

  this.content = this.processTemplate(template);
  this.update();
};

/** @type {Draft["activate"]} */
Draft.prototype.activate = function (actionGroup, workspaceName = "default") {
  editor.load(this);
  editor.activate();

  DraftsRuntime.loadWorkspace(workspaceName);

  if (actionGroup != undefined) {
    const group = ActionGroup.find(actionGroup);
    app.loadActionBarGroup(group);
  }
};

/** @type {Draft["archive"]} */
Draft.prototype.archive = function () {
  this.isArchived = true;
  this.update();
};

/** @type {Draft["trash"]} */
Draft.prototype.trash = function () {
  this.isTrashed = true;
  this.update();
};

/**
 * @param {string[]} draftTags
 * @param {string} [template]
 * @param {Record<string, string>} [templateTags]
 * @returns {Draft}
 */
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

/**
 * @param {string} [templateName]
 * @returns {string | undefined}
 */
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

/**
 * @param {string} str
 * @param {boolean} [lower]
 * @returns {string}
 */
function capitalize(str, lower = false) {
  if (lower) {
    return str.toLowerCase();
  } else {
    return str.replace(/(?:^|\s|["'([{])+\S/g, (match) => match.toUpperCase());
  }
}

/** @returns {void} */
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

/**
 * @param {string} [spaceReplaceChar]
 * @returns {void}
 */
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

/**
 * @param {string[]} actions
 * @returns {void}
 */
function actionMenu(actions) {
  const actionName = draft.getTemplateTag("draft_action") || chooseAction(actions);
  if (actionName == undefined) return;

  DraftsRuntime.queueAction(actionName, draft);
}

/**
 * @param {string[]} actions
 * @returns {string | undefined}
 */
function chooseAction(actions) {
  let p = Prompt.create();
  p.title = "Choose Next Action";
  actions.forEach((action) => p.addButton(action));

  if (p.show() == false) DraftsRuntime.cancel();

  return actions.filter((action) => p.buttonPressed == action)[0];
}

/**
 * @param {string} baseURL
 * @param {Record<string, string>} [params]
 * @param {boolean} [waitForResponse]
 * @param {string} [message]
 * @param {string} [failMessage]
 * @returns {{ [x: string]: any } | undefined}
 */
function openCallback(
  baseURL,
  params = {},
  waitForResponse = true,
  message = "Success!",
  failMessage,
) {
  const cb = CallbackURL.create();
  cb.waitForResponse = waitForResponse;
  cb.baseURL = baseURL;

  for (const [key, value] of Object.entries(params)) {
    cb.addParameter(key, value);
  }

  if (cb.open() == false) {
    console.log(cb.status);
    DraftsRuntime.fail(failMessage);
    return undefined;
  }

  console.log(message);
  return cb.callbackResponse;
}

/**
 * @param {string} title
 * @param {string} message
 * @returns {boolean}
 */
function displayMessage(title, message) {
  const p = Prompt.create();
  p.title = title;
  p.message = message;
  p.addButton("OK");
  p.isCancellable = false;
  return p.show();
}

/**
 * @param {Draft} d
 * @returns {void}
 */
function setCursorLocation(d) {
  let loc = d.content.indexOf("<|>");
  if (loc != -1) {
    editor.setText(editor.getText().replace("<|>", ""));
    editor.setSelectedRange(loc, 0);
  }
}

/**
 * @param {string} file
 * @param {string} [filesPath]
 * @returns {any}
 */
function parseJSONFromiCloudFile(file, filesPath = "/Library/Data/") {
  let fmCloud = FileManager.createCloud();
  return fmCloud.readJSON(filesPath + file);
}

/** @returns {string} */
function getWorkingTitle() {
  let p = Prompt.create();
  p.title = "Working title?";
  p.message = "Please enter a working title for your draft (no markdown):";

  p.addTextField("workingTitle", "", "");
  p.addButton("Ok");

  if (p.show() == false) return "";

  return p.fieldValues["workingTitle"];
}

/**
 * @param {string} file
 * @returns {any}
 */
function loadSettings(file) {
  const fmCloud = FileManager.createCloud();
  if (file.endsWith(".yaml")) {
    if (typeof CloudFS == "undefined") require("modules/cp/filesystems/CloudFS.js");
    CloudFS.warnDeprecatedYAML(file, "loadSettings");
  }
  const jsonFile = file.replace(/\.yaml$/, ".json");
  return fmCloud.readJSON(`/Library/Data/${jsonFile}`);
}
