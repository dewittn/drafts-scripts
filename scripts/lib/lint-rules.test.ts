import { afterAll, describe, expect, it, test } from "bun:test";
import { ESLint, RuleTester } from "eslint";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { repoRoot as root } from "./drafts-paths";
import draftsConfig, { restrictions } from "./lint-config";
import { noComments, requirePath, settingsCopy } from "./lint-rules";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const ruleTester = new RuleTester({ languageOptions: { ecmaVersion: "latest", sourceType: "script" } });
const comment = [{ messageId: "comment" }];

ruleTester.run("drafts/no-comments", noComments, {
  valid: [
    "/**\n * @param {string} name\n */\nfunction greet(name) {}",
    "const settings = /** @type {any} */ (loadSettings());",
    "// **********************\n// Attendance form\n// **********************\nclass Attendance {}",
    "// ***************\n// * Kutt Class\n// ***************\nclass Kutt {}",
    "// *******\n// * Private Functions\n// Helpers\n// *******",
    "// ****\n// * First\n// ****\n// * Second\n// ****",
    "class Team {\n  // *******\n  // Getters/Setters\n  // *******\n  get name() {\n    return 1;\n  }\n}",
    "// **********************",
    "// --- season IDs ----------------\nrun();",
    "// --- Input ---\n\nrun();",
  ],
  invalid: [
    { code: "// explains the next line\nrun();", errors: comment },
    { code: "run(); // trailing note", errors: comment },
    { code: "run(); // ****", errors: comment },
    { code: "run(); // --- Input ---", errors: comment },
    { code: "// --- explains the next line\nrun();", errors: comment },
    { code: "// --- Input ---\n// stray note\nrun();", errors: comment },
    { code: "/* block comment */\nrun();", errors: comment },
    { code: "// eslint-disable-next-line\nrun();", errors: comment },
    { code: "// * Kutt Class\nclass Kutt {}", errors: comment },
    { code: "// **\n// Title\n// **", errors: [...comment, ...comment, ...comment] },
    { code: "class Table {\n  // *******\n  // Property Methods\n  get records() {\n    return [];\n  }\n}", errors: comment },
    { code: "// Title\n// *******", errors: comment },
    { code: "// *******\n// Title\n\n// *******", errors: comment },
    { code: "// *******\n// Title\n// *******\n// stray note", errors: comment },
  ],
});

const missing = [{ messageId: "missing" }];
const requireOptions = [{ repo: root }];

ruleTester.run("drafts/require-path", requirePath, {
  valid: [
    { code: 'require("shared/libraries/DraftsUI.js");', options: requireOptions },
    { code: 'require("../Actions/nr/link-tools.js");', options: requireOptions },
    { code: 'require("../Tests/fixtures/assertions.js");', options: requireOptions },
    { code: "require(`vendor/nr.js`);", options: requireOptions },
    { code: "require(path);", options: requireOptions },
    { code: "require(`modules/${area}/index.js`);", options: requireOptions },
    { code: 'loader.require("not/a/file.js");', options: requireOptions },
  ],
  invalid: [
    { code: 'require("shared/libraries/Missing.js");', options: requireOptions, errors: missing },
    { code: 'require("DraftsUI.js");', options: requireOptions, errors: missing },
    { code: 'require("../../fixtures/assertions.js");', options: requireOptions, errors: missing },
    { code: 'require("shared/libraries");', options: requireOptions, errors: missing },
    { code: "require(`shared/libraries/Missing.js`);", options: requireOptions, errors: missing },
  ],
});

const scratchRepo = mkdtempSync(join(tmpdir(), "require-path-"));
afterAll(() => rmSync(scratchRepo, { recursive: true, force: true }));
for (const file of ["src/Scripts/modules/Typed.ts", "src/Actions/nr/typed-action.ts", "Library/Scripts/modules/OnlyBuilt.js"]) {
  mkdirSync(dirname(join(scratchRepo, file)), { recursive: true });
  writeFileSync(join(scratchRepo, file), "");
}
const scratchOptions = [{ repo: scratchRepo }];

ruleTester.run("drafts/require-path against src/", requirePath, {
  valid: [
    { code: 'require("modules/Typed.js");', options: scratchOptions },
    { code: 'require("../Actions/nr/typed-action.js");', options: scratchOptions },
  ],
  invalid: [
    { code: 'require("modules/OnlyBuilt.js");', options: scratchOptions, errors: missing },
    { code: 'require("modules/Typed.ts");', options: scratchOptions, errors: missing },
  ],
});

const shared = [{ messageId: "shared" }];
const field = [{ messageId: "field" }];

ruleTester.run("drafts/settings-copy", settingsCopy, {
  valid: [
    'const { menuSettings } = ui.settingsCopy("updateRoster");\nmenuSettings.menuItems.push(item);',
    'const { wording } = ui.settings("weeklySchedule");\nshow(wording.game);',
    'const section = this.ui.settings("practicePlanMarks");\nconst copy = { ...section, title };',
    'const { menuSettings } = ui.settings("updateRoster");\nconst prompt = ui.buildMenu(menuSettings);',
    'const list = getItems();\nlist.push(item);',
    'const names = ui.settings("names").map(clean);\nnames.push("extra");',
    "class A {\n  run() {\n    const { menuSettings } = this.settings.updateStatusOfDoc;\n    return this.ui.buildMenu({ ...menuSettings, menuMessage: text });\n  }\n}",
    "class A {\n  run() {\n    const menu = JSON.parse(JSON.stringify(this.settings.welcome));\n    menu.menuItems.push(item);\n  }\n}",
    "class A {\n  run() {\n    const statuses = this.settings.statusList.map(clean);\n    statuses.push(status);\n  }\n}",
    "class A {\n  run() {\n    const { menuSettings } = this.team.settings.roster;\n    show(menuSettings);\n  }\n}",
  ],
  invalid: [
    { code: "class A {\n  run() {\n    const { menuSettings } = this.settings.updateStatusOfDoc;\n    menuSettings.menuMessage += title;\n  }\n}", errors: field },
    { code: 'class A {\n  run() {\n    const { menuSettings } = this.settings["modifyActiveDoc"];\n    menuSettings.menuItems.push(item);\n  }\n}', errors: field },
    { code: "class A {\n  #settings;\n  run() {\n    const { menuSettings } = this.#settings.selectStatus;\n    menuSettings.menuItems = [];\n  }\n}", errors: field },
    { code: "class A {\n  run() {\n    const section = this.settings.welcome;\n    section.menuSettings.menuItems.unshift(item);\n  }\n}", errors: field },
    { code: 'const { menuSettings } = this.bvr.ui.settings("updateRoster");\nmenuSettings.menuItems.push(item);', errors: shared },
    { code: 'const { menuSettings } = ui.settings("notePrompt");\nmenuSettings.menuMessage = text;', errors: shared },
    { code: 'const { pickerData } = ui.settings("insertPlayerName");\npickerData.columns = [names];', errors: shared },
    { code: 'const section = ui.settings("formURLPrompt");\nsection.menuSettings.menuItems.unshift(field);', errors: shared },
  ],
});

const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: draftsConfig });

async function ruleIdsFor(code: string, file = "src/Actions/lint-sample.js") {
  const [result] = await eslint.lintText(code, { filePath: join(root, file) });
  return result.messages.map((message) => message.ruleId);
}

const restrictionCases: Record<string, { invalid: string[]; valid: string[]; allowedIn?: string }> = {
  "queue-action": {
    invalid: ["app.queueAction(action, draft);"],
    valid: ['DraftsRuntime.queueAction("Things Parser", draft);', "DraftsRuntime.queueFoundAction(action, draft);"],
    allowedIn: "src/Scripts/shared/libraries/DraftsRuntime.js",
  },
  "cancel-or-fail": {
    invalid: ["context.cancel();", 'context.fail("Things did not add the to-dos");', "const stop = context.cancel;"],
    valid: ["DraftsRuntime.cancel();", 'DraftsRuntime.fail("Things did not add the to-dos");'],
    allowedIn: "src/Scripts/shared/libraries/DraftsRuntime.js",
  },
  "wiki-link": {
    invalid: ["const link = `[[${title}]]`;", "const line = `- Ran on: [[${draft.displayTitle}]]`;"],
    valid: ["const link = DraftsRuntime.wikiLink(title);", "const coaching = \"[[BVR Coaching]]\";", "const tag = `[[week_id]]`;"],
    allowedIn: "src/Scripts/modules/nr/ShortLinks.js",
  },
  "no-structured-clone": {
    invalid: ["const copy = structuredClone(settings);", "globalThis.structuredClone(settings);"],
    valid: ["const copy = JSON.parse(JSON.stringify(settings));"],
  },
  "load-workspace": {
    invalid: ["app.currentWindow.applyWorkspace(Workspace.find(name));"],
    valid: ['DraftsRuntime.loadWorkspace("default");'],
    allowedIn: "src/Scripts/shared/libraries/DraftsRuntime.js",
  },
  "no-app-current-workspace": {
    invalid: ["const shown = app.currentWorkspace.name;"],
    valid: ["const shown = app.currentWindow.currentWorkspace.name;"],
  },
  "no-process-mustache-template": {
    invalid: ['const text = draft.processMustacheTemplate("body", template);'],
    valid: ["const text = MustacheTemplate.createWithTemplate(template).render(data);"],
  },
  "write-json": {
    invalid: [
      'FileManager.createCloud().writeJSON("/Library/Data/itj.json", data);',
      "class Cache {\n  #files;\n  save(data) {\n    return this.#files.writeJSON(path, data);\n  }\n}",
    ],
    valid: ['new CloudFS("/Library/Data").write("links.json", data);'],
    allowedIn: "src/Scripts/modules/cp/filesystems/CloudFS.js",
  },
  "no-date-only-string": {
    invalid: ['new Date("2026-09-07");', "new Date(`2026-09-07`);"],
    valid: [
      'new Date("2026-09-07T10:00:00");',
      "new Date(2026, 8, 7);",
      'BVRUtilities.parseDateYMD("2026-09-07");',
      "new Date(`${year}-09-07`);",
    ],
  },
  "no-date-parse": {
    invalid: [
      "const syncedAt = Date.parse(cache.syncedAt);",
      'Date.parse("2026-12-01T15:30:45.123Z");',
      'Date.parse("2026-09-07");',
      "const read = Date.parse;",
    ],
    valid: [
      "const syncedAt = new Date(cache.syncedAt);",
      'BVRUtilities.parseDateYMD("2026-09-07");',
      "JSON.parse(text);",
      "Date.now();",
    ],
  },
  "no-alert": {
    invalid: ['alert("done");'],
    valid: ['ui.displayDebugMessage(value, "value");'],
  },
  "display-error": {
    invalid: ['app.displayErrorMessage("Failed");'],
    valid: ['DraftsUI.displayError("Failed");', 'ui.displayErrorMessage("Failed");'],
    allowedIn: "src/Scripts/shared/libraries/DraftsUI.js",
  },
  "archive-from-trash": {
    invalid: [
      "roster.isArchived = true;\nroster.isTrashed = false;\nroster.update();",
      "function restore(found) {\n  found.isArchived = true;\n  found.flagged = false;\n  found.isTrashed = false;\n}",
    ],
    valid: [
      "roster.isArchived = true;\nroster.update();",
      "roster.isTrashed = false;\nroster.isArchived = true;\nroster.update();",
      "report.isTrashed = false;\nreport.update();",
      "draft.isArchived = false;\ndraft.isTrashed = false;",
    ],
  },
  "no-shadow-drafts-global": {
    invalid: [
      "const draft = new AuthorUpdate();",
      "let editor;",
      "var app = 1;",
      "const ui = new DraftsUI(),\n  context = {};",
      "function device() {}",
      "class action {}",
      "const console = { log() {} };",
    ],
    valid: [
      "const authorUpdate = new AuthorUpdate();",
      "function save(draft) {\n  draft.update();\n}",
      "function load() {\n  const draft = Draft.find(id);\n  return draft;\n}",
      "class Template {\n  draft;\n  get editor() {\n    return editor;\n  }\n}",
      "const drafts = Draft.query();",
      "draft.update();",
    ],
  },
};

describe("restricted syntax rules", () => {
  test("every restriction has cases", () => {
    expect(Object.keys(restrictionCases).sort()).toEqual(Object.keys(restrictions).sort());
  });

  for (const [id, cases] of Object.entries(restrictionCases)) {
    const ruleId = `drafts/${id}`;

    test(`${ruleId} flags each invalid case with its rule id in the message`, async () => {
      for (const code of cases.invalid) {
        const [result] = await eslint.lintText(code, { filePath: join(root, "src/Actions/lint-sample.js") });
        expect(result.messages.map((message) => message.ruleId)).toEqual([ruleId]);
        expect(result.messages[0].message).toEndWith(`(${ruleId}).`);
      }
    });

    test(`${ruleId} passes valid code`, async () => {
      for (const code of cases.valid) expect(await ruleIdsFor(code)).toEqual([]);
    });

    cases.allowedIn &&
      test(`${ruleId} is allowed in ${cases.allowedIn}`, async () => {
        expect(await ruleIdsFor(cases.invalid[0], cases.allowedIn)).toEqual([]);
      });
  }
});

describe("lint scope", () => {
  test("tests get only drafts/require-path", async () => {
    const code = 'app.queueAction(action, draft); // stubbed\nrequire("../../fixtures/assertions.js");';
    expect(await ruleIdsFor(code, "Library/Tests/unit/nr/sample-test.js")).toEqual(["drafts/require-path"]);
  });

  test("third-party vendor files are not linted", async () => {
    expect(await eslint.isPathIgnored(join(root, "src/Scripts/vendor/crypto-js.js"))).toBe(true);
    expect(await eslint.isPathIgnored(join(root, "src/Scripts/vendor/birchoutline.js"))).toBe(true);
  });

  test("vendor/nr.js, the owner's own helpers, is linted", async () => {
    expect(await eslint.isPathIgnored(join(root, "src/Scripts/vendor/nr.js"))).toBe(false);
  });

  test("build output is not linted", async () => {
    expect(await eslint.isPathIgnored(join(root, "Library/Scripts/shared/libraries/DraftsUI.js"))).toBe(true);
    expect(await eslint.isPathIgnored(join(root, "Library/Actions/nr/send-to-fastmail.js"))).toBe(true);
  });

  test("inline eslint directives have no effect", async () => {
    const ids = await ruleIdsFor('// eslint-disable-next-line drafts/no-alert\nalert("x");');
    expect(ids).toContain("drafts/no-alert");
  });
});

describe("TypeScript source", () => {
  const typedSample = "src/Actions/lint-sample.ts";

  test("each restriction flags its invalid cases in a .ts file", async () => {
    for (const [id, cases] of Object.entries(restrictionCases)) {
      for (const code of cases.invalid) expect(await ruleIdsFor(code, typedSample)).toEqual([`drafts/${id}`]);
    }
  });

  test("allowances follow a file renamed to .ts", async () => {
    for (const cases of Object.values(restrictionCases)) {
      if (cases.allowedIn == undefined) continue;
      expect(await ruleIdsFor(cases.invalid[0], cases.allowedIn.replace(/\.js$/, ".ts"))).toEqual([]);
    }
  });

  test("drafts/no-comments, drafts/require-path and drafts/settings-copy apply", async () => {
    expect(await ruleIdsFor("// explains the next line\nrun();", typedSample)).toEqual(["drafts/no-comments"]);
    expect(await ruleIdsFor('const { menuSettings } = ui.settings("updateRoster");\nmenuSettings.menuItems.push(item);', typedSample)).toEqual(["drafts/settings-copy"]);
    expect(await ruleIdsFor('require("shared/libraries/Missing.js");', typedSample)).toEqual(["drafts/require-path"]);
  });

  test("type syntax parses as a script", async () => {
    const code = [
      'if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");',
      "interface Named { name: string }",
      "class Sample implements Named {",
      "  declare name: string;",
      "  #ui: DraftsUI | undefined;",
      "  label(prefix: string = \"\"): string {",
      "    return `${prefix}${this.name}`;",
      "  }",
      "}",
    ].join("\n");
    const [result] = await eslint.lintText(code, { filePath: join(root, typedSample) });
    expect(result.messages).toEqual([]);
  });

  test("tests in .ts get only drafts/require-path", async () => {
    const code = 'app.queueAction(action, draft);\nrequire("../../fixtures/assertions.js");';
    expect(await ruleIdsFor(code, "Library/Tests/unit/nr/sample-test.ts")).toEqual(["drafts/require-path"]);
  });
});
