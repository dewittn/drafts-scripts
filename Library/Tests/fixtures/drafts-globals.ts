/** @param {Record<string, unknown>} globals */
function setDraftsGlobals(globals) {
  Object.assign(globalThis, globals);
}

/** @typedef {"getText" | "setText" | "load" | "activate" | "getSelectedText" | "setSelectedText" | "getSelectedRange" | "setSelectedRange" | "getSelectedLineRange" | "getTextInRange" | "setTextInRange"} FakedEditorMember */

/** @implements {Pick<Editor, FakedEditorMember>} */
class RecordingEditor {
  /**
   * @param {string} text
   * @param {textRange} range
   */
  constructor(text, range) {
    this.text = text;
    this.range = range;
    /** @type {Draft[]} */
    this.loaded = [];
    this.activations = 0;
  }

  getText() {
    return this.text;
  }

  /** @param {string} text */
  setText(text) {
    this.text = text;
  }

  /** @param {Draft} target */
  load(target) {
    this.loaded.push(target);
  }

  activate() {
    this.activations++;
  }

  getSelectedRange() {
    return this.range;
  }

  /**
   * @param {number} location
   * @param {number} length
   */
  setSelectedRange(location, length) {
    this.range = [location, length];
  }

  getSelectedText() {
    const [location, length] = this.range;
    return this.getTextInRange(location, length);
  }

  /** @param {string} text */
  setSelectedText(text) {
    const [location, length] = this.range;
    this.setTextInRange(location, length, text);
  }

  getSelectedLineRange() {
    const [location, length] = this.range;
    const lineStart = this.text.lastIndexOf("\n", location - 1) + 1;
    const lineBreak = this.text.indexOf("\n", length > 0 ? location + length - 1 : location);
    const lineEnd = lineBreak == -1 ? this.text.length : lineBreak + 1;
    return [lineStart, lineEnd - lineStart];
  }

  /**
   * @param {number} location
   * @param {number} length
   */
  getTextInRange(location, length) {
    return this.text.slice(location, location + length);
  }

  /**
   * @param {number} location
   * @param {number} length
   * @param {string} text
   */
  setTextInRange(location, length, text) {
    this.text = this.text.slice(0, location) + text + this.text.slice(location + length);
  }
}

/** @typedef {RecordingEditor & Editor} EditorFake */

/**
 * @param {string} [text]
 * @param {textRange} [range]
 * @returns {EditorFake}
 */
function editorWith(text = "", range = [0, 0]) {
  return /** @type {EditorFake} */ (/** @type {unknown} */ (new RecordingEditor(text, range)));
}

/**
 * @param {string} [text]
 * @param {textRange} [range]
 */
function useEditor(text, range) {
  const fake = editorWith(text, range);
  setDraftsGlobals({ editor: fake });
  return fake;
}

/** @implements {Pick<Window, "applyWorkspace">} */
class RecordingWindow {
  /** @param {string | undefined} showing */
  constructor(showing) {
    this.currentWorkspace = { name: showing };
    /** @type {(string | undefined)[]} */
    this.applied = [];
  }

  /** @param {Workspace} [workspace] */
  applyWorkspace(workspace) {
    this.applied.push(workspace?.name);
    return true;
  }
}

/**
 * @param {string[]} saved
 * @param {string | undefined} showing
 */
function useWorkspaces(saved, showing) {
  const shown = new RecordingWindow(showing);
  const app = new RecordingApp();
  app.currentWindow = shown;
  const find = (name) => (saved.includes(name) ? { name } : undefined);
  setDraftsGlobals({ app, Workspace: { find } });
  return shown;
}

/** @typedef {"openURL" | "queueAction" | "getClipboard" | "setClipboard" | "displayErrorMessage" | "displayWarningMessage" | "displayInfoMessage" | "displaySuccessMessage"} FakedAppMember */

/** @implements {Pick<App, FakedAppMember>} */
class RecordingApp {
  /** @param {string} [clipboard] */
  constructor(clipboard = "") {
    /** @type {RecordingWindow | undefined} */
    this.currentWindow = undefined;
    this.clipboard = clipboard;
    /** @type {string[]} */
    this.copied = [];
    /** @type {string[]} */
    this.opened = [];
    /** @type {{ action: Action, draft: Draft }[]} */
    this.queued = [];
    /** @type {[AppMessageType, string][]} */
    this.allMessages = [];
  }

  /** @param {AppMessageType} type */
  messages(type) {
    return this.allMessages.filter(([shownType]) => shownType == type).map(([, message]) => message);
  }

  /** @param {string} url */
  openURL(url) {
    this.opened.push(url);
    return true;
  }

  /**
   * @param {Action} action
   * @param {Draft} target
   */
  queueAction(action, target) {
    this.queued.push({ action, draft: target });
    return true;
  }

  getClipboard() {
    return this.clipboard;
  }

  /** @param {string} contents */
  setClipboard(contents) {
    this.clipboard = contents;
    this.copied.push(contents);
  }

  /** @param {string} message */
  displayErrorMessage(message) {
    this.allMessages.push(["error", message]);
  }

  /** @param {string} message */
  displayWarningMessage(message) {
    this.allMessages.push(["warning", message]);
  }

  /** @param {string} message */
  displayInfoMessage(message) {
    this.allMessages.push(["info", message]);
  }

  /** @param {string} message */
  displaySuccessMessage(message) {
    this.allMessages.push(["success", message]);
  }
}

/** @implements {Pick<Context, "cancel" | "fail">} */
class RecordingContext {
  constructor() {
    /** @type {["cancel" | "fail", string | undefined][]} */
    this.stops = [];
  }

  get cancels() {
    return this.#messagesOf("cancel");
  }

  get fails() {
    return this.#messagesOf("fail");
  }

  /** @param {string} [message] */
  cancel(message) {
    this.stops.push(["cancel", message]);
  }

  /** @param {string} [message] */
  fail(message) {
    this.stops.push(["fail", message]);
  }

  /** @param {"cancel" | "fail"} kind */
  #messagesOf(kind) {
    return this.stops.filter(([stop]) => stop == kind).map(([, message]) => message);
  }
}

/** @implements {Credential} */
class FakeCredentials {
  /** @param {Record<string, string>} [values] */
  constructor(values = {}) {
    this.values = values;
    /** @type {string[]} */
    this.created = [];
  }

  /** @param {string} identifier */
  create(identifier) {
    this.created.push(identifier);
    return this;
  }

  authorize() {
    return true;
  }

  /** @param {string} key */
  getValue(key) {
    return this.values[key];
  }

  addTextField() {}

  addPasswordField() {}

  addURLField() {}

  forget() {}
}

/**
 * @typedef {object} FakeHTTPReply
 * @property {number} [status]
 * @property {unknown} [body]
 * @property {string} [error]
 */

/**
 * @typedef {object} FakeHTTPRequest
 * @property {string} url
 * @property {string} method
 * @property {Record<string, string>} [headers]
 * @property {Record<string, string>} [parameters]
 * @property {any} [data]
 * @property {string} [encoding]
 */

/** @implements {HTTP} */
class FakeHTTP {
  /** @param {FakeHTTPReply[]} [replies] */
  constructor(replies = []) {
    this.replies = [...replies];
    /** @type {FakeHTTPRequest[]} */
    this.requests = [];
    this.followRedirects = true;
    this.timeout = 60;
  }

  create() {
    return this;
  }

  /**
   * @param {FakeHTTPRequest} settings
   * @returns {HTTPResponse}
   */
  request(settings) {
    this.requests.push(settings);
    const { status = 200, body = {}, error } = this.replies.shift() ?? {};
    const responseText = typeof body == "string" ? body : JSON.stringify(body);
    return {
      success: status >= 200 && status < 300,
      statusCode: status,
      responseText,
      responseData: FakeHTTP.#parsed(responseText),
      headers: {},
      otherData: undefined,
      error,
    };
  }

  /** @param {string} text */
  static #parsed(text) {
    try {
      return JSON.parse(text);
    } catch {
      return undefined;
    }
  }
}

/** @implements {CallbackURL} */
class FakeCallback {
  /** @param {FakeCallbacks} callbacks */
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.baseURL = "";
    this.waitForResponse = true;
    /** @type {Record<string, any>} */
    this.parameters = {};
    /** @type {CallbackURL["status"]} */
    this.status = "created";
    /** @type {Record<string, any>} */
    this.callbackResponse = {};
  }

  get url() {
    const query = Object.entries(this.parameters).map(([key, value]) => `${key}=${value}`);
    return query.length == 0 ? this.baseURL : `${this.baseURL}?${query.join("&")}`;
  }

  /**
   * @param {string} key
   * @param {any} value
   */
  addParameter(key, value) {
    this.parameters[key] = value;
  }

  open() {
    return this.callbacks.answer(this);
  }
}

/**
 * @typedef {object} FakeCallbacksOptions
 * @property {(Record<string, any> | undefined)[]} [responses]
 * @property {Record<string, any>} [fallback]
 * @property {boolean} [succeeds]
 * @property {CallbackURL["status"]} [failsWith]
 */

class FakeCallbacks {
  /** @param {FakeCallbacksOptions} [options] */
  constructor({ responses = [], fallback = undefined, succeeds = true, failsWith = "error" } = {}) {
    this.responses = [...responses];
    this.fallback = fallback;
    this.succeeds = succeeds;
    this.failsWith = failsWith;
    /** @type {FakeCallback[]} */
    this.opened = [];
  }

  create() {
    return new FakeCallback(this);
  }

  /** @param {FakeCallback} callback */
  answer(callback) {
    this.opened.push(callback);
    callback.callbackResponse = this.responses.length > 0 ? this.responses.shift() : this.fallback;
    callback.status = this.succeeds ? "success" : this.failsWith;
    return this.succeeds;
  }
}
