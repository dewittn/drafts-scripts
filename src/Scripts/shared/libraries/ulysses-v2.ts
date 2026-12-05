if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class Ulysses implements UlyssesService {
  static callbackURL = "ulysses://x-callback-url/";
  declare ["constructor"]: typeof Ulysses;
  declare accessToken: string;
  #debug = false;
  #authorizationFailed = false;
  #errorCode: string | undefined;
  #errorMessage: string | undefined;

  constructor() {}

  static create(): Ulysses {
    return new Ulysses();
  }

  // ***********
  // * Class Properties
  // ***********
  get debug(): boolean {
    return this.#debug;
  }

  set debug(state: boolean) {
    if (state == false) return;

    this.#debug = true;
  }

  get callbackURL(): string {
    return this.constructor.callbackURL;
  }

  get error(): boolean {
    return this.#errorCode != undefined || this.#errorMessage != undefined;
  }

  get errorCode(): string | undefined {
    return this.#errorCode;
  }

  get errorMessage(): string | undefined {
    return this.#errorMessage;
  }

  // ***********
  // * Ulysses API Functions
  // ***********

  newSheet(text: string, group: string, textFormat: string = "markdown", index?: number): UlyssesSheet | UlyssesReply | undefined {
    let params: CallbackParams = {
      text: text,
      group: group,
    };
    if (this.#textFormatCheck(textFormat)) params["format"] = textFormat;
    if (this.#indexCheck(index)) params["index"] = index;

    const response = this.#openCallback("new-sheet", params);

    return response?.sheet ? new UlyssesSheet(response.sheet) : response;
  }

  newGroup(name: string, parent?: string, index?: number): UlyssesReply | undefined {
    let params: CallbackParams = { name: name };
    if (parent) params["parent"] = parent;
    if (this.#indexCheck(index)) params["index"] = index;

    return this.#openCallback("new-group", params);
  }

  insert(id: string, text: string, textFormat?: string, position?: string, newline?: string): UlyssesReply | false | undefined {
    if (!id) return this.#displayErrorMessage("TargetID missing!");

    let params: CallbackParams = {
      id: id,
      text: text,
    };
    if (this.#textFormatCheck(textFormat)) params["format"] = textFormat;
    if (this.#potisionCheck(position)) params["position"] = position;
    if (this.#newlineCheck(newline)) params["newline"] = newline;

    return this.#openCallback("insert", params);
  }

  attachNote(id: string, text: string, textFormat: string = "markdown"): UlyssesReply | undefined {
    if (!this.#typeCheckString(id, "attachNote")) return;

    let params: CallbackParams = {
      id: id,
      text: text,
    };
    if (this.#textFormatCheck(textFormat)) params["format"] = textFormat;

    return this.#openCallback("attach-note", params, false);
  }

  updateNote(id: string, text: string, index?: number, textFormat?: string): UlyssesReply | undefined {
    if (!this.#typeCheckString(id, "updateNote")) return;

    if (!this.#authorize()) return;
    let params: CallbackParams = {
      id: id,
      text: text,
      "access-token": this.accessToken,
    };
    if (this.#textFormatCheck(textFormat)) params["format"] = textFormat;
    if (this.#indexCheck(index)) params["index"] = index;

    return this.#openCallback("update-note", params, false);
  }

  removeNote(id: string, index?: number): UlyssesReply | undefined {
    if (!this.#typeCheckString(id, "removeNote")) return;

    if (!this.#authorize()) return;
    let params: CallbackParams = {
      id: id,
      "access-token": this.accessToken,
    };
    if (this.#indexCheck(index)) params["index"] = index;

    return this.#openCallback("remove-note", params, false);
  }

  attachImage(id: string, image: string, imageFormat?: string, filename?: string): UlyssesReply | undefined {
    if (!this.#typeCheckString(id, "attachImage")) return;

    let params: CallbackParams = {
      id: id,
      image: HTML.escape(image),
      filename: filename,
    };
    if (this.#imageFormatCheck(imageFormat)) params["format"] = imageFormat;

    return this.#openCallback("attach-image", params, false);
  }

  attachKeywords(id: string, keywords: string): UlyssesReply | undefined {
    if (!this.#typeCheckString(id, "attachKeywords")) return;

    const params = {
      id: id,
      keywords: keywords,
    };

    return this.#openCallback("attach-keywords", params);
  }

  removeKeywords(id: string, keywords: string): UlyssesReply | undefined {
    if (!this.#typeCheckString(id, "removeKeywords")) return;

    if (!this.#authorize()) return;
    const params = {
      id: id,
      keywords: keywords,
      "access-token": this.accessToken,
    };

    return this.#openCallback("remove-keywords", params);
  }

  setGroupTitle(group: string, title: string): UlyssesReply | undefined {
    if (!this.#typeCheckString(group, "setGroupTitle")) return;

    if (!this.#authorize()) return;
    const params = {
      group: group,
      title: title,
      "access-token": this.accessToken,
    };

    return this.#openCallback("set-group-title", params);
  }

  setSheetTitle(id: string, title: string, type?: string): UlyssesReply | undefined {
    if (!this.#typeCheckString(id, "setSheetTitle")) return;

    if (!this.#authorize()) return;
    let params: CallbackParams = {
      id: id,
      title: title,
      "access-token": this.accessToken,
    };
    if (this.#typeCheck(type)) params["type"] = type;

    return this.#openCallback("set-sheet-title", params);
  }

  move(id: string, targetGroup: string, index?: number): UlyssesReply | undefined {
    if (!this.#typeCheckString(id, "move")) return;

    if (!this.#authorize()) return;
    let params: CallbackParams = {
      id: id,
      targetGroup: targetGroup,
      "access-token": this.accessToken,
    };
    if (this.#indexCheck(index)) params["index"] = index;

    return this.#openCallback("move", params);
  }

  copy(id: string, targetGroup: string, index?: number): UlyssesReply | undefined {
    if (!this.#typeCheckString(id, "copy")) return;

    let params: CallbackParams = {
      id: id,
      targetGroup: targetGroup,
    };
    if (this.#indexCheck(index)) params["index"] = index;

    return this.#openCallback("copy", params);
  }

  trash(id: string): UlyssesReply | undefined {
    if (!this.#typeCheckString(id, "trash")) return;

    if (!this.#authorize()) return;
    const params = {
      id: id,
      "access-token": this.accessToken,
    };

    return this.#openCallback("trash", params, false);
  }

  getItem(id: string, recursive: string = "Yes"): unknown {
    if (!this.#typeCheckString(id, "getItem")) return;

    if (!this.#authorize()) return;
    const params = {
      id: id,
      recursive: recursive,
      "access-token": this.accessToken,
    };

    const response = this.#openCallback("get-item", params);
    return response?.item ? JSON.parse(response.item) : response;
  }

  getRootItems(recursive: string = "No"): unknown {
    if (!this.#authorize()) return;
    const params = {
      recursive: recursive,
      "access-token": this.accessToken,
    };

    const response = this.#openCallback("get-root-items", params);
    return response?.items ? JSON.parse(response.items) : response;
  }

  readSheet(id: string, text: string = "No"): UlyssesSheet | UlyssesReply | undefined {
    if (!this.#typeCheckString(id, "readSheet")) return;

    if (!this.#authorize()) return;
    const params = {
      id: id,
      text: text,
      "access-token": this.accessToken,
    };

    const response = this.#openCallback("read-sheet", params);

    return response?.sheet ? new UlyssesSheet(response.sheet) : response;
  }

  getQuickLookUrl(id: string): unknown {
    if (!id) return this.#displayErrorMessage("TargetID missing!");

    const model = device.model;
    if (model != "Mac") return;

    const params = {
      id: id,
    };

    const response = this.#openCallback("get-quick-look-url", params);
    return response?.url ? JSON.parse(response.url) : response;
  }

  open(id: string): boolean {
    if (!id) return this.#displayErrorMessage("TargetID missing!");
    return this.#openURL("open", { id: id });
  }

  openAll(): void {
    this.#openCallback("open-all", {}, false);
  }

  openRecent(): void {
    this.#openCallback("open-recent", {}, false);
  }

  openFavorites(): void {
    this.#openCallback("open-favorites", {}, false);
  }

  getVersion(): UlyssesReply | undefined {
    return this.#openCallback("get-version");
  }

  // ***********
  // Private Functions
  // ***********

  #textFormatCheck(textFormat: string | undefined): RegExpMatchArray | null | false {
    if (!this.#typeCheckString(textFormat, "#textFormatCheck")) return false;
    return textFormat.match(/^(markdown|text|html)$/);
  }

  #indexCheck(index: number | undefined): boolean {
    return Number.isInteger(index);
  }

  #potisionCheck(potision: string | undefined): RegExpMatchArray | null | false | undefined {
    if (!this.#typeCheckString(potision, "#potisionCheck")) return false;
    if (potision) return potision.match(/^(begin|end)$/);
  }

  #newlineCheck(newLine: string | undefined): RegExpMatchArray | null | false | undefined {
    if (!this.#typeCheckString(newLine, "#newlineCheck")) return false;
    if (newLine) return newLine.match(/^(prepend|append|enclose)$/);
  }

  #typeCheck(type: string | undefined): RegExpMatchArray | null | false | undefined {
    if (!this.#typeCheckString(type, "#typeCheck")) return false;
    if (type) return type.match(/^(heading[1-6]|comment|filename)$/);
  }

  #imageFormatCheck(imageFormat: string | undefined): RegExpMatchArray | null | false | undefined {
    if (!this.#typeCheckString(imageFormat, "#imageFormatCheck")) return false;
    if (imageFormat) return imageFormat.match(/^(png|pdf|jpg|raw|gif)$/);
  }

  #authorize(): boolean {
    if (this.#authorizationFailed) return false;

    const model = device.model;
    const credential = Credential.create(`Ulysses (${model})`, "Ulysses API");
    credential.addPasswordField("access-token", "Access Token");
    this.accessToken = credential.getValue("access-token");
    if (this.accessToken) return true;

    const response = this.#openCallback("authorize", {
      appname: `Drafts App (${model})`,
    });
    if (this.error) return this.#stopAuthorizing();

    const token = response?.["access-token"];
    if (token == undefined) return this.#reportNoAccessToken(model);

    app.setClipboard(token);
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
    return true;
  }

  #reportNoAccessToken(model: string): false {
    this.#errorMessage = `Ulysses sent no access token for this device (${model}).`;
    this.#displayErrorMessage(this.#errorMessage);
    return this.#stopAuthorizing();
  }

  #stopAuthorizing(): false {
    this.#authorizationFailed = true;
    return false;
  }

  #openURL(callbackAction: string, params: Record<string, string> = {}): boolean {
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

  #openCallback(callbackAction: string, params: CallbackParams = {}, waitForResponse: boolean = true): UlyssesReply | undefined {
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

  #processError(response: UlyssesReply): undefined {
    const { errorCode, errorMessage } = response;

    this.#errorCode = errorCode;
    this.#errorMessage = errorMessage;
    this.#displayErrorMessage(`Ulysses Error ${errorCode} - ${errorMessage}`);

    return undefined;
  }

  #logResponse(callbackAction: string, params: CallbackParams, success: boolean, response: UlyssesReply = {}): void {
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

  #typeCheckString(variable: unknown, location: string): variable is string {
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

  #displayErrorMessage(message: string): false {
    DraftsUI.displayError(message);
    DraftsRuntime.cancel();
    return false;
  }

  #displayInfoMessage(message: string): false {
    app.displayInfoMessage(message);
    DraftsRuntime.cancel();
    return false;
  }

  #continueWithWarning(message: string, details: string): void {
    app.displayWarningMessage(message);
    if (this.#debug) console.log(`******* Warning *******\n${details}`);
  }
}

class UlyssesSheet {
  #data: UlyssesSheetData;

  constructor(data: string) {
    this.#data = JSON.parse(data);
  }

  static create(data: string): UlyssesSheet {
    return new UlyssesSheet(data);
  }

  get notes(): string[] {
    return this.#data?.notes;
  }

  get title(): string {
    return this.#data?.title;
  }

  get isMaterial(): boolean {
    return this.#data?.isMaterial;
  }

  get keywords(): string[] {
    return this.#data?.keywords;
  }

  get identifier(): string {
    return this.#data?.identifier;
  }

  get groupName(): string | undefined {
    return this.#data?.groupName;
  }

  get groupID(): string | undefined {
    return this.#data?.groupID;
  }

  get changeToken(): string | undefined {
    return this.#data?.changeToken;
  }

  hasKeyword(dest: string): boolean {
    const index = this.keywords.findIndex((keyword) => {
      return keyword.toLowerCase() === dest.toLowerCase();
    });

    return index != -1;
  }
}
