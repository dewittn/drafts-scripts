if (typeof ServiceContainer == "undefined") require("shared/core/ServiceContainer.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class Team {
  #bvr;
  #weekID;
  #ppData;
  #settings;
  #teamData;
  #tmplSettings;
  #services;
  #attendance;
  #season;
  #config;

  constructor(teamID = "", { allTeams = false, alwaysAsk = false } = {}) {
    this.#services = ServiceContainer.getInstance();

    if (!this.#services.has('bvr')) {
      this.#services.register('bvr', () => {
        if (typeof BVR == "undefined") require("modules/bvr/core/BVR.js");
        return new BVR();
      }, true);
    }

    this.#teamData = this.#getTeamData(teamID, { allTeams, alwaysAsk });
  }

  get bvr() {
    if (!this.#bvr) {
      this.#bvr = this.#services.get('bvr');
    }
    return this.#bvr;
  }

  get settings() {
    if (!this.#settings) {
      if (typeof Settings == "undefined") require("modules/cp/filesystems/CloudFS.js");
      this.#settings = new Settings(this.bvr.teamSettingsFile);
    }
    return this.#settings;
  }

  get tmplSettings() {
    if (!this.#tmplSettings) {
      this.#tmplSettings = this.config.templateSettings;
    }
    return this.#tmplSettings;
  }

  get config() {
    if (!this.#config) {
      if (this.#teamData.level == undefined) {
        throw new Error(`teams.yaml: ${this.id} has no level (ms or us)`);
      }
      this.#config = new TeamConfig({
        team: this.#teamData,
        level: this.bvr.levelSettings(this.#teamData.level),
        forms: this.bvr.forms,
        staff: this.bvr.staff,
        attendanceOffice: this.bvr.attendanceOffice,
        headCoach: this.bvr.settings.headCoach,
        templateExists: (file) => new CloudFS(Template.basePath).exists(file),
      });
    }
    return this.#config;
  }

  get attendance() {
    if (!this.#attendance) {
      if (typeof Attendance == "undefined") require("modules/bvr/core/Attendance.js");
      this.#attendance = new Attendance(this.dependencies);
    }
    return this.#attendance;
  }

  set attendance(value) {
    this.#attendance = value;
  }

  get season() {
    if (!this.#season) {
      if (typeof Season == "undefined") require("modules/bvr/core/Season.js");
      this.#season = new Season(this.dependencies);
    }
    return this.#season;
  }

  set season(value) {
    this.#season = value;
  }

  // **********************
  // Getter/Setter
  // **********************

  get ui() {
    return this.bvr.ui;
  }

  get dependencies() {
    return { bvr: this.bvr, team: this, tmplSettings: this.tmplSettings };
  }

  get teamsData() {
    return this.settings.teamsData;
  }

  get id() {
    return this.#teamData.id;
  }

  get abbr() {
    return this.#teamData.abbr;
  }

  get plays() {
    return this.#teamData.sport;
  }

  get name() {
    return this.#teamData.name;
  }

  get msgConfig() {
    return this.#teamData.msgConfig;
  }

  get attendanceDraftID() {
    const seasonDraft = this.season.currentSeasonData?.attendanceDraftID;
    return seasonDraft ? seasonDraft : this.#teamData.attendanceDraftID;
  }

  get tags() {
    return this.#teamData.defualtTags;
  }

  get startDate() {
    return this.#teamData.startDate;
  }

  get seasonName() {
    return this.#teamData.season;
  }

  get calendar() {
    return this.#teamData.calendar;
  }

  get reportTmplSettings() {
    return this.#teamData.gameReport;
  }

  get teamTemplateTags() {
    return this.#seasonConfig.teamTemplateTags;
  }

  get coachTags() {
    return this.#seasonConfig.coachTags;
  }

  get coaches() {
    return this.#seasonConfig.coaches;
  }

  get defaultCoaches() {
    return this.config.defaultCoaches;
  }

  get gameReportSettings() {
    return this.#seasonConfig.gameReportSettings;
  }

  get attendanceSettings() {
    return this.#seasonConfig.attendanceSettings;
  }

  get #seasonConfig() {
    return this.config.withSeason(this.season.currentSeasonData);
  }

  get defaultRecipients() {
    return this.config.defaultRecipients;
  }

  get formNames() {
    return this.config.formNames;
  }

  form(name) {
    return this.config.form(name);
  }

  get defaultTag() {
    return this.#teamData.defaultTag;
  }

  get welcomeLetterData() {
    return this.tmplSettings.welcomeLetter;
  }

  get coachNames() {
    const { head, assistants } = this.coaches;
    const initials = [head, ...assistants];
    return initials.filter((person) => person != undefined).map((person) => this.bvr.staff.coachName(person));
  }

  get weeklyScheduleSettings() {
    return this.config.weeklySchedule;
  }

  get defaultDraftTags() {
    return [this.defaultTag];
  }

  get globalTemplateTags() {
    return this.#bvr.globalTags;
  }

  get gblTmplSettings() {
    return {
      teamName: this.name,
      teamAbbr: this.abbr,
      teamLevel: this.#teamData.level,
      defaultDraftTags: this.defaultDraftTags,
      globalTemplateTags: this.globalTemplateTags,
      teamTemplateTags: this.teamTemplateTags,
      currentSeasonID: this.season.currentSeasonID,
      currentSeasonLabel: this.season.currentSeasonLabel,
    };
  }

  // **********************
  // Public Functions
  // **********************

  createWelcomeLetter() {
    if (this.welcomeLetterData == undefined) return;

    const tmplSettings = this.welcomeLetterData;
    const welcomeLetterSettings = new TmplSettings(
      this.gblTmplSettings,
      tmplSettings,
    );
    const welcomeLetter = new Template(welcomeLetterSettings);
    welcomeLetter.archive().save().activate();
  }

  createWeeklySchedule(date) {
    if (typeof WeeklySchedule == "undefined") require("modules/bvr/core/WeeklySchedule.js");
    const weeklySchedule = new WeeklySchedule(this.dependencies);
    weeklySchedule.create(date);
  }

  emailTeam() {
    if (typeof TeamEmail == "undefined") require("modules/bvr/core/TeamEmail.js");
    new TeamEmail(this.dependencies).create();
  }

  cancelGame() {
    if (typeof GameCancellation == "undefined") require("modules/bvr/core/GameCancellation.js");
    new GameCancellation(this.dependencies).create();
  }

  createPracticePlan(options) {
    const practicePlan = new PracticePlan(this.dependencies);
    practicePlan.create(options);
  }

  loadPracticePlan() {
    const practicePlan = new PracticePlan(this.dependencies);
    practicePlan.load();
  }

  deletePracticePlan() {
    const practicePlan = new PracticePlan(this.dependencies);
    practicePlan.delete();
  }

  takeAttendance() {
    return this.attendance.take();
  }

  submitAttendance(options) {
    this.attendance.submit(options);
  }

  toggleBusList() {
    this.attendance.toggleBusList();
  }

  copyPlayerNames() {
    this.attendance.copyPlayerNames();
  }

  clearAttendance() {
    this.attendance.clear();
  }

  gameRecordResult() {
    const game = new Game(this.dependencies);
    game.recordResult();
    game.generateReport();
  }

  submitGameReport() {
    const game = new Game(this.dependencies);
    game.submitReport();
  }

  editGame() {
    if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
    const game = new Game(this.dependencies);
    game.editGame();
  }

  createGameDayTasks() {
    if (this.tmplSettings?.thingsProject == undefined) {
      return this.ui.displayAppMessage("info", "No game day tasks found.");
    }

    if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
    const game = new Game(this.dependencies);
    game.recordDate();
    game.recordOpponent();
    game.recordLocation();

    this.#queueThingsProject(game.generateTmplSettings("thingsProject"));
  }

  createEndOfSeasonTasks() {
    if (typeof TmplSettings == "undefined") require("modules/bvr/utils/TmplSettings.js");
    this.#queueThingsProject(new TmplSettings(this.gblTmplSettings, this.tmplSettings.endOfSeasonProject));
  }

  archiveNotes() {
    const teamNotes = Draft.query("", "archive", this.defaultDraftTags);
    if (teamNotes == undefined || teamNotes.length == 0) {
      return this.ui.displayAppMessage("info", "No team drafts were found!");
    }
    teamNotes.every((note) => this.#processNote(note));
  }

  startNewSeason() {
    this.season.startNewSeason();
  }

  editSeason() {
    this.season.editCurrentSeason();
  }

  insertPlayerName() {
    const { menuSettings, pickerData } = this.bvr.ui.settings(
      "insertPlayerName",
    );
    this.attendanceDraft = Draft.find(this.attendanceDraftID);

    const names = this.attendanceDraft.tasks
      .map((task) => this.bvr.cleanUpName(task.line))
      .slice(2);

    pickerData.columns = [names];
    menuSettings.menuItems.push({
      type: "picker",
      data: pickerData,
    });

    const playerPrompt = this.bvr.ui.buildMenu(menuSettings);
    if (playerPrompt.show() == false) return editor.activate();

    const pickerValue = playerPrompt.fieldValues[pickerData.name][0];
    const playerName = names[pickerValue];

    this.#insertTextPosAtEnd(`${playerName} `);
  }

  updateRoster() {
    if (!this.season.ensureCurrentSeason()) return;

    const attendanceDraft = Draft.find(this.attendanceDraftID);
    if (attendanceDraft == undefined) {
      return this.ui.displayAppMessage("error", `${this.name} has no roster draft.`);
    }

    const title = Team.rosterTitle(this.abbr, this.season.currentSeasonLabel);
    const updatedContent = Team.promoteRoster(attendanceDraft.content, title);
    if (updatedContent == undefined) {
      return this.ui.displayAppMessage("info", "Roster has already been updated!");
    }

    const { menuSettings } = this.bvr.ui.settings("updateRoster");
    menuSettings.menuItems.push({
      type: "label",
      data: {
        name: "content",
        label: updatedContent,
        options: {
          textSize: "body",
        },
      },
    });
    const rosterPrompt = this.ui.buildMenu(menuSettings);
    if (rosterPrompt.show() == false) return;

    if (rosterPrompt.buttonPressed == "yes") {
      attendanceDraft.content = updatedContent;
      attendanceDraft.update();
      editor.load(attendanceDraft);
    }
  }

  static rosterTitle(abbr, seasonLabel) {
    return `# Attendance: ${abbr} ${seasonLabel}`;
  }

  static promoteRoster(content, title) {
    const [firstLine, ...rest] = `${content}`.split("\n");
    if (firstLine.trim() == title) return undefined;

    const promoted = rest.map((line) => line.replace(/\((\d+)\)/, (match, grade) => `(${Number(grade) + 1})`));
    return [title, ...promoted].join("\n");
  }

  // **********************
  // Private Functions
  // **********************

  #queueThingsProject(tmplSettings) {
    if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
    const projectTemplate = new Template(tmplSettings);
    DraftsRuntime.queueAction("Things Parser", projectTemplate.draft);
  }

  #processNote(workingDraft) {
    const { menuSettings, tempMessage } = this.bvr.ui.settings("notePrompt");
    menuSettings.menuMessage = `${tempMessage}\n\n${workingDraft.displayTitle}`;

    const notePrompt = this.bvr.ui.buildMenu(menuSettings);

    if (notePrompt.show() == false) return false;
    if (notePrompt.buttonPressed == "leave") return true;

    if (typeof BearSender == "undefined") require("modules/nr/BearSender.js");
    return new BearSender().sendAndStay("bear-note.md", workingDraft);
  }

  #getTeamData(teamID, pickerOptions) {
    const teamData = this.#getTeamDataFromTag();
    if (teamData != undefined) return teamData;

    const id = teamID == "" ? this.#chooseTeamID(pickerOptions) : teamID;
    return this.teamsData.filter((team) => team.id == id)[0];
  }

  #getTeamDataFromTag() {
    return this.teamsData.filter((team) => draft.hasTag(team.defaultTag))[0];
  }

  #chooseTeamID({ allTeams, alwaysAsk }) {
    if (allTeams) return this.#getTeamIDFromPrompt(this.teamsData);

    const activeTeams = this.#activeTeams();
    if (activeTeams.length == 0) return this.#getTeamIDFromPrompt(this.teamsData, { noneActive: true });
    if (activeTeams.length > 1 || alwaysAsk) return this.#getTeamIDFromPrompt(activeTeams);

    const [onlyTeam] = activeTeams;
    this.bvr.ui.displayAppMessage("info", `Using ${onlyTeam.name}.`);
    return onlyTeam.id;
  }

  #activeTeams() {
    if (typeof TeamFileStore == "undefined") require("modules/bvr/storage/TeamFileStore.js");
    const today = this.bvr.formatDateYMD(new Date());
    return TeamFileStore.activeTeams(this.teamsData, (id) => this.bvr.teamFilePath(id), today).map(({ team }) => team);
  }

  #getTeamIDFromPrompt(teams, { noneActive = false } = {}) {
    const { menuSettings, noneActiveMessage } = this.bvr.ui.settings("getTeamIDFromPrompt");
    if (noneActive) menuSettings.menuMessage = noneActiveMessage;
    teams.forEach((team) =>
      menuSettings.menuItems.push({
        type: "button",
        data: { name: team.name, value: team.id },
      })
    );
    const selectMenu = this.bvr.ui.buildMenu(menuSettings);

    selectMenu.show();
    return selectMenu.buttonPressed;
  }

  #insertTextPosAtEnd(text) {
    editor.setSelectedText(text);
    editor.setSelectedRange(
      editor.getSelectedRange()[0] + editor.getSelectedRange()[1],
      0,
    );
    editor.activate();
  }
}
