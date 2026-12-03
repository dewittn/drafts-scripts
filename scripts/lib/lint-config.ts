import type { ESLint, Linter, Rule } from "eslint";
import { builtinRules } from "eslint/use-at-your-own-risk";
import { join } from "node:path";
import { repoRoot } from "./drafts-paths";
import { noComments, requirePath } from "./lint-rules";

type Restriction = { selectors: string[]; message: string; allowedIn?: string[] };

const dateOnly = "/^\\d{4}-\\d{2}-\\d{2}$/";

export const lintedFiles = ["Library/Scripts/**/*.js", "Library/Actions/**/*.js"];
export const testFiles = ["Library/Tests/**/*.js"];
export const ignoredFiles = ["Library/Scripts/vendor/", "Library/Scripts/bvr/tests/"];

export const restrictions: Record<string, Restriction> = {
  "queue-action": {
    selectors: ["CallExpression > MemberExpression.callee[object.name='app'][property.name='queueAction']"],
    message:
      "app.queueAction(undefined) does nothing, so a renamed action fails without a word, and it ignores " +
      "a cancel earlier in the run. Use DraftsRuntime.queueAction(name, draft), which checks Action.find() and " +
      "reports a missing action, or DraftsRuntime.queueFoundAction(action, draft) for an Action you already hold",
    allowedIn: ["Library/Scripts/shared/libraries/DraftsRuntime.js"],
  },
  "cancel-or-fail": {
    selectors: ["MemberExpression[object.name='context'][property.name=/^(cancel|fail)$/]"],
    message:
      "context.cancel() and context.fail() let the script run on, and actions it queues afterwards still run. " +
      "Use DraftsRuntime.cancel(message) or DraftsRuntime.fail(message), which also stop " +
      "DraftsRuntime.queueAction() for the rest of the run",
    allowedIn: ["Library/Scripts/shared/libraries/DraftsRuntime.js"],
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
    allowedIn: ["Library/Scripts/shared/libraries/DraftsRuntime.js"],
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
    allowedIn: ["Library/Scripts/modules/cp/filesystems/CloudFS.js"],
  },
  "no-date-only-string": {
    selectors: [
      `NewExpression[callee.name='Date'] > Literal.arguments[value=${dateOnly}]`,
      `NewExpression[callee.name='Date'] > TemplateLiteral.arguments[expressions.length=0] > TemplateElement[value.cooked=${dateOnly}]`,
      `CallExpression[callee.object.name='Date'][callee.property.name='parse'] > Literal.arguments[value=${dateOnly}]`,
    ],
    message:
      'Date-only text such as "2026-09-07" parses as UTC midnight, the day before in US time zones. ' +
      "Parse it as a local date with BVRUtilities.parseDateYMD()",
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
    allowedIn: ["Library/Scripts/shared/libraries/DraftsUI.js"],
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
  },
};

const restrictionRule = (id: string): Linter.RuleEntry => {
  const { selectors, message } = restrictions[id];
  return ["error", ...selectors.map((selector) => ({ selector, message: `${message} (drafts/${id}).` }))];
};

const allowances: Linter.Config[] = ruleIds
  .filter((id) => restrictions[id].allowedIn)
  .map((id) => ({ files: restrictions[id].allowedIn, rules: { [`drafts/${id}`]: "off" } }));

const requirePathRule: Linter.RuleEntry = ["error", { root: join(repoRoot, "Library", "Scripts") }];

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
    files: lintedFiles,
    rules: {
      ...Object.fromEntries(ruleIds.map((id) => [`drafts/${id}`, restrictionRule(id)])),
      "drafts/no-comments": "error",
    },
  },
  ...allowances,
] satisfies Linter.Config[];
