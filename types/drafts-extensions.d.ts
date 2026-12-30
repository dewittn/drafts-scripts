/// <reference path="drafts.d.ts" />
// The reference above makes drafts.d.ts load first. Merged interface overloads
// declared later take priority, so the overrides below win over upstream.
//
// Globals Drafts provides at runtime that types/drafts.d.ts does not declare.
// Project classes are NOT declared here: the checker reads them from source.

/**
 * Drafts' JavaScriptCore context exposes a console that writes to the action
 * log. tsconfig.json leaves out the DOM lib (Drafts has no DOM), which is where
 * TypeScript normally gets `console`.
 */
interface Console {
  log(...data: any[]): void;
  info(...data: any[]): void;
  warn(...data: any[]): void;
  error(...data: any[]): void;
  debug(...data: any[]): void;
}
declare var console: Console;

/**
 * Upstream declares the message as required, but its own doc comment says
 * "If a message is included", and the scripts call both with no argument.
 */
interface Context {
  cancel(message?: string): void;
  fail(message?: string): void;
}

/**
 * Upstream returns `object | undefined`, which forbids reading any property of
 * the parsed JSON. The shape depends on the file, so return `any`.
 */
interface FileManager {
  readJSON(path: string): any;
}

/**
 * Upstream types a button's value as `object`, but its own doc comment calls
 * `prompt.addButton("First Button", 1)` and says `buttonPressed` then holds the
 * number 1. The scripts pass text and numbers.
 */
interface Prompt {
  addButton(name: string, value?: string | number | object, isDefault?: boolean, isDestructive?: boolean, tintColor?: tintColor): void;
}

/**
 * Upstream types the body `data` as a map of strings, while its doc comment
 * calls it "an object containing data to be encoded into the HTTP body". With
 * JSON encoding the values can be any JSON, such as the nested `fields` of a
 * NocoDB record.
 */
interface HTTP {
  request(settings: {
    url: string;
    method: string;
    headers?: { [x: string]: string };
    parameters?: { [x: string]: string };
    data?: { [x: string]: unknown };
    encoding?: "json" | "form";
    username?: string;
    password?: string;
  }): HTTPResponse;
}

/**
 * Upstream types the body `data` as a map of strings, as it does for HTTP, but
 * the Messages API takes nested JSON (`messages`, `thinking`), and the doc
 * comment says the data is encoded as JSON.
 */
interface AnthropicAI {
  request(settings: {
    path: string;
    method: string;
    headers?: { [x: string]: string };
    parameters?: { [x: string]: string };
    data?: { [x: string]: unknown };
  }): HTTPResponse;
}

/**
 * Methods src/Scripts/vendor/nr.js adds to Draft.prototype. TypeScript does
 * not pick up prototype assignments on an ambient class, so they are declared
 * here. They exist at runtime only after `require("vendor/nr.js")`.
 */
interface Draft {
  insertTemplate(templateName?: string): void;
  activate(actionGroup?: string, workspaceName?: string): void;
  archive(): void;
  trash(): void;
}

/**
 * Upstream declares createWithTemplate and createWithPath as instance methods,
 * but its own example calls `MustacheTemplate.createWithTemplate(t)`. They are
 * factories, so declare them as statics by merging a namespace into the class.
 */
declare namespace MustacheTemplate {
  function createWithTemplate(template: string): MustacheTemplate;
  function createWithPath(path: string): MustacheTemplate;
}

/**
 * The global src/Scripts/vendor/birchoutline.js defines. It is a webpack
 * bundle whose `exports.x = ...` lines make TypeScript read the file as a
 * CommonJS module, so its top-level `var birchoutline` is not seen as global.
 * Only the part ThingsParser uses is typed.
 */
interface BirchItem {
  bodyString: string;
  bodyContentString: string;
  children: BirchItem[];
  descendants: BirchItem[];
  hasAttribute(name: string): boolean;
  getAttribute(name: string): string | undefined;
}

declare var birchoutline: {
  Outline: { createTaskPaperOutline(text: string): { root: BirchItem } };
};

/**
 * The global src/Scripts/vendor/crypto-js.js defines. Its wrapper assigns
 * `exports` when there is one, so TypeScript reads the file as a CommonJS module
 * and does not see the global. Only the part MorningPagesWebhook uses is typed.
 */
declare var CryptoJS: {
  HmacSHA256(message: string, key: string): { toString(): string };
};

/**
 * Set in a Drafts action's Script step before it requires a menu action such
 * as src/Actions/nr/insert-md-characters.js: the names of the actions the
 * menu offers, in order. Kept in Drafts so the menu can change without a sync.
 */
declare var actionList: string[];
