class Attendance {
  #bvr: BVR;
  #team: Team;
  #settings: AttendanceSettings | undefined;
  #displayMsgs: BVRUISections["displayMsgs"] | undefined;
  declare names: string[];
  declare attendanceDraft: Draft | undefined;

  constructor(dependencies: BVRDependencies) {
    this.#bvr = dependencies.bvr;
    this.#team = dependencies.team;

    this.names = [];
  }

  get bvr(): BVR {
    return this.#bvr;
  }

  get team(): Team {
    return this.#team;
  }

  get settings(): AttendanceSettings {
    if (!this.#settings) {
      this.#settings = this.team.attendanceSettings;
    }
    return this.#settings;
  }

  get displayMsgs(): BVRUISections["displayMsgs"] {
    if (!this.#displayMsgs) {
      this.#displayMsgs = this.bvr.ui.settings("displayMsgs");
    }
    return this.#displayMsgs;
  }

  get ui(): UIService<BVRUISections> {
    return this.bvr.ui;
  }

  get absencesMsgConfig(): MessageConfig | undefined {
    if (this.settings.absencesMsgConfig == undefined) return undefined;

    return {
      ...this.settings.absencesMsgConfig,
      msgTemplateTag: this.msgTeamNameTag,
      attendanceDraft: this.attendanceDraft,
      templateTags: {
        ...this.globalTemplateTags,
        team_name: this.teamName,
      },
    };
  }

  get noAbsencesMsgConfig(): MessageConfig | undefined {
    if (this.settings.noAbsencesMsgConfig == undefined) return undefined;

    return {
      ...this.settings.noAbsencesMsgConfig,
      msgTemplateTag: this.msgTeamNameTag,
      attendanceDraft: this.attendanceDraft,
      templateTags: {
        ...this.globalTemplateTags,
        team_name: this.teamName,
      },
    };
  }

  get formSettings(): NamedFormSettings | undefined {
    return this.settings.formSettings;
  }

  static allPresentAnswer(formSettings: NamedFormSettings): string | undefined {
    const field = formSettings.fields.find((formField) => formField.key == "allPresent");
    return field?.options?.[0];
  }

  get msgTeamNameTag(): string {
    return this.bvr.msgTeamNameTag;
  }

  get teamName(): string {
    return this.team.name;
  }

  get attendanceDraftID(): string | undefined {
    return this.team.attendanceDraftID;
  }

  static hasBeenRecorded(attendanceDraft: Draft): boolean {
    return /\[x\]/.test(attendanceDraft.lines[3]);
  }

  static hasBeenSubmitted(attendanceDraft: Draft): boolean {
    return /\[x\]/.test(attendanceDraft.lines[4]);
  }

  static isBusList(attendanceDraft: Draft): boolean {
    return attendanceDraft.lines[2].includes(Attendance.busListMarker);
  }

  static isOpenDraft(attendanceDraft: Draft): boolean {
    return draft.uuid == attendanceDraft.uuid;
  }

  #wasSubmittedToday(attendanceDraft: Draft): boolean {
    const today = this.bvr.formatDateYMD(new Date());
    return Attendance.hasBeenSubmitted(attendanceDraft) && attendanceDraft.lines[2].includes(today);
  }

  get submitSuccess(): string {
    return this.displayMsgs.submitSuccess;
  }

  get submitFailure(): string {
    return this.displayMsgs.submitFailure;
  }

  get noOneAbsentMSG(): string {
    return this.displayMsgs.noOneAbsent;
  }

  get alreadySubmitted(): string {
    return this.displayMsgs.alreadySubmitted;
  }

  get globalTemplateTags(): CoachTags {
    return { ...this.bvr.globalTags, ...this.team.coachTags };
  }

  get noOneAbsent(): boolean {
    return this.names.length == 0;
  }

  loadDraft(draftID: string): Draft {
    if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");
    return DraftsRuntime.findDraft(draftID);
  }

  take(): boolean {
    const attendanceDraft = this.#loadAttendanceDraft();
    if (attendanceDraft == undefined) return false;

    const attendanceDraftReset = this.#resetAttendanceDraft(attendanceDraft);
    this.bvr.pinDraft(attendanceDraft);
    if (attendanceDraftReset) return false;

    if (Attendance.hasBeenSubmitted(attendanceDraft)) {
      this.bvr.ui.displayAppMessage("info", this.alreadySubmitted);
      return false;
    }
    if (!Attendance.isOpenDraft(attendanceDraft)) return false;

    const { menuSettings } = this.bvr.ui.settings("attendanceIsReady");
    if (Attendance.hasBeenRecorded(attendanceDraft) == false) {
      const takeNow = this.bvr.ui.buildMenu(menuSettings);
      if (takeNow.show() == false || takeNow.buttonPressed == "no") {
        return false;
      }
    }

    const regEx = /\[ \]/g;
    const lines = attendanceDraft.lines.slice(
      5,
      attendanceDraft.lines.length,
    );

    lines.forEach((line) => {
      if (line.match(regEx)) this.names.push(this.bvr.cleanUpName(line));
    });

    return true;
  }

  submit({ dryRun = false }: { dryRun?: boolean } = {}): void {
    const formSettings = this.formSettings;
    if (formSettings != undefined && this.#submitAttendanceForm(formSettings) == false) return;
    if (this.#sendAttendanceMessage({ dryRun }) == false) return;

    this.submitted({ dryRun });
  }

  #sendAttendanceMessage({ dryRun }: { dryRun: boolean }): boolean {
    const msgConfig = this.noOneAbsent
      ? this.noAbsencesMsgConfig
      : this.absencesMsgConfig;
    if (msgConfig == undefined || dryRun) return true;

    const messageName = this.noOneAbsent ? "noAbsences" : "absences";
    const built = meesageFactory(msgConfig, `${this.teamName}'s attendance message "${messageName}"`);
    if ("problem" in built) {
      this.bvr.ui.displayAppMessage("error", built.problem);
      return false;
    }

    const message = built.message;
    message.compose(this.names);

    if (message.send() == false) {
      this.bvr.ui.displayAppMessage("error", this.submitFailure);
      return false;
    }
    return true;
  }

  // **********************
  // Attendance form
  // **********************

  #submitAttendanceForm(formSettings: NamedFormSettings): boolean {
    const url = this.#attendanceFormURL(formSettings);
    if (url == undefined) return false;

    const unexcused = this.#pickUnexcused();
    if (unexcused == undefined) return false;

    this.#openAttendanceForm(formSettings, url, unexcused);
    return this.#confirmFormSubmitted();
  }

  #attendanceFormURL(formSettings: NamedFormSettings): string | undefined {
    const season = this.team.season;
    if (!season.ensureCurrentSeason()) return undefined;

    const url = season.ensureFormURL(formSettings.name);
    if (url == undefined) {
      const title = formSettings.title || formSettings.name;
      this.ui.displayAppMessage("info", `No ${title} link for this season, so attendance was not submitted.`);
    }
    return url;
  }

  #pickUnexcused(): string[] | undefined {
    if (this.noOneAbsent) return [];
    return this.#pickPlayers(this.names, "attendanceForm");
  }

  #openAttendanceForm(formSettings: NamedFormSettings, url: string, unexcused: string[]): void {
    const formData = {
      hcName: this.globalTemplateTags.hc_name,
      teamName: this.settings.formTeam,
      ...Attendance.absenceFormData(this.names, unexcused, Attendance.allPresentAnswer(formSettings)),
    };

    if (typeof GoogleForm == "undefined") require("modules/bvr/services/GoogleForm.js");
    const googleForm = new GoogleForm({
      settings: { ...formSettings, url, postData: false },
      formData,
    });
    googleForm.submit();
  }

  #confirmFormSubmitted(): boolean {
    const { submittedPrompt } = this.ui.settingsCopy("attendanceForm");
    if (this.ui.yesNoPrompt(submittedPrompt) == "yes") return true;

    this.ui.displayAppMessage("info", this.displayMsgs.formNotSubmitted);
    return false;
  }

  static absenceFormData(absentNames: string[], unexcusedNames: string[], allPresentAnswer: string | undefined): AbsenceAnswers {
    if (absentNames.length == 0) {
      return { allPresent: allPresentAnswer, excused: undefined, unexcused: undefined };
    }

    const isUnexcused = (name: string) => unexcusedNames.includes(name);
    const listed = (names: string[]) => (names.length > 0 ? names.join(", ") : undefined);
    return {
      allPresent: undefined,
      excused: listed(absentNames.filter((name) => !isUnexcused(name))),
      unexcused: listed(absentNames.filter(isUnexcused)),
    };
  }

  toggleBusList(): void {
    const attendanceDraft = this.#loadAttendanceDraft();
    if (attendanceDraft == undefined) return;
    if (this.#wasSubmittedToday(attendanceDraft) == false) {
      return this.ui.displayAppMessage("info", this.displayMsgs.busListNotReady);
    }

    const content = Attendance.flipBusList(attendanceDraft.content);

    editor.load(attendanceDraft);
    editor.setText(content);
    attendanceDraft.content = content;
    attendanceDraft.update();

    const message = Attendance.isBusList(attendanceDraft) ? this.displayMsgs.busListOn : this.displayMsgs.busListOff;
    this.ui.displayAppMessage("info", message);
  }

  static busListMarker = " · Bus home";

  static flipBusList(content: string): string {
    return `${content}`
      .split("\n")
      .map((line, index) => {
        if (index == 2) return Attendance.toggleBusListMarker(line);
        if (index < 5) return line;
        return Attendance.flipCheckbox(line);
      })
      .join("\n");
  }

  static toggleBusListMarker(dateLine: string): string {
    if (dateLine.includes(Attendance.busListMarker)) {
      return dateLine.replace(Attendance.busListMarker, "");
    }
    return dateLine.replace(/_$/, `${Attendance.busListMarker}_`);
  }

  static flipCheckbox(line: string): string {
    if (line.startsWith("- [x]")) return line.replace("- [x]", "- [ ]");
    if (line.startsWith("- [ ]")) return line.replace("- [ ]", "- [x]");
    return line;
  }

  clear(): void {
    const attendanceDraft = this.#loadAttendanceDraft();
    if (attendanceDraft == undefined) return;
    const content = Attendance.uncheckPlayers(attendanceDraft.content);

    editor.load(attendanceDraft);
    editor.setText(content);
    attendanceDraft.content = content;
    attendanceDraft.update();

    this.ui.displayAppMessage("info", this.displayMsgs.attendanceCleared);
  }

  static uncheckPlayers(content: string): string {
    return `${content}`
      .split("\n")
      .map((line, index) => (index < 5 ? line : line.replace(/^- \[x\]/, "- [ ]")))
      .join("\n");
  }

  copyPlayerNames(): void {
    const attendanceDraft = this.#loadAttendanceDraft();
    if (attendanceDraft == undefined) return;
    const names = Attendance.playerLines(attendanceDraft.content).map((line) => this.bvr.cleanUpName(line));

    const picked = this.#pickPlayers(names, "copyPlayerNames");
    if (picked == undefined) return;
    if (picked.length == 0) return this.ui.displayAppMessage("info", this.displayMsgs.noPlayersPicked);

    app.setClipboard(Attendance.nameList(picked));
    this.ui.displayAppMessage("success", `Copied ${picked.length} ${picked.length == 1 ? "name" : "names"}.`);
  }

  #pickPlayers(names: string[], uiSection: "attendanceForm" | "copyPlayerNames"): string[] | undefined {
    const { menuSettings, playerSelect } = this.ui.settingsCopy(uiSection);
    playerSelect.data.values = names;
    menuSettings.menuItems.push(playerSelect);

    const prompt = this.ui.buildMenu(menuSettings);
    if (prompt.show() == false) return undefined;
    return prompt.fieldValues[playerSelect.data.name] || [];
  }

  static playerLines(content: string): string[] {
    return `${content}`
      .split("\n")
      .slice(5)
      .filter((line) => /^- \[[ x]\]\s*\S/.test(line));
  }

  static nameList(names: string[]): string {
    return names.map((name) => `- ${name}`).join("\n");
  }

  #loadAttendanceDraft(): Draft | undefined {
    if (this.attendanceDraftID == undefined) {
      this.ui.displayErrorMessage("attendanceDraftID is undefined!", {
        class: "Attendance",
        function: "#loadAttendanceDraft()",
      });
      return undefined;
    }
    this.attendanceDraft = this.loadDraft(this.attendanceDraftID);
    return this.attendanceDraft;
  }

  submitted({ dryRun = false }: { dryRun?: boolean } = {}): void {
    const attendanceDraft = this.attendanceDraft;
    if (attendanceDraft == undefined) return;
    if (dryRun == false) this.#runAttendanceShortcut();
    const content = attendanceDraft.content
      .replace(/- \[ \] Recorded/g, "- [x] Recorded")
      .replace(/- \[ \] Submitted/g, "- [x] Submitted");

    editor.setText(content);
    attendanceDraft.content = content;
    attendanceDraft.update();
    this.bvr.unpinDraft(attendanceDraft);
    this.bvr.ui.displayAppMessage("success", this.submitSuccess);
    this.#queueLoadPracticePlan();
  }

  static completionActionName = "Shortcut: Attendance Taken";
  static loadPracticePlanActionName = "Load Practice Plan";

  #runAttendanceShortcut(): void {
    const shortcutDraft = new Draft();
    shortcutDraft.content = this.team.abbr;
    this.#queueAction(Attendance.completionActionName, shortcutDraft, "the Attendance Taken shortcut did not run");
  }

  #queueLoadPracticePlan(): void {
    const teamDraft = new Draft();
    teamDraft.addTag(this.team.defaultTag);
    this.#queueAction(Attendance.loadPracticePlanActionName, teamDraft, "the practice plan did not load");
  }

  #queueAction(actionName: string, actionDraft: Draft, consequence: string): void {
    const action = Action.find(actionName);
    if (action == undefined) {
      return this.bvr.ui.displayAppMessage("error", `No Drafts action named "${actionName}", so ${consequence}.`);
    }
    DraftsRuntime.queueFoundAction(action, actionDraft);
  }

  #resetAttendanceDraft(attendanceDraft: Draft): boolean {
    const today = this.bvr.formatDateYMD(new Date());
    if (Attendance.lastTaken(attendanceDraft.lines[2]) == today) return false;

    attendanceDraft.tasks.forEach((task) =>
      attendanceDraft.resetTask(task)
    );
    attendanceDraft.content = Attendance.withDate(attendanceDraft.content, today)
      .replace(Attendance.busListMarker, "");

    attendanceDraft.update();
    return true;
  }

  static datePattern = /\d{4}-\d{2}-\d{2}/;

  static lastTaken(dateLine: string): string | undefined {
    return Attendance.datePattern.exec(dateLine)?.[0];
  }

  static withDate(content: string, today: string): string {
    const lines = `${content}`.split("\n");
    return [...lines.slice(0, 2), ...Attendance.datedLines(lines[2] ?? "", today), ...lines.slice(3)].join("\n");
  }

  static datedLines(dateLine: string, today: string): string[] {
    const lastTaken = Attendance.lastTaken(dateLine);
    if (lastTaken != undefined) return [dateLine.replace(lastTaken, today)];
    if (Attendance.isDateLineLeftover(dateLine)) return [Attendance.dateLine(today)];
    return [Attendance.dateLine(today), dateLine];
  }

  static isDateLineLeftover(line: string): boolean {
    const trimmed = line.trim();
    return trimmed == "" || /^_?for(?![a-z])/i.test(trimmed);
  }

  static dateLine(today: string): string {
    return `_For: ${today}_`;
  }
}
