import typescriptParser from "@typescript-eslint/parser";
import type { ESLint, Linter, Rule } from "eslint";
import { builtinRules } from "eslint/use-at-your-own-risk";
import { repoRoot } from "./drafts-paths";
import { noComments, requirePath, settingsCopy } from "./lint-rules";

type Restriction = { selectors: string[]; message: string; allowedIn?: string[] };

const dateOnly = "/^\\d{4}-\\d{2}-\\d{2}$/";
const draftsGlobal = "/^(draft|editor|app|context|device|action|console)$/";

export const lintedFiles = ["src/Scripts/**/*.js", "src/Actions/**/*.js", "src/Scripts/**/*.ts", "src/Actions/**/*.ts"];
export const testFiles = ["Library/Tests/**/*.js", "Library/Tests/**/*.ts"];
export const typeScriptFiles = ["**/*.ts"];
export const toolingFiles = ["scripts/**/*.ts"];
export const ignoredFiles = ["src/Scripts/vendor/*", "!src/Scripts/vendor/nr.js", "Library/Scripts/", "Library/Actions/"];

export const restrictions: Record<string, Restriction> = {
  "queue-action": {
    selectors: ["CallExpression > MemberExpression.callee[object.name='app'][property.name='queueAction']"],
    message:
      "app.queueAction(undefined) does nothing, so a renamed action fails without a word, and it ignores " +
      "a cancel earlier in the run. Use DraftsRuntime.queueAction(name, draft), which checks Action.find() and " +
      "reports a missing action, or DraftsRuntime.queueFoundAction(action, draft) for an Action you already hold",
    allowedIn: ["src/Scripts/shared/libraries/DraftsRuntime.js"],
  },
  "cancel-or-fail": {
    selectors: ["MemberExpression[object.name='context'][property.name=/^(cancel|fail)$/]"],
    message:
      "context.cancel() and context.fail() let the script run on, and actions it queues afterwards still run. " +
      "Use DraftsRuntime.cancel(message) or DraftsRuntime.fail(message), which also stop " +
      "DraftsRuntime.queueAction() for the rest of the run",
    allowedIn: ["src/Scripts/shared/libraries/DraftsRuntime.js"],
  },
  "no-structured-clone": {
    selectors: ["Identifier[name='structuredClone']"],
    message: "structuredClone is unreliable in Drafts. Copy plain data with JSON, or use DraftsUI.settingsCopy()",
  },
  "load-workspace": {
    selectors: ["MemberExpression[property.name='applyWorkspace']"],
    message:
      "applyWorkspace() keeps about 1 MB of native memory per call. Use DraftsRuntime.loadWorkspace(name), " +
      "which skips the call when the workspace is already showing",
    allowedIn: ["src/Scripts/shared/libraries/DraftsRuntime.js"],
  },
  "no-app-current-workspace": {
    selectors: ["MemberExpression[object.name='app'][property.name='currentWorkspace']"],
    message:
      "app.currentWorkspace is deprecated and logs a warning on every read. Read " +
      "app.currentWindow.currentWorkspace, and switch with DraftsRuntime.loadWorkspace()",
  },
  "no-process-mustache-template": {
    selectors: ["MemberExpression[property.name='processMustacheTemplate']"],
    message:
      "processMustacheTemplate() returns undefined in Drafts 54. Render with " +
      "MustacheTemplate.createWithTemplate(), or use the Template class",
  },
  "write-json": {
    selectors: ["CallExpression > MemberExpression.callee[property.name='writeJSON']"],
    message:
      "FileManager.writeJSON() can crash Drafts' native JSON serializer. Write through CloudFS " +
      "(modules/cp/filesystems/CloudFS.js), which round-trips the data through JSON first",
    allowedIn: ["src/Scripts/modules/cp/filesystems/CloudFS.js"],
  },
  "no-date-only-string": {
    selectors: [
      `NewExpression[callee.name='Date'] > Literal.arguments[value=${dateOnly}]`,
      `NewExpression[callee.name='Date'] > TemplateLiteral.arguments[expressions.length=0] > TemplateElement[value.cooked=${dateOnly}]`,
    ],
    message:
      'Date-only text such as "2026-09-07" parses as UTC midnight, the day before in US time zones. ' +
      "Parse it as a local date with BVRUtilities.parseDateYMD()",
  },
  "no-date-parse": {
    selectors: ["MemberExpression[object.name='Date'][property.name='parse']"],
    message:
      "Date.parse() in Drafts is Date.js's parser, not the built-in one: it returns a Date or null, never a number. " +
      'It returns null for a timestamp with milliseconds, the form toISOString() writes ("2026-12-01T15:30:45.123Z"), ' +
      "and reads one without milliseconds as local time, ignoring the Z. Read a timestamp with new Date(text), " +
      "and a date-only string with BVRUtilities.parseDateYMD()",
  },
  "no-alert": {
    selectors: ["CallExpression[callee.name='alert']"],
    message:
      "alert() blocks until someone taps OK, which hangs runs driven through the Drafts MCP server. Show " +
      "debug output with ui.displayDebugMessage(value, label) and errors through DraftsUI",
  },
  "display-error": {
    selectors: ["CallExpression > MemberExpression.callee[object.name='app'][property.name='displayErrorMessage']"],
    message:
      "Errors go through DraftsUI so they are logged and copied to the clipboard. Use DraftsUI.displayError(), " +
      'ui.displayErrorMessage() or ui.displayAppMessage("error", ...) instead of app.displayErrorMessage()',
    allowedIn: ["src/Scripts/shared/libraries/DraftsUI.js"],
  },
  "archive-from-trash": {
    selectors: [
      "ExpressionStatement:has(> AssignmentExpression[left.property.name='isArchived'][right.value=true]) ~ " +
        "ExpressionStatement > AssignmentExpression[left.property.name='isTrashed'][right.value=false]",
    ],
    message:
      "A draft is in one of inbox, archive or trash, and the last setter wins: isTrashed = false after " +
      "isArchived = true moves a trashed draft to the inbox, not the archive. To restore a trashed draft to the " +
      "archive, set isArchived = true alone, then update()",
  },
  "wiki-link": {
    selectors: ["TemplateLiteral > TemplateElement[tail=false][value.cooked=/\\[\\[$/]"],
    message:
      "A / in a wiki-link title is read by Drafts as a section marker, so [[Attendance: MSGB 26/27]] links " +
      "the wrong draft. Build the link with DraftsRuntime.wikiLink(title), which escapes it as \\/",
    allowedIn: ["src/Scripts/shared/libraries/DraftsRuntime.js", "src/Scripts/modules/nr/ShortLinks.js"],
  },
  "no-shadow-drafts-global": {
    selectors: [
      `Program > VariableDeclaration > VariableDeclarator > Identifier.id[name=${draftsGlobal}]`,
      `Program > FunctionDeclaration > Identifier.id[name=${draftsGlobal}]`,
      `Program > ClassDeclaration > Identifier.id[name=${draftsGlobal}]`,
    ],
    message:
      "Every script in a run shares one global scope, so a top-level draft, editor, app, context, device, " +
      "action or console hides the Drafts global from all the code the run loads: it reads this value instead, " +
      "and throws a ReferenceError if it runs before this line. Name the value after what it holds " +
      "(const authorUpdate = new AuthorUpdate()), or declare it inside a function",
  },
};

const restrictedSyntax = builtinRules.get("no-restricted-syntax")!;
const ruleIds = Object.keys(restrictions);

const plugin: ESLint.Plugin = {
  meta: { name: "drafts" },
  rules: {
    ...Object.fromEntries(ruleIds.map((id): [string, Rule.RuleModule] => [id, restrictedSyntax])),
    "no-comments": noComments,
    "require-path": requirePath,
    "settings-copy": settingsCopy,
  },
};

const restrictionRule = (id: string): Linter.RuleEntry => {
  const { selectors, message } = restrictions[id];
  return ["error", ...selectors.map((selector) => ({ selector, message: `${message} (drafts/${id}).` }))];
};

const withTypeScriptName = (path: string) => [path, path.replace(/\.js$/, ".ts")];

const allowances: Linter.Config[] = ruleIds.flatMap((id) => {
  const allowedIn = restrictions[id].allowedIn ?? [];
  return allowedIn.length == 0 ? [] : [{ files: allowedIn.flatMap(withTypeScriptName), rules: { [`drafts/${id}`]: "off" } }];
});

const requirePathRule: Linter.RuleEntry = ["error", { repo: repoRoot }];

export const toolingConfig: Linter.Config = {
  files: toolingFiles,
  languageOptions: { sourceType: "module" },
  linterOptions: { noInlineConfig: true },
  plugins: { drafts: plugin },
  rules: { "drafts/no-comments": "error", "@typescript-eslint/no-floating-promises": "error" },
};

export default [
  { ignores: ignoredFiles },
  {
    files: [...lintedFiles, ...testFiles],
    languageOptions: { ecmaVersion: "latest", sourceType: "script" },
    linterOptions: { noInlineConfig: true },
    plugins: { drafts: plugin },
    rules: { "drafts/require-path": requirePathRule },
  },
  {
    files: typeScriptFiles,
    languageOptions: { parser: typescriptParser, sourceType: "script" },
  },
  {
    files: lintedFiles,
    rules: {
      ...Object.fromEntries(ruleIds.map((id) => [`drafts/${id}`, restrictionRule(id)])),
      "drafts/no-comments": "error",
      "drafts/settings-copy": "error",
    },
  },
  ...allowances,
] satisfies Linter.Config[];
