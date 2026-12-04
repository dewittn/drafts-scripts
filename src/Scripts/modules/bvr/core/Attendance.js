class Attendance {
  /** @type {BVR} */
  #bvr;
  /** @type {Team} */
  #team;
  #settings;
  #displayMsgs;
  /** @type {BVRDependencies} */
  #dependencies;

  /**
   * @param {BVRDependencies} [dependencies]
   */
  constructor(dependencies) {
    this.#dependencies = dependencies;

    if (dependencies != undefined) {
      this.#bvr = dependencies.bvr;
      this.#team = dependencies.team;
    }

    this.names = [];
  }

  get bvr() {
    if (!this.#bvr && this.#dependencies == undefined) {
      if (typeof BVR == "undefined") require("modules/bvr/core/BVR.js");
      this.#bvr = new BVR();
    }
    return this.#bvr;
  }

  get team() {
    if (!this.#team && this.#dependencies == undefined) {
      if (typeof Team == "undefined") require("modules/bvr/core/Team.js");
      this.#team = new Team();
    }
    return this.#team;
  }

  get settings() {
    if (!this.#settings) {
      this.#settings = this.team.attendanceSettings;
    }
    return this.#settings;
  }

  get displayMsgs() {
    if (!this.#displayMsgs) {
      this.#displayMsgs = this.bvr.ui.settings("displayMsgs");
    }
    return this.#displayMsgs;
  }

  get ui() {
    return this.bvr.ui;
  }

  get absencesMsgConfig() {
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

  get noAbsencesMsgConfig() {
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

  get formSettings() {
    return this.settings.formSettings;
  }

  get allPresentAnswer() {
    const field = this.formSettings.fields.find((formField) => formField.key == "allPresent");
    return field?.options?.[0];
  }

  get msgTeamNameTag() {
    return this.bvr.msgTeamNameTag;
  }

  get teamName() {
    return this.team.name;
  }

  get attendanceDraftID() {
    return this.team.attendanceDraftID;
  }

  get hasBeenRecorded() {
    return /\[x\]/.test(this.attendanceDraft.lines[3]);
  }

  get hasBeenSubmitted() {
    return /\[x\]/.test(this.attendanceDraft.lines[4]);
  }

  get wasSubmittedToday() {
    const today = this.bvr.formatDateYMD(new Date());
    return this.hasBeenSubmitted && this.attendanceDraft.lines[2].includes(today);
  }

  get isBusList() {
    return this.attendanceDraft.lines[2].includes(Attendance.busListMarker);
  }

  get attendanceDraftIsLoaded() {
    return draft.uuid == this.attendanceDraft.uuid;
  }

  get submitSuccess() {
    return this.displayMsgs.submitSuccess;
  }

  get submitFailure() {
    return this.displayMsgs.submitFailure;
  }

  get noOneAbsentMSG() {
    return this.displayMsgs.noOneAbsent;
  }

  get alreadySubmitted() {
    return this.displayMsgs.alreadySubmitted;
  }

  get globalTemplateTags() {
    return { ...this.bvr.globalTags, ...this.team.coachTags };
  }

  get noOneAbsent() {
    return this.names.length == 0;
  }

  loadDraft() {
    if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");
    return DraftsRuntime.findDraft(this.attendanceDraftID);
  }

  take() {
    this.#loadAttendanceDraft();

    const attendanceDraftReset = this.#resetAttendanceDraft();
    this.bvr.pinDraft(this.attendanceDraft);
    if (attendanceDraftReset) return false;

    if (this.hasBeenSubmitted) {
      this.bvr.ui.displayAppMessage("info", this.alreadySubmitted);
      return false;
    }
    if (!this.attendanceDraftIsLoaded) return false;

    const { menuSettings } = this.bvr.ui.settings("attendanceIsReady");
    if (this.hasBeenRecorded == false) {
      const takeNow = this.bvr.ui.buildMenu(menuSettings);
      if (takeNow.show() == false || takeNow.buttonPressed == "no") {
        return false;
      }
    }

    const regEx = /\[ \]/g;
    const lines = this.attendanceDraft.lines.slice(
      5,
      this.attendanceDraft.lines.length,
    );

    lines.forEach((line) => {
      if (line.match(regEx)) this.names.push(this.bvr.cleanUpName(line));
    });

    return true;
  }

  submit({ dryRun = false } = {}) {
    if (this.formSettings != undefined && this.#submitAttendanceForm() == false) return;
    if (this.#sendAttendanceMessage({ dryRun }) == false) return;

    this.submitted({ dryRun });
  }

  #sendAttendanceMessage({ dryRun }) {
    const msgConfig = this.noOneAbsent
      ? this.noAbsencesMsgConfig
      : this.absencesMsgConfig;
    if (msgConfig == undefined || dryRun) return true;

    const message = meesageFactory(msgConfig);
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

  #submitAttendanceForm() {
    const url = this.#attendanceFormURL();
    if (url == undefined) return false;

    const unexcused = this.#pickUnexcused();
    if (unexcused == undefined) return false;

    this.#openAttendanceForm(url, unexcused);
    return this.#confirmFormSubmitted();
  }

  #attendanceFormURL() {
    const season = this.team.season;
    if (!season.ensureCurrentSeason()) return undefined;

    const url = season.ensureFormURL(this.formSettings.name);
    if (url == undefined) {
      const title = this.formSettings.title || this.formSettings.name;
      this.ui.displayAppMessage("info", `No ${title} link for this season, so attendance was not submitted.`);
    }
    return url;
  }

  #pickUnexcused() {
    if (this.noOneAbsent) return [];
    return this.#pickPlayers(this.names, "attendanceForm");
  }

  #openAttendanceForm(url, unexcused) {
    const formData = {
      hcName: this.globalTemplateTags.hc_name,
      teamName: this.settings.formTeam,
      ...Attendance.absenceFormData(this.names, unexcused, this.allPresentAnswer),
    };

    if (typeof GoogleForm == "undefined") require("modules/bvr/services/GoogleForm.js");
    const googleForm = new GoogleForm({
      settings: { ...this.formSettings, url, postData: false },
      formData,
    });
    googleForm.submit();
  }

  #confirmFormSubmitted() {
    const { submittedPrompt } = this.ui.settingsCopy("attendanceForm");
    if (this.ui.yesNoPrompt(submittedPrompt) == "yes") return true;

    this.ui.displayAppMessage("info", this.displayMsgs.formNotSubmitted);
    return false;
  }

  static absenceFormData(absentNames, unexcusedNames, allPresentAnswer) {
    if (absentNames.length == 0) {
      return { allPresent: allPresentAnswer, excused: undefined, unexcused: undefined };
    }

    const isUnexcused = (name) => unexcusedNames.includes(name);
    const listed = (names) => (names.length > 0 ? names.join(", ") : undefined);
    return {
      allPresent: undefined,
      excused: listed(absentNames.filter((name) => !isUnexcused(name))),
      unexcused: listed(absentNames.filter(isUnexcused)),
    };
  }

  toggleBusList() {
    this.#loadAttendanceDraft();
    if (this.wasSubmittedToday == false) {
      return this.ui.displayAppMessage("info", this.displayMsgs.busListNotReady);
    }

    const content = Attendance.flipBusList(this.attendanceDraft.content);

    editor.load(this.attendanceDraft);
    editor.setText(content);
    this.attendanceDraft.content = content;
    this.attendanceDraft.update();

    const message = this.isBusList ? this.displayMsgs.busListOn : this.displayMsgs.busListOff;
    this.ui.displayAppMessage("info", message);
  }

  static busListMarker = " · Bus home";

  static flipBusList(content) {
    return `${content}`
      .split("\n")
      .map((line, index) => {
        if (index == 2) return Attendance.toggleBusListMarker(line);
        if (index < 5) return line;
        return Attendance.flipCheckbox(line);
      })
      .join("\n");
  }

  static toggleBusListMarker(dateLine) {
    if (dateLine.includes(Attendance.busListMarker)) {
      return dateLine.replace(Attendance.busListMarker, "");
    }
    return dateLine.replace(/_$/, `${Attendance.busListMarker}_`);
  }

  static flipCheckbox(line) {
    if (line.startsWith("- [x]")) return line.replace("- [x]", "- [ ]");
    if (line.startsWith("- [ ]")) return line.replace("- [ ]", "- [x]");
    return line;
  }

  clear() {
    this.#loadAttendanceDraft();
    const content = Attendance.uncheckPlayers(this.attendanceDraft.content);

    editor.load(this.attendanceDraft);
    editor.setText(content);
    this.attendanceDraft.content = content;
    this.attendanceDraft.update();

    this.ui.displayAppMessage("info", this.displayMsgs.attendanceCleared);
  }

  static uncheckPlayers(content) {
    return `${content}`
      .split("\n")
      .map((line, index) => (index < 5 ? line : line.replace(/^- \[x\]/, "- [ ]")))
      .join("\n");
  }

  copyPlayerNames() {
    this.#loadAttendanceDraft();
    const names = Attendance.playerLines(this.attendanceDraft.content).map((line) => this.bvr.cleanUpName(line));

    const picked = this.#pickPlayers(names, "copyPlayerNames");
    if (picked == undefined) return;
    if (picked.length == 0) return this.ui.displayAppMessage("info", this.displayMsgs.noPlayersPicked);

    app.setClipboard(Attendance.nameList(picked));
    this.ui.displayAppMessage("success", `Copied ${picked.length} ${picked.length == 1 ? "name" : "names"}.`);
  }

  #pickPlayers(names, uiSection) {
    const { menuSettings, playerSelect } = this.ui.settingsCopy(uiSection);
    playerSelect.data.values = names;
    menuSettings.menuItems.push(playerSelect);

    const prompt = this.ui.buildMenu(menuSettings);
    if (prompt.show() == false) return undefined;
    return prompt.fieldValues[playerSelect.data.name] || [];
  }

  static playerLines(content) {
    return `${content}`
      .split("\n")
      .slice(5)
      .filter((line) => /^- \[[ x]\]\s*\S/.test(line));
  }

  static nameList(names) {
    return names.map((name) => `- ${name}`).join("\n");
  }

  #loadAttendanceDraft() {
    if (this.attendanceDraftID == undefined) {
      return this.ui.displayErrorMessage("attendanceDraftID is undefined!", {
        class: "Attendance",
        function: "#loadAttendanceDraft()",
      });
    }
    this.attendanceDraft = this.loadDraft();
  }

  submitted({ dryRun = false } = {}) {
    if (dryRun == false) this.#runAttendanceShortcut();
    const content = this.attendanceDraft.content
      .replace(/- \[ \] Recorded/g, "- [x] Recorded")
      .replace(/- \[ \] Submitted/g, "- [x] Submitted");

    editor.setText(content);
    this.attendanceDraft.content = content;
    this.attendanceDraft.update();
    this.bvr.unpinDraft(this.attendanceDraft);
    this.bvr.ui.displayAppMessage("success", this.submitSuccess);
    this.#queueLoadPracticePlan();
  }

  static completionActionName = "Shortcut: Attendance Taken";
  static loadPracticePlanActionName = "Load Practice Plan";

  #runAttendanceShortcut() {
    const shortcutDraft = new Draft();
    shortcutDraft.content = this.team.abbr;
    this.#queueAction(Attendance.completionActionName, shortcutDraft, "the Attendance Taken shortcut did not run");
  }

  #queueLoadPracticePlan() {
    const teamDraft = new Draft();
    teamDraft.addTag(this.team.defaultTag);
    this.#queueAction(Attendance.loadPracticePlanActionName, teamDraft, "the practice plan did not load");
  }

  #queueAction(actionName, actionDraft, consequence) {
    const action = Action.find(actionName);
    if (action == undefined) {
      return this.bvr.ui.displayAppMessage("error", `No Drafts action named "${actionName}", so ${consequence}.`);
    }
    DraftsRuntime.queueFoundAction(action, actionDraft);
  }

  #resetAttendanceDraft() {
    const dateMatch = /\d{4}-\d{2}-\d{2}/;
    const dateField = this.attendanceDraft.lines[2];
    const lastTaken = dateMatch.exec(dateField)?.[0];
    const today = this.bvr.formatDateYMD(new Date());

    if (lastTaken != today) {
      this.attendanceDraft.tasks.forEach((task) =>
        this.attendanceDraft.resetTask(task)
      );
      this.attendanceDraft.content = this.attendanceDraft.content
        .replace(lastTaken, today)
        .replace(Attendance.busListMarker, "");

      this.attendanceDraft.update();
      return true;
    }

    return false;
  }
}
