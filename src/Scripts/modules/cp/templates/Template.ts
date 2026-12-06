if (typeof CloudFS == "undefined") require("modules/cp/filesystems/CloudFS.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");
if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
class Template {
  static basePath = "/Library/Templates";
  declare ["constructor"]: typeof Template;
  #fs: CloudFS;
  #settings: CPTemplateSettings;
  declare draft: Draft;

  constructor(settings: CPTemplateSettings) {
    this.#fs = new CloudFS(this.basePath);
    this.#settings = settings;

    this.#createDraft();
  }

  static load(fileName: string): string {
    const fs = new CloudFS(this.basePath);
    return fs.read(fileName) as string;
  }

  static available(...templateFiles: (string | undefined)[]): boolean {
    const fs = new CloudFS(this.basePath);
    const missing = templateFiles.find((templateFile) => templateFile != undefined && !fs.exists(templateFile));
    if (missing == undefined) return true;

    Template.#reportMissing(missing);
    return false;
  }

  get basePath(): string {
    return this.constructor.basePath;
  }

  get draftID(): string {
    if (this.draft == undefined) return "";
    return this.draft.uuid;
  }

  get displayTitle(): string {
    if (this.draft == undefined) return "";
    return this.draft.displayTitle;
  }

  get content(): string {
    if (this.draft == undefined) return "";
    return this.draft.content;
  }

  get draftTags(): string[] {
    if (this.#settings.draftTags == undefined) return [];
    return this.#settings.draftTags;
  }

  get nextAction(): string | undefined {
    return this.#settings.nextAction;
  }

  get templateFile(): string | undefined {
    return this.#settings.templateFile;
  }

  get templateText(): string | undefined {
    return this.#settings.templateText;
  }

  get templateTags(): [string, unknown][] {
    if (this.#settings.templateTags == undefined) return [];
    return Object.entries(this.#settings.templateTags);
  }

  get mustacheTags(): Record<string, unknown> {
    if (this.#settings.templateTags == undefined) return {};
    return this.#settings.templateTags;
  }

  get workspaceName(): string | undefined {
    return this.#settings.workspaceName;
  }

  get templateMissing(): boolean {
    return this.draft == undefined;
  }

  save(): this {
    this.draft?.update();
    return this;
  }

  archive(): this {
    if (this.draft != undefined) this.draft.isArchived = true;
    return this;
  }

  static flagColors = ["orange", "red", "purple", "blue", "yellow", "green", "gray"];

  flag(color: string): this {
    const flagType = Template.flagColors.indexOf(`${color}`.toLowerCase());
    if (flagType != -1 && this.draft != undefined) this.draft.flagType = flagType as draftFlagType;
    return this;
  }

  activate(): this | undefined {
    if (this.draft == undefined) return;

    if (this.workspaceName) DraftsRuntime.loadWorkspace(this.workspaceName);

    editor.load(this.draft);
    editor.activate();
    return this;
  }

  queueNextAction(): this | undefined {
    if (this.draft == undefined) return;

    if (this.nextAction) DraftsRuntime.queueAction(this.nextAction, this.draft);
    return this;
  }

  #createDraft(): void {
    const { templateFile } = this;
    const template = templateFile == undefined ? undefined : (this.#fs.read(templateFile) as string | undefined);
    if (templateFile != undefined && template == undefined) return Template.#reportMissing(templateFile);

    this.draft = Draft.create();
    this.draftTags.forEach((tag) => this.draft.addTag(tag));
    this.templateTags
      .filter(([_key, value]) => ["string", "number", "boolean"].includes(typeof value))
      .forEach(([key, value]) => this.draft.setTemplateTag(key, `${value}`));

    if (templateFile != undefined && template != undefined) this.#processTemplate(templateFile, template);
  }

  static #reportMissing(templateFile: string): void {
    const message = `The template file "${templateFile}" is missing. Nothing was made or changed.`;
    DraftsUI.displayError(message, { class: "Template", templateFile: `${Template.basePath}/${templateFile}` });
    DraftsRuntime.cancel(message);
  }

  #processTemplate(templateFile: string, template: string): void {
    if (templateFile.endsWith(".md")) {
      this.draft.content = this.draft.processTemplate(template);
    }

    if (templateFile.endsWith(".mustache")) {
      const mustache = MustacheTemplate.createWithTemplate(template);
      mustache.contentType = "text";
      this.draft.content = mustache.render(this.mustacheTags);
    }
  }
}
