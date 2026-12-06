function setDraftsGlobals(globals: Record<string, unknown>): void {
  Object.assign(globalThis, globals);
}

type FakedEditorMember = "getText" | "setText" | "load" | "activate" | "getSelectedText" | "setSelectedText" | "getSelectedRange" | "setSelectedRange" | "getSelectedLineRange" | "getTextInRange" | "setTextInRange";

class RecordingEditor implements Pick<Editor, FakedEditorMember> {
  declare text: string;
  declare range: textRange;
  declare loaded: Draft[];
  declare activations: number;

  constructor(text: string, range: textRange) {
    this.text = text;
    this.range = range;
    this.loaded = [];
    this.activations = 0;
  }

  getText(): string {
    return this.text;
  }

  setText(text: string): void {
    this.text = text;
  }

  load(target: Draft): void {
    this.loaded.push(target);
  }

  activate(): void {
    this.activations++;
  }

  getSelectedRange(): textRange {
    return this.range;
  }

  setSelectedRange(location: number, length: number): void {
    this.range = [location, length];
  }

  getSelectedText(): string {
    const [location, length] = this.range;
    return this.getTextInRange(location, length);
  }

  setSelectedText(text: string): void {
    const [location, length] = this.range;
    this.setTextInRange(location, length, text);
  }

  getSelectedLineRange(): textRange {
    const [location, length] = this.range;
    const lineStart = this.text.lastIndexOf("\n", location - 1) + 1;
    const lineBreak = this.text.indexOf("\n", length > 0 ? location + length - 1 : location);
    const lineEnd = lineBreak == -1 ? this.text.length : lineBreak + 1;
    return [lineStart, lineEnd - lineStart];
  }

  getTextInRange(location: number, length: number): string {
    return this.text.slice(location, location + length);
  }

  setTextInRange(location: number, length: number, text: string): void {
    this.text = this.text.slice(0, location) + text + this.text.slice(location + length);
  }
}

type EditorFake = RecordingEditor & Editor;

function editorWith(text: string = "", range: textRange = [0, 0]): EditorFake {
  return new RecordingEditor(text, range) as unknown as EditorFake;
}

function useEditor(text?: string, range?: textRange): EditorFake {
  const fake = editorWith(text, range);
  setDraftsGlobals({ editor: fake });
  return fake;
}

class RecordingWindow implements Pick<Window, "applyWorkspace"> {
  declare currentWorkspace: { name: string | undefined };
  declare applied: (string | undefined)[];

  constructor(showing: string | undefined) {
    this.currentWorkspace = { name: showing };
    this.applied = [];
  }

  applyWorkspace(workspace?: Workspace): boolean {
    this.applied.push(workspace?.name);
    return true;
  }
}

function useWorkspaces(saved: string[], showing: string | undefined): RecordingWindow {
  const shown = new RecordingWindow(showing);
  const app = new RecordingApp();
  app.currentWindow = shown;
  const find = (name: string) => (saved.includes(name) ? { name } : undefined);
  setDraftsGlobals({ app, Workspace: { find } });
  return shown;
}

type FakedAppMember = "openURL" | "queueAction" | "getClipboard" | "setClipboard" | "displayErrorMessage" | "displayWarningMessage" | "displayInfoMessage" | "displaySuccessMessage";

class RecordingApp implements Pick<App, FakedAppMember> {
  declare currentWindow: RecordingWindow | undefined;
  declare clipboard: string;
  declare copied: string[];
  declare opened: string[];
  declare queued: { action: Action; draft: Draft }[];
  declare allMessages: [AppMessageType, string][];

  constructor(clipboard: string = "") {
    this.currentWindow = undefined;
    this.clipboard = clipboard;
    this.copied = [];
    this.opened = [];
    this.queued = [];
    this.allMessages = [];
  }

  messages(type: AppMessageType): string[] {
    return this.allMessages.filter(([shownType]) => shownType == type).map(([, message]) => message);
  }

  openURL(url: string): boolean {
    this.opened.push(url);
    return true;
  }

  queueAction(action: Action, target: Draft): boolean {
    this.queued.push({ action, draft: target });
    return true;
  }

  getClipboard(): string {
    return this.clipboard;
  }

  setClipboard(contents: string): void {
    this.clipboard = contents;
    this.copied.push(contents);
  }

  displayErrorMessage(message: string): void {
    this.allMessages.push(["error", message]);
  }

  displayWarningMessage(message: string): void {
    this.allMessages.push(["warning", message]);
  }

  displayInfoMessage(message: string): void {
    this.allMessages.push(["info", message]);
  }

  displaySuccessMessage(message: string): void {
    this.allMessages.push(["success", message]);
  }
}

type ContextStop = "cancel" | "fail";

class RecordingContext implements Pick<Context, ContextStop> {
  declare stops: [ContextStop, string | undefined][];

  constructor() {
    this.stops = [];
  }

  get cancels(): (string | undefined)[] {
    return this.#messagesOf("cancel");
  }

  get fails(): (string | undefined)[] {
    return this.#messagesOf("fail");
  }

  cancel(message?: string): void {
    this.stops.push(["cancel", message]);
  }

  fail(message?: string): void {
    this.stops.push(["fail", message]);
  }

  #messagesOf(kind: ContextStop): (string | undefined)[] {
    return this.stops.filter(([stop]) => stop == kind).map(([, message]) => message);
  }
}

class FakeCredentials implements Credential {
  declare values: Record<string, string>;
  declare created: string[];

  constructor(values: Record<string, string> = {}) {
    this.values = values;
    this.created = [];
  }

  create(identifier: string): this {
    this.created.push(identifier);
    return this;
  }

  authorize(): boolean {
    return true;
  }

  getValue(key: string): string {
    return this.values[key];
  }

  addTextField(): void {}

  addPasswordField(): void {}

  addURLField(): void {}

  forget(): void {}
}

type FakeHTTPReply = {
  status?: number;
  body?: unknown;
  error?: string;
};

type FakeHTTPRequest = {
  url: string;
  method: string;
  headers?: Record<string, string>;
  parameters?: Record<string, string>;
  data?: any;
  encoding?: string;
};

class FakeHTTP implements HTTP {
  declare replies: FakeHTTPReply[];
  declare requests: FakeHTTPRequest[];
  declare followRedirects: boolean;
  declare timeout: number;

  constructor(replies: FakeHTTPReply[] = []) {
    this.replies = [...replies];
    this.requests = [];
    this.followRedirects = true;
    this.timeout = 60;
  }

  create(): this {
    return this;
  }

  request(settings: FakeHTTPRequest): HTTPResponse {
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

  static #parsed(text: string): unknown {
    try {
      return JSON.parse(text);
    } catch {
      return undefined;
    }
  }
}

class FakeCallback implements Omit<CallbackURL, "callbackResponse"> {
  declare callbacks: FakeCallbacks;
  declare baseURL: string;
  declare waitForResponse: boolean;
  declare parameters: Record<string, any>;
  declare status: CallbackURL["status"];
  declare callbackResponse: Record<string, any> | undefined;

  constructor(callbacks: FakeCallbacks) {
    this.callbacks = callbacks;
    this.baseURL = "";
    this.waitForResponse = true;
    this.parameters = {};
    this.status = "created";
    this.callbackResponse = {};
  }

  get url(): string {
    const query = Object.entries(this.parameters).map(([key, value]) => `${key}=${value}`);
    return query.length == 0 ? this.baseURL : `${this.baseURL}?${query.join("&")}`;
  }

  addParameter(key: string, value: any): void {
    this.parameters[key] = value;
  }

  open(): boolean {
    return this.callbacks.answer(this);
  }
}

type FakeCallbacksOptions = {
  responses?: (Record<string, any> | undefined)[];
  fallback?: Record<string, any>;
  succeeds?: boolean;
  failsWith?: CallbackURL["status"];
};

class FakeCallbacks {
  declare responses: (Record<string, any> | undefined)[];
  declare fallback: Record<string, any> | undefined;
  declare succeeds: boolean;
  declare failsWith: CallbackURL["status"];
  declare opened: FakeCallback[];

  constructor({ responses = [], fallback = undefined, succeeds = true, failsWith = "error" }: FakeCallbacksOptions = {}) {
    this.responses = [...responses];
    this.fallback = fallback;
    this.succeeds = succeeds;
    this.failsWith = failsWith;
    this.opened = [];
  }

  create(): FakeCallback {
    return new FakeCallback(this);
  }

  answer(callback: FakeCallback): boolean {
    this.opened.push(callback);
    callback.callbackResponse = this.responses.length > 0 ? this.responses.shift() : this.fallback;
    callback.status = this.succeeds ? "success" : this.failsWith;
    return this.succeeds;
  }
}
