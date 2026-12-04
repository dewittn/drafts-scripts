if (typeof Team == "undefined") require("modules/bvr/core/Team.js");
if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
if (typeof Sport == "undefined") require("modules/bvr/core/Sport.js");
if (typeof Season == "undefined") require("modules/bvr/core/Season.js");
if (typeof GoogleForm == "undefined") require("modules/bvr/services/GoogleForm.js");
if (typeof Attendance == "undefined") require("modules/bvr/core/Attendance.js");
if (typeof PracticePlan == "undefined") require("modules/bvr/core/PracticePlan.js");
if (typeof TmplSettings == "undefined") require("modules/bvr/utils/TmplSettings.js");
if (typeof Staff == "undefined") require("modules/bvr/utils/Staff.js");
if (typeof TeamConfig == "undefined") require("modules/bvr/utils/TeamConfig.js");
if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
if (typeof CloudFS == "undefined") require("modules/cp/filesystems/CloudFS.js");
if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
if (typeof ServiceContainer == "undefined") require("shared/core/ServiceContainer.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");
require("modules/bvr/messages/message_factory.js");

class BVR {
  static settingsFile = "bvr/settings.json";
  declare ["constructor"]: typeof BVR;
  #settings: BVRSettingsFile | undefined;
  #ui: UIService<BVRUISections> | undefined;
  #services: ServiceContainer;
  #staff: Staff | undefined;
  #forms: FormsFile | undefined;
  #globalTags: TemplateTags | undefined;

  constructor() {
    this.#services = ServiceContainer.getInstance();

    if (!this.#services.has('bvrSettings')) {
      this.#services.register('bvrSettings', (): BVRSettingsFile => {
        if (typeof Settings == "undefined") require("modules/cp/filesystems/CloudFS.js");
        return new Settings(this.settingsFile) as BVRSettingsFile;
      }, true);
    }

    if (!this.#services.has('bvrUI')) {
      this.#services.register('bvrUI', (c): UIService<BVRUISections> => {
        if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
        const settings = c.get('bvrSettings');
        return new DraftsUI(settings.ui);
      }, true);
    }

    this.#loadWorkspace();
  }

  get settings(): BVRSettingsFile {
    if (!this.#settings) {
      this.#settings = this.#services.get('bvrSettings');
    }
    return this.#settings;
  }

  get ui(): UIService<BVRUISections> {
    if (!this.#ui) {
      this.#ui = this.#services.get('bvrUI');
      this.#ui.debug = true;
    }
    return this.#ui;
  }

  set ui(value: UIService<BVRUISections>) {
    this.#ui = value;
  }

  get settingsFile(): string {
    return this.constructor.settingsFile;
  }

  get uiSettings(): unknown {
    return this.settings.ui;
  }

  get dirPrefix(): string {
    return this.settings.dirPrefix != undefined
      ? this.settings.dirPrefix
      : "";
  }

  get teamSettingsFile(): string {
    return `${this.dirPrefix}${this.settings.teamSettingsFile}`;
  }

  get ppSettingsFile(): string {
    return `${this.dirPrefix}${this.settings.ppSettingsFile}`;
  }

  get defaultTemplateFile(): string {
    return this.settings.defaultTemplateFile;
  }

  get msgTeamNameTag(): string {
    return this.settings.msgTeamNameTag;
  }

  get weekIDTemplateTag(): string {
    return this.settings.weekIDTemplateTag;
  }

  get workspace(): string {
    return this.settings.workspace;
  }

  get ppDataFile(): string {
    const dataFile = this.settings.ppDataFile == undefined
      ? `practicePlans.json`
      : this.settings.ppDataFile;

    return `${this.dirPrefix}${dataFile}`;
  }

  get ppData(): DataFile {
    if (this.settings.ppData != undefined) return this.settings.ppData;

    return new DataFile(this.ppDataFile);
  }

  get coachingDraftID(): string {
    return this.settings.coachingDraftID;
  }

  get recordsFile(): string {
    return `${this.dirPrefix}${this.settings.recordsFile}`;
  }

  get teamFilesDir(): string {
    const dir = this.settings.teamFilesDir == undefined
      ? "teams/"
      : this.settings.teamFilesDir;
    return `${this.dirPrefix}${dir}`;
  }

  get formLinksFile(): string {
    const file = this.settings.formLinksFile == undefined ? "formLinks.json" : this.settings.formLinksFile;
    return `${this.dirPrefix}${file}`;
  }

  teamFilePath(teamID: string): string {
    return `${this.teamFilesDir}${teamID}.json`;
  }

  get staff(): Staff {
    if (!this.#staff) this.#staff = Staff.load(`${this.dirPrefix}${this.settings.staffFile}`);
    return this.#staff;
  }

  get forms(): FormsFile | undefined {
    if (!this.#forms) this.#forms = DataFile.load(`${this.dirPrefix}${this.settings.formsFile}`);
    return this.#forms;
  }

  get attendanceOffice(): string {
    return this.settings.attendanceOffice;
  }

  levelSettings(level: TeamLevel): LevelSettings {
    const data = DataFile.load(`${this.dirPrefix}${this.settings.levelsDir}${level}.json`);
    if (data == undefined) throw new Error(`No settings for level "${level}" (levels/${level}.yaml)`);
    return data;
  }

  get globalTags(): TemplateTags {
    if (!this.#globalTags) {
      const headCoach = this.settings.headCoach;
      this.#globalTags = { ...this.settings.globalTemplateTags };
      if (headCoach != undefined) {
        this.#globalTags.hc_name = this.staff.contact(headCoach, "name");
        this.#globalTags.hc_email = this.staff.contact(headCoach, "email");
      }
    }
    return this.#globalTags;
  }

  createDraftFromTemplate(settings: ConstructorParameters<typeof Template>[0]): Template {
    const template = new Template(settings);
    template.archive().save().activate();
    return template;
  }

  pinDraft(workingDraft: Draft): void {
    editor.load(workingDraft);
    editor.pinningEnabled = true;
    this.ui.displayAppMessage("info", "Attendance draft loaded.");
  }

  unpinDraft(workingDraft: Draft): void {
    editor.load(workingDraft);
    app.stopLiveActivity(workingDraft);
    editor.pinningEnabled = false;
  }

  formatDateYMD(date: Date): string {
    const { day, month, year } = this.#deconstructDate(date);

    return `${year}-${month}-${day}`;
  }

  formatDateMDY(date: Date): string {
    const { day, month, year } = this.#deconstructDate(date);

    return `${month}-${day}-${year}`;
  }

  cleanUpName(text: string): string {
    const regex = /(?<=\]).*?(?=\(|$)/;

    const [textToClean] = text.match(regex) ?? [""];
    return textToClean.replace(/\*/g, "").trim();
  }

  getMonth(d: Date = new Date()): string | number {
    const month = d.getMonth() + 1;
    if (month < 10) return `0${month}`;
    return month;
  }

  getDay(d: Date = new Date()): string | number {
    const day = d.getDate();
    if (day < 10) return `0${day}`;
    return day;
  }

  getYear(d: Date = new Date()): number {
    return d.getFullYear();
  }

  #deconstructDate(date: Date): { day: string | number; month: string | number; year: number } {
    return {
      day: this.getDay(date),
      month: this.getMonth(date),
      year: this.getYear(date),
    };
  }

  #loadWorkspace(): void {
    if (DraftsRuntime.loadWorkspace(this.workspace)) return;
    this.ui.displayAppMessage("info", "Workspace is already loaded.");
  }
}
