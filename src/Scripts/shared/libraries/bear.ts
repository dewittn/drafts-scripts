if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class Bear {
  static callbackURL = "bear://x-callback-url/";
  declare ["constructor"]: typeof Bear;
  #debug = false;
  #errorCode: number | undefined;
  #errorMessage: string | undefined;

  constructor() {}

  static create(): Bear {
    return new Bear();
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
    return this.#errorCode != undefined;
  }

  get errorCode(): number | undefined {
    return this.#errorCode;
  }

  get errorMessage(): string | undefined {
    return this.#errorMessage;
  }

  // ***********
  // * Bear API Functions
  // ***********

  create(title: string | null | undefined, text: string = "", tags: string = "", options: BearCreateOptions = {}): BearNote | BearReply | boolean | undefined {
    const { openNote, showWindow, returnToDrafts = true } = options;
    let params: Record<string, string> = {};
    if (title) params["title"] = title;
    if (text) params["text"] = text;
    if (tags) params["tags"] = tags;
    if (openNote) params["open_note"] = openNote;
    if (showWindow) params["show_window"] = showWindow;

    if (!returnToDrafts) return this.#openURL("create", params);

    const response = this.#openCallback("create", params);
    return response?.identifier ? new BearNote(response) : response;
  }

  addText(id: string | null | undefined, title: string | null | undefined, text: string, mode: string = "append", openNote: string = "no"): BearNote | BearReply | false | undefined {
    let params: Record<string, string> = { text: text, mode: mode, open_note: openNote };

    if (id) {
      params["id"] = id;
    } else if (title) {
      params["title"] = title;
    } else {
      return this.#displayErrorMessage("Either id or title is required!");
    }

    const response = this.#openCallback("add-text", params);
    return response?.identifier ? new BearNote(response) : response;
  }

  open(id: string | null | undefined, title?: string | null, header?: string, excludeTrashed: string = "yes", newWindow: string = "no", float: string = "no", showWindow: string = "yes", openNote: string = "yes"): BearReply | false | undefined {
    let params: Record<string, string> = {
      exclude_trashed: excludeTrashed,
      new_window: newWindow,
      float: float,
      show_window: showWindow,
      open_note: openNote
    };

    if (id) {
      params["id"] = id;
    } else if (title) {
      params["title"] = title;
    } else {
      return this.#displayErrorMessage("Either id or title is required!");
    }

    if (header) params["header"] = header;

    return this.#openCallback("open-note", params, false);
  }

  readNote(id: string | undefined): BearNote | BearReply | false | undefined {
    if (!id) return this.#displayErrorMessage("A note id is required!");

    const params = { id: id, show_window: "no", open_note: "no", exclude_trashed: "yes" };
    const response = this.#openCallback("open-note", params);
    return response?.identifier ? new BearNote(response) : response;
  }

  get token(): string {
    const model = device.model;
    const credential = Credential.create(`Bear (${model})`, `Bear API token for this ${model}`);
    credential.addPasswordField("token", "API Token");
    credential.authorize();
    return credential.getValue("token");
  }

  openTag(name: string): boolean {
    if (!name) return this.#displayErrorMessage("Tag name is required!");

    const token = this.token;
    if (!token) return this.#displayErrorMessage("Bear API token is required!");

    return this.#openURL("open-tag", { name: name, token: token });
  }

  search(term?: string, tag?: string): BearNote[] | BearReply | undefined {
    let params: Record<string, string> = { token: this.token };
    if (term) params["term"] = term;
    if (tag) params["tag"] = tag;

    const response = this.#openCallback("search", params);

    if (response?.notes) {
      try {
        const notesData = JSON.parse(response.notes);
        return notesData.map((noteData: unknown) => new BearNote({ note: JSON.stringify(noteData) }));
      } catch (e) {
        return response;
      }
    }

    return response;
  }

  grabUrl(id: string | null | undefined, title: string | null | undefined, images: string = "no"): BearNote | BearReply | false | undefined {
    let params: Record<string, string> = { images: images };

    if (id) {
      params["id"] = id;
    } else if (title) {
      params["title"] = title;
    } else {
      return this.#displayErrorMessage("Either id or title is required!");
    }

    const response = this.#openCallback("grab-url", params);
    return response?.note ? new BearNote(response) : response;
  }

  trash(id: string | undefined): BearReply | false | undefined {
    if (!id) return this.#displayErrorMessage("Note id is required!");

    const params = { id: id };
    return this.#openCallback("trash", params);
  }

  archive(id: string | undefined): BearReply | false | undefined {
    if (!id) return this.#displayErrorMessage("Note id is required!");

    const params = { id: id };
    return this.#openCallback("archive", params);
  }

  unarchive(id: string | undefined): BearReply | false | undefined {
    if (!id) return this.#displayErrorMessage("Note id is required!");

    const params = { id: id };
    return this.#openCallback("unarchive", params);
  }

  tags(): unknown {
    const params = { token: this.token };
    const response = this.#openCallback("tags", params);

    if (response?.tags) {
      try {
        return JSON.parse(response.tags);
      } catch (e) {
        return response.tags;
      }
    }

    return response;
  }

  changeTheme(theme: string): BearReply | false | undefined {
    if (!theme) return this.#displayErrorMessage("Theme name is required!");

    const params = { theme: theme };
    return this.#openCallback("change-theme", params, false);
  }

  changeFont(font: string): BearReply | false | undefined {
    if (!font) return this.#displayErrorMessage("Font name is required!");

    const params = { font: font };
    return this.#openCallback("change-font", params, false);
  }

  addFile(id: string | null | undefined, title: string | null | undefined, file: string, filename?: string, mode: string = "append", openNote: string = "no"): BearNote | BearReply | false | undefined {
    if (!file) return this.#displayErrorMessage("File path is required!");

    let params: Record<string, string> = {
      file: file,
      mode: mode,
      open_note: openNote
    };

    if (filename) params["filename"] = filename;

    if (id) {
      params["id"] = id;
    } else if (title) {
      params["title"] = title;
    } else {
      return this.#displayErrorMessage("Either id or title is required!");
    }

    const response = this.#openCallback("add-file", params);
    return response?.identifier ? new BearNote(response) : response;
  }

  // ***********
  // Private Functions
  // ***********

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

  #openCallback(callbackAction: string, params: Record<string, string> = {}, waitForResponse: boolean = true): BearReply | undefined {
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
    if (response?.error != undefined) return this.#processError(response);
    if (waitForResponse && !success) return this.#processError({ error: `${callbackAction} was not confirmed (${cb.status})` });

    return response;
  }

  #processError(response: BearReply): undefined {
    const errorMessage = response.error || "Unknown error occurred";

    this.#errorCode = 1;
    this.#errorMessage = errorMessage;
    this.#displayErrorMessage(`Bear Error - ${errorMessage}`);

    return undefined;
  }

  #logResponse(callbackAction: string, params: Record<string, string>, success: boolean, response: BearReply = {}): void {
    let message = "\n-------\nAction ";
    const successMessage = `${callbackAction}, ran successfully.`;
    const errorMessage = `${callbackAction}, failed.\nError: ${response["error"]}`;
    message = success ? message + successMessage : message + errorMessage;

    console.log(message);
    console.log(`Params: ${JSON.stringify(params)}\n`);
    if (response) console.log(`Response: ${JSON.stringify(response)}`);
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

class BearNote {
  #data: BearNoteData;

  constructor(data: string | BearNoteData) {
    if (typeof data === 'string') {
      try {
        this.#data = JSON.parse(data);
      } catch (e) {
        this.#data = { raw: data };
      }
    } else if (data.note) {
      try {
        this.#data = JSON.parse(data.note);
      } catch (e) {
        this.#data = data;
      }
    } else {
      this.#data = data;
    }
  }

  static create(data: string | BearNoteData): BearNote {
    return new BearNote(data);
  }

  get identifier(): string | undefined {
    return this.#data?.identifier;
  }

  get title(): string | undefined {
    return this.#data?.title;
  }

  get tags(): string[] {
    const tags = this.#data?.tags;
    if (Array.isArray(tags)) return tags;
    if (typeof tags != "string" || tags == "") return [];

    try {
      const parsed = JSON.parse(tags);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return tags.split(",").map((tag) => tag.trim());
    }
  }

  get modificationDate(): string | undefined {
    return this.#data?.modificationDate;
  }

  get creationDate(): string | undefined {
    return this.#data?.creationDate;
  }

  get isPinned(): boolean {
    return this.#data?.pin === "yes";
  }

  get isArchived(): string | boolean | undefined {
    return this.#data?.isArchived;
  }

  get isTrashed(): string | boolean | undefined {
    if (this.#data?.is_trashed != undefined) return this.#data.is_trashed === "yes";
    return this.#data?.isTrashed;
  }

  get text(): string | undefined {
    return this.#data?.text ?? this.#data?.note;
  }

  hasTag(tag: string): boolean {
    if (!this.tags || this.tags.length === 0) return false;

    const normalizedTag = tag.toLowerCase().replace(/^#/, '');
    return this.tags.some(t =>
      t.toLowerCase().replace(/^#/, '') === normalizedTag
    );
  }
}

// ***********
// * Utility Functions (preserved from original bear.js)
// ***********

function bearTags(d: Draft = draft): void {
  let tags = d.tags;

  tags.forEach((tag, index) => {
    const endText = /\s/.test(tag) ? "#" : "";
    tags[index] = `#${capitalizeTag(tag)}${endText}`;
  });
  tags.push("#_inbox");

  d.setTemplateTag("bearTags", tags.join(" "));
}

function updateWikiLinks(d: Draft = draft): void {
  d.content = d.content.replace(/\[\[bear:/g, "[[");
  d.update();
}

function capitalizeTag(tag: string): string {
  return tag.replace(/(?:^|\s|["'([{])+\S/g, (match) => match.toUpperCase());
}