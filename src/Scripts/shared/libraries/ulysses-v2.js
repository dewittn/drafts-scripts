if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class Ulysses {
  static callbackURL = "ulysses://x-callback-url/";
  #debug = false;
  #errorCode;
  #errorMessage;

  constructor() {}

  static create() {
    return new Ulysses();
  }

  // ***********
  // * Class Properties
  // ***********
  get debug() {
    return this.#debug;
  }

  set debug(state) {
    if (state == false) return;

    this.#debug = true;
  }

  get callbackURL() {
    return this.constructor.callbackURL;
  }

  get error() {
    return this.#errorCode != undefined;
  }

  get errorCode() {
    return this.#errorCode;
  }

  get errorMessage() {
    return this.#errorMessage;
  }

  // ***********
  // * Ulysses API Functions
  // ***********

  newSheet(text, group, textFormat = "markdown", index) {
    let params = {
      text: text,
      group: group,
    };
    if (this.#textFormatCheck(textFormat)) params["format"] = textFormat;
    if (this.#indexCheck(index)) params["index"] = index;

    const response = this.#openCallback("new-sheet", params);

    return response?.sheet ? new UlyssesSheet(response.sheet) : response;
  }

  newGroup(name, parent, index) {
    let params = { name: name };
    if (parent) params["parent"] = parent;
    if (this.#indexCheck(index)) params["index"] = index;

    return this.#openCallback("new-group", params);
  }

  insert(id, text, textFormat, position, newline) {
    if (!id) return this.#displayErrorMessage("TargetID missing!");

    let params = {
      id: id,
      text: text,
    };
    if (this.#textFormatCheck(textFormat)) params["format"] = textFormat;
    if (this.#potisionCheck(position)) params["position"] = position;
    if (this.#newlineCheck(newline)) params["newline"] = newline;

    return this.#openCallback("insert", params);
  }

  attachNote(id, text, textFormat = "markdown") {
    if (!this.#typeCheckString(id, "attachNote")) return;

    let params = {
      id: id,
      text: text,
    };
    if (this.#textFormatCheck(textFormat)) params["format"] = textFormat;

    return this.#openCallback("attach-note", params, false);
  }

  updateNote(id, text, index, textFormat) {
    if (!this.#typeCheckString(id, "updateNote")) return;

    this.#authorize();
    let params = {
      id: id,
      text: text,
      "access-token": this.accessToken,
    };
    if (this.#textFormatCheck(textFormat)) params["format"] = textFormat;
    if (this.#indexCheck(index)) params["index"] = index;

    return this.#openCallback("update-note", params, false);
  }

  removeNote(id, index) {
    if (!this.#typeCheckString(id, "removeNote")) return;

    this.#authorize();
    let params = {
      id: id,
      "access-token": this.accessToken,
    };
    if (this.#indexCheck(index)) params["index"] = index;

    return this.#openCallback("remove-note", params, false);
  }

  attachImage(id, image, imageFormat, filename) {
    if (!this.#typeCheckString(id, "attachImage")) return;

    let params = {
      id: id,
      image: HTML.escape(image),
      filename: filename,
    };
    if (this.#imageFormatCheck(imageFormat)) params["format"] = imageFormat;

    return this.#openCallback("attach-image", params, false);
  }

  attachKeywords(id, keywords) {
    if (!this.#typeCheckString(id, "attachKeywords")) return;

    const params = {
      id: id,
      keywords: keywords,
    };

    return this.#openCallback("attach-keywords", params);
  }

  removeKeywords(id, keywords) {
    if (!this.#typeCheckString(id, "removeKeywords")) return;

    this.#authorize();
    const params = {
      id: id,
      keywords: keywords,
      "access-token": this.accessToken,
    };

    return this.#openCallback("remove-keywords", params);
  }

  setGroupTitle(group, title) {
    if (!this.#typeCheckString(group, "setGroupTitle")) return;

    this.#authorize();
    const params = {
      group: group,
      title: title,
      "access-token": this.accessToken,
    };

    return this.#openCallback("set-group-title", params);
  }

  setSheetTitle(id, title, type) {
    if (!this.#typeCheckString(id, "setSheetTitle")) return;

    this.#authorize();
    let params = {
      id: id,
      title: title,
      "access-token": this.accessToken,
    };
    if (this.#typeCheck(type)) params["type"] = type;

    return this.#openCallback("set-sheet-title", params);
  }

  move(id, targetGroup, index) {
    if (!this.#typeCheckString(id, "move")) return;

    this.#authorize();
    let params = {
      id: id,
      targetGroup: targetGroup,
      "access-token": this.accessToken,
    };
    if (this.#indexCheck(index)) params["index"] = index;

    return this.#openCallback("move", params);
  }

  copy(id, targetGroup, index) {
    if (!this.#typeCheckString(id, "copy")) return;

    let params = {
      id: id,
      targetGroup: targetGroup,
    };
    if (this.#indexCheck(index)) params["index"] = index;

    return this.#openCallback("copy", params);
  }

  trash(id) {
    if (!this.#typeCheckString(id, "trash")) return;

    this.#authorize();
    const params = {
      id: id,
      "access-token": this.accessToken,
    };

    return this.#openCallback("trash", params, false);
  }

  getItem(id, recursive = "Yes") {
    if (!this.#typeCheckString(id, "getItem")) return;

    this.#authorize();
    const params = {
      id: id,
      recursive: recursive,
      "access-token": this.accessToken,
    };

    const response = this.#openCallback("get-item", params);
    return response?.item ? JSON.parse(response.item) : response;
  }

  getRootItems(recursive = "No") {
    this.#authorize();
    const params = {
      recursive: recursive,
      "access-token": this.accessToken,
    };

    const response = this.#openCallback("get-root-items", params);
    return response?.items ? JSON.parse(response.items) : response;
  }

  readSheet(id, text = "No") {
    if (!this.#typeCheckString(id, "readSheet")) return;

    this.#authorize();
    const params = {
      id: id,
      text: text,
      "access-token": this.accessToken,
    };

    const response = this.#openCallback("read-sheet", params);

    return response?.sheet ? new UlyssesSheet(response.sheet) : response;
  }

  getQuickLookUrl(id) {
    if (!id) return this.#displayErrorMessage("TargetID missing!");

    const model = device.model;
    if (model != "Mac") return;

    const params = {
      id: id,
    };

    const response = this.#openCallback("get-quick-look-url", params);
    return response?.url ? JSON.parse(response.url) : response;
  }

  open(id) {
    if (!id) return this.#displayErrorMessage("TargetID missing!");
    return this.#openURL("open", { id: id });
  }

  openAll() {
    this.#openCallback("open-all", {}, false);
  }

  openRecent() {
    this.#openCallback("open-recent", {}, false);
  }

  openFavorites() {
    this.#openCallback("open-favorites", {}, false);
  }

  getVersion() {
    return this.#openCallback("get-version");
  }

  // ***********
  // Private Functions
  // ***********

  #textFormatCheck(textFormat) {
    if (!this.#typeCheckString(textFormat, "#textFormatCheck")) return false;
    return textFormat.match(/^(markdown|text|html)$/);
  }

  #indexCheck(index) {
    return Number.isInteger(index);
  }

  #potisionCheck(potision) {
    if (!this.#typeCheckString(potision, "#potisionCheck")) return false;
    if (potision) return potision.match(/^(begin|end)$/);
  }

  #newlineCheck(newLine) {
    if (!this.#typeCheckString(newLine, "#newlineCheck")) return false;
    if (newLine) return newLine.match(/^(prepend|append|enclose)$/);
  }

  #typeCheck(type) {
    if (!this.#typeCheckString(type, "#typeCheck")) return false;
    if (type) return type.match(/^(heading[1-6]|comment|filename)$/);
  }

  #imageFormatCheck(imageFormat) {
    if (!this.#typeCheckString(imageFormat, "#imageFormatCheck")) return false;
    if (imageFormat) return imageFormat.match(/^(png|pdf|jpg|raw|gif)$/);
  }

  #authorize() {
    const model = device.model;
    const credential = Credential.create(`Ulysses (${model})`, "Ulysses API");
    credential.addPasswordField("access-token", "Access Token");
    this.accessToken = credential.getValue("access-token");
    if (this.accessToken) return;

    const response = this.#openCallback("authorize", {
      appname: `Drafts App (${model})`,
    });
    app.setClipboard(response["access-token"]);
    new DraftsUI()
      .buildMenu({
        ...DraftsUI.debugDialog,
        menuTitle: "Ulysses Access Token",
        menuMessage: `Your Ulysses access token for this device (${model}) has been copied to the clipboard.\n\nPlease paste it into the text field on the next window.`,
      })
      .show();
    credential.authorize();
    app.setClipboard("");

    this.accessToken = credential.getValue("access-token");
  }

  #openURL(callbackAction, params = {}) {
    const queryString = Object.keys(params)
      .map(
        (key) => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`
      )
      .join("&");
    const url = `${this.callbackURL}${callbackAction}?${queryString}`;

    const success = app.openURL(url);
    if (this.#debug) this.#logResponse(callbackAction, params, success);
    return success;
  }

  #openCallback(callbackAction, params = {}, waitForResponse = true) {
    this.#errorCode = undefined;
    this.#errorMessage = undefined;

    let cb = CallbackURL.create();
    cb.waitForResponse = waitForResponse;
    cb.baseURL = `${this.callbackURL}${callbackAction}`;
    Object.entries(params).forEach(([key, value]) =>
      cb.addParameter(key, value)
    );

    const success = cb.open();
    const response = cb.callbackResponse;

    if (this.#debug)
      this.#logResponse(callbackAction, params, success, response);
    if (response?.errorCode != undefined) return this.#processError(response);

    return response;
  }

  #processError(response) {
    const { errorCode, errorMessage } = response;

    this.#errorCode = errorCode;
    this.#errorMessage = errorMessage;
    this.#displayErrorMessage(`Ulysses Error ${errorCode} - ${errorMessage}`);

    return undefined;
  }

  #logResponse(callbackAction, params, success, response = {}) {
    let message = "\n-------\nAction ";
    const successMessage = `${callbackAction}, ran successfully.`;
    const errorMessage = `${callbackAction}, failed.\nError ${response["errorCode"]}: ${response["errorMessage"]}`;
    message = success ? message + successMessage : message + errorMessage;

    const shownParams = { ...params };
    if (shownParams["access-token"] != undefined) shownParams["access-token"] = "(hidden)";

    console.log(message);
    console.log(`Params: ${JSON.stringify(shownParams)}\n`);
    if (response) console.log(`Repsonse: ${JSON.stringify(response)}`);
  }

  #typeCheckString(variable, location) {
    const varType = Object.prototype.toString
      .call(variable)
      .slice(8, -1)
      .toLowerCase();
    if (varType == "string") return true;
    this.#continueWithWarning(
      `Ulysses-v2.js, ${location}: Incorret or missing value!`,
      `Type mismatch: Ulysses-v2.js, ${location}\nExpected type 'string', got '${varType}' instead.`
    );
    return false;
  }

  #displayErrorMessage(message) {
    DraftsUI.displayError(message);
    DraftsRuntime.cancel();
    return false;
  }

  #displayInfoMessage(message) {
    app.displayInfoMessage(message);
    DraftsRuntime.cancel();
    return false;
  }

  #continueWithWarning(message, details) {
    app.displayWarningMessage(message);
    if (this.#debug) console.log(`******* Warning *******\n${details}`);
  }
}

class UlyssesSheet {
  #data;

  constructor(data) {
    this.#data = JSON.parse(data);
  }

  static create(data) {
    return new UlyssesSheet(data);
  }

  get notes() {
    return this.#data?.notes;
  }

  get title() {
    return this.#data?.title;
  }

  get isMaterial() {
    return this.#data?.isMaterial;
  }

  get keywords() {
    return this.#data?.keywords;
  }

  get identifier() {
    return this.#data?.identifier;
  }

  get groupName() {
    return this.#data?.groupName;
  }

  get groupID() {
    return this.#data?.groupID;
  }

  get changeToken() {
    return this.#data?.changeToken;
  }

  hasKeyword(dest) {
    const index = this.keywords.findIndex((keyword) => {
      return keyword.toLowerCase() === dest.toLowerCase();
    });

    return index != -1;
  }
}
