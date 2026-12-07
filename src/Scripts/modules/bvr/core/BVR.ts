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
if (typeof Dates == "undefined") require("shared/libraries/Dates.js");
require("modules/bvr/messages/message_factory.js");

class BVR {
  static settingsFile = "bvr/settings.json";
  declare ["constructor"]: typeof BVR;
  #settings: BVRSettingsFile | undefined;
  #ui: UIService<BVRUISections> | undefined;
  #services: ServiceContainer;
  #staff: Staff | undefined;
  #forms: FormsFile | undefined;
  #globalTags: CoachTags | undefined;

  constructor() {
    this.#services = ServiceContainer.getInstance();

    if (!this.#services.has('bvrSettings')) {
      this.#services.register('bvrSettings', (): BVRSettingsFile => {
        if (typeof Settings == "undefined") require("modules/cp/filesystems/CloudFS.js");
        return new Settings(this.settingsFile) as BVRSettingsFile;
      });
    }

    if (!this.#services.has('bvrUI')) {
      this.#services.register('bvrUI', (c): UIService<BVRUISections> => {
        if (typeof DraftsUI == "undefined") require("shared/libraries/DraftsUI.js");
        const settings = c.get('bvrSettings');
        return new DraftsUI(settings.ui as BVRUISections);
      });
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

  get dirPrefix(): string {
    return this.settings.dirPrefix != undefined
      ? this.settings.dirPrefix
      : "";
  }

  get teamSettingsFile(): string {
    return `${this.dirPrefix}${this.settings.teamSettingsFile}`;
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

  get rosterLinkTemplateTag(): string {
    return this.settings.rosterLinkTemplateTag;
  }

  get workspace(): string {
    return this.settings.workspace;
  }

  get coachingDraftID(): string {
    return this.settings.coachingDraftID;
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

  get gameReportTestFile(): string {
    return `${this.dirPrefix}${this.settings.gameReportTestFile}`;
  }

  teamFilePath(teamID: string): string {
    return `${this.teamFilesDir}${teamID}.json`;
  }

  get staff(): Staff {
    if (!this.#staff) this.#staff = Staff.load(`${this.dirPrefix}${this.settings.staffFile}`);
    return this.#staff;
  }

  get forms(): FormsFile | undefined {
    if (!this.#forms) this.#forms = DataFile.load(`${this.dirPrefix}${this.settings.formsFile}`) as FormsFile | undefined;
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

  get globalTags(): CoachTags {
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
    return Dates.formatYMD(date);
  }

  formatDateMDY(date: Date): string {
    return Dates.formatMDY(date);
  }

  cleanUpName(text: string): string {
    const regex = /(?<=\]).*?(?=\(|$)/;

    const [textToClean] = text.match(regex) ?? [""];
    return textToClean.replace(/\*/g, "").trim();
  }

  #loadWorkspace(): void {
    if (DraftsRuntime.loadWorkspace(this.workspace)) return;
    this.ui.displayAppMessage("info", "Workspace is already loaded.");
  }
}
