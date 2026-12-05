if (typeof CloudFS == "undefined") require("modules/cp/filesystems/CloudFS.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");
class Template {
  static basePath = "/Library/Templates";
  #fs;
  #settings;

  constructor(settings) {
    this.#fs = new CloudFS(this.basePath);
    this.#settings = settings;

    this.#createDraft();
  }

  /**
   * @param {string} fileName
   * @returns {string}
   */
  static load(fileName) {
    const fs = new CloudFS(this.basePath);
    return /** @type {string} */ (fs.read(fileName));
  }

  get basePath() {
    return this.constructor.basePath;
  }

  get draftID() {
    if (this.draft == undefined) return "";
    return this.draft.uuid;
  }

  get displayTitle() {
    if (this.draft == undefined) return "";
    return this.draft.displayTitle;
  }

  get content() {
    if (this.draft == undefined) return "";
    return this.draft.content;
  }

  get draftTags() {
    if (this.#settings.draftTags == undefined) return [];
    return this.#settings.draftTags;
  }

  get nextAction() {
    return this.#settings.nextAction;
  }

  get templateFile() {
    return this.#settings.templateFile;
  }

  get templateText() {
    return this.#settings.templateText;
  }

  get templateTags() {
    if (this.#settings.templateTags == undefined) return [];
    return Object.entries(this.#settings.templateTags);
  }

  get mustacheTags() {
    if (this.#settings.templateTags == undefined) return {};
    return this.#settings.templateTags;
  }

  get workspaceName() {
    return this.#settings.workspaceName;
  }

  save() {
    this.draft.update();
    return this;
  }

  archive() {
    this.draft.isArchived = true;
    return this;
  }

  static flagColors = ["orange", "red", "purple", "blue", "yellow", "green", "gray"];

  flag(color) {
    const flagType = Template.flagColors.indexOf(`${color}`.toLowerCase());
    if (flagType != -1) this.draft.flagType = /** @type {draftFlagType} */ (flagType);
    return this;
  }

  activate() {
    if (this.draft == undefined) return;

    if (this.workspaceName) DraftsRuntime.loadWorkspace(this.workspaceName);

    editor.load(this.draft);
    editor.activate();
    return this;
  }

  queueNextAction() {
    if (this.draft == undefined) return;

    if (this.nextAction) DraftsRuntime.queueAction(this.nextAction, this.draft);
    return this;
  }

  #createDraft() {
    this.draft = Draft.create();
    this.draftTags.forEach((tag) => this.draft.addTag(tag));
    this.templateTags
      .filter(([_key, value]) => ["string", "number", "boolean"].includes(typeof value))
      .forEach(([key, value]) => this.draft.setTemplateTag(key, `${value}`));

    this.#processTemplate();
  }

  #processTemplate() {
    if (this.templateFile == undefined) return;

    const template = /** @type {string} */ (this.#fs.read(this.templateFile));

    if (this.templateFile.endsWith(".md")) {
      this.draft.content = this.draft.processTemplate(template);
    }

    if (this.templateFile.endsWith(".mustache")) {
      const mustache = MustacheTemplate.createWithTemplate(template);
      mustache.contentType = "text";
      this.draft.content = mustache.render(this.mustacheTags);
    }
  }
}
