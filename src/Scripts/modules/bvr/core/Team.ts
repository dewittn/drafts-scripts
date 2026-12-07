if (typeof ServiceContainer == "undefined") require("shared/core/ServiceContainer.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class Team {
  #bvr: BVR | undefined;
  #weekID: unknown;
  #ppData: unknown;
  #settings: TeamsSettingsFile | undefined;
  #teamData: TeamData;
  #tmplSettings: TeamTemplateSettings | undefined;
  #services: ServiceContainer;
  #attendance: Attendance | undefined;
  #season: Season | undefined;
  #config: TeamConfig | undefined;
  declare attendanceDraft: Draft | undefined;

  constructor(teamID: string = "", { allTeams = false, alwaysAsk = false }: TeamPickerOptions = {}) {
    this.#services = ServiceContainer.getInstance();

    if (!this.#services.has('bvr')) {
      this.#services.register('bvr', (): BVR => {
        if (typeof BVR == "undefined") require("modules/bvr/core/BVR.js");
        return new BVR();
      });
    }

    this.#teamData = this.#getTeamData(teamID, { allTeams, alwaysAsk });
  }

  get bvr(): BVR {
    if (!this.#bvr) {
      this.#bvr = this.#services.get('bvr');
    }
    return this.#bvr;
  }

  get settings(): TeamsSettingsFile {
    if (!this.#settings) {
      if (typeof Settings == "undefined") require("modules/cp/filesystems/CloudFS.js");
      this.#settings = new Settings(this.bvr.teamSettingsFile) as TeamsSettingsFile;
    }
    return this.#settings;
  }

  get tmplSettings(): TeamTemplateSettings {
    if (!this.#tmplSettings) {
      this.#tmplSettings = this.config.templateSettings;
    }
    return this.#tmplSettings;
  }

  get config(): TeamConfig {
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
        templateExists: (file: string) => new CloudFS(Template.basePath).exists(file),
      });
    }
    return this.#config;
  }

  get attendance(): Attendance {
    if (!this.#attendance) {
      if (typeof Attendance == "undefined") require("modules/bvr/core/Attendance.js");
      this.#attendance = new Attendance(this.dependencies);
    }
    return this.#attendance;
  }

  set attendance(value: Attendance) {
    this.#attendance = value;
  }

  get season(): Season {
    if (!this.#season) {
      if (typeof Season == "undefined") require("modules/bvr/core/Season.js");
      this.#season = new Season(this.dependencies);
    }
    return this.#season;
  }

  set season(value: Season) {
    this.#season = value;
  }

  // **********************
  // Getter/Setter
  // **********************

  get ui(): UIService<BVRUISections> {
    return this.bvr.ui;
  }

  get dependencies(): BVRDependencies {
    return { bvr: this.bvr, team: this, tmplSettings: this.tmplSettings };
  }

  get teamsData(): TeamData[] {
    return this.settings.teamsData;
  }

  get id(): string {
    return this.#teamData.id;
  }

  get abbr(): string {
    return this.#teamData.abbr;
  }

  get plays(): string {
    return this.#teamData.sport;
  }

  get name(): string {
    return this.#teamData.name;
  }

  get attendanceDraftID(): string | undefined {
    const seasonDraft = this.season.currentSeasonData?.attendanceDraftID;
    return seasonDraft ? seasonDraft : this.#teamData.attendanceDraftID;
  }

  get startDate(): string | undefined {
    return this.#teamData.startDate;
  }

  get seasonName(): SeasonOfYear {
    return this.#teamData.season;
  }

  get calendar(): string {
    return this.#teamData.calendar;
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

  form(name: string): ReturnType<TeamConfig["form"]> {
    return this.config.form(name);
  }

  get defaultTag(): string {
    return this.#teamData.defaultTag;
  }

  get welcomeLetterData() {
    return this.tmplSettings.welcomeLetter;
  }

  get coachNames(): string[] {
    const { head, assistants } = this.coaches;
    const initials = [head, ...assistants];
    return initials.filter((person) => person != undefined).map((person) => this.bvr.staff.coachName(person));
  }

  get weeklyScheduleSettings() {
    return this.config.weeklySchedule;
  }

  get defaultDraftTags(): string[] {
    return [this.defaultTag];
  }

  get globalTemplateTags(): TemplateTags {
    return this.bvr.globalTags;
  }

  get gblTmplSettings(): GlobalTemplateSettings {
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

  createWelcomeLetter(): void {
    if (this.welcomeLetterData == undefined) {
      return this.ui.displayAppMessage("info", `${this.name} has no welcome letter.`);
    }

    if (typeof TeamEmail == "undefined") require("modules/bvr/core/TeamEmail.js");
    const addresses = new TeamEmail(this.dependencies).addresses();
    if (addresses == undefined) return;

    const settings = new TmplSettings(this.gblTmplSettings, this.welcomeLetterData);
    const templateTags = { ...settings.templateTags, ...TeamEmail.addressTags(addresses) };
    const welcomeLetter = new Template({ ...settings, templateTags });
    welcomeLetter.archive().save().activate();
  }

  createWeeklySchedule(date?: Date): void {
    if (typeof WeeklySchedule == "undefined") require("modules/bvr/core/WeeklySchedule.js");
    const weeklySchedule = new WeeklySchedule(this.dependencies);
    weeklySchedule.create(date);
  }

  emailTeam(): void {
    if (typeof TeamEmail == "undefined") require("modules/bvr/core/TeamEmail.js");
    new TeamEmail(this.dependencies).create();
  }

  cancelGame(): void {
    if (typeof GameCancellation == "undefined") require("modules/bvr/core/GameCancellation.js");
    new GameCancellation(this.dependencies).create();
  }

  createPracticePlan(options?: Parameters<PracticePlan["create"]>[0]): void {
    const practicePlan = new PracticePlan(this.dependencies);
    practicePlan.create(options);
  }

  loadPracticePlan(): void {
    const practicePlan = new PracticePlan(this.dependencies);
    practicePlan.load();
  }

  deletePracticePlan(): void {
    const practicePlan = new PracticePlan(this.dependencies);
    practicePlan.delete();
  }

  takeAttendance(): ReturnType<Attendance["take"]> {
    return this.attendance.take();
  }

  submitAttendance(options?: Parameters<Attendance["submit"]>[0]): void {
    this.attendance.submit(options);
  }

  toggleBusList(): void {
    this.attendance.toggleBusList();
  }

  copyPlayerNames(): void {
    this.attendance.copyPlayerNames();
  }

  clearAttendance(): void {
    this.attendance.clear();
  }

  gameRecordResult(): void {
    const game = new Game(this.dependencies);
    game.recordResult();
    game.generateReport();
  }

  submitGameReport({ test = false }: GameReportOptions = {}): void {
    if (test) return this.#submitTestGameReport();
    const game = new Game(this.dependencies);
    game.submitReport();
  }

  editGame(): void {
    if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
    const game = new Game(this.dependencies);
    game.editGame();
  }

  createGameDayTasks(): void {
    if (this.tmplSettings?.thingsProject == undefined) {
      return this.ui.displayAppMessage("info", "No game day tasks found.");
    }

    if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
    const game = new Game(this.dependencies);
    const steps = [() => game.recordDate(), () => game.recordOpponent(), () => game.recordLocation()];
    if (!steps.every((step) => step())) return;

    this.#queueThingsProject(game.generateTmplSettings("thingsProject"));
  }

  createEndOfSeasonTasks(): void {
    if (typeof TmplSettings == "undefined") require("modules/bvr/utils/TmplSettings.js");
    this.#queueThingsProject(new TmplSettings(this.gblTmplSettings, this.tmplSettings.endOfSeasonProject));
  }

  archiveNotes(): void {
    const teamNotes = Draft.query("", "archive", this.defaultDraftTags);
    if (teamNotes == undefined || teamNotes.length == 0) {
      return this.ui.displayAppMessage("info", "No team drafts were found!");
    }
    teamNotes.every((note) => this.#processNote(note));
  }

  startNewSeason(options?: Parameters<Season["startNewSeason"]>[0]): void {
    this.season.startNewSeason(options);
  }

  editSeason(): void {
    this.season.editCurrentSeason();
  }

  insertPlayerName(): void {
    const { menuSettings, pickerData } = this.bvr.ui.settingsCopy("insertPlayerName");
    this.attendanceDraft = this.findRosterDraft();
    if (this.attendanceDraft == undefined) return;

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

  updateRoster(): void {
    if (!this.season.ensureCurrentSeason()) return;
    const seasonLabel = this.season.currentSeasonLabel;
    if (seasonLabel == undefined) return;

    const attendanceDraft = this.findRosterDraft();
    if (attendanceDraft == undefined) return;

    const title = Team.rosterTitle(this.abbr, seasonLabel);
    const updatedContent = Team.promoteRoster(attendanceDraft.content, title);
    if (updatedContent == undefined) {
      return this.ui.displayAppMessage("info", "Roster has already been updated!");
    }

    const { menuSettings } = this.bvr.ui.settingsCopy("updateRoster");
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

  static rosterTitle(abbr: string, seasonLabel: string): string {
    return `# Attendance: ${abbr} ${seasonLabel}`;
  }

  static promoteRoster(content: string, title: string): string | undefined {
    const [firstLine, ...rest] = `${content}`.split("\n");
    if (firstLine.trim() == title) return undefined;

    const promoted = rest.map((line) => line.replace(/\((\d+)\)/, (match, grade) => `(${Number(grade) + 1})`));
    return [title, ...promoted].join("\n");
  }

  findRosterDraft(): Draft | undefined {
    const rosterID = this.attendanceDraftID;
    if (rosterID == undefined) return this.#rosterDraftProblem(`${this.name} has no roster draft. Run Start New Season first.`);

    const roster = DraftsRuntime.findDraft(rosterID);
    if (roster == undefined) {
      return this.#rosterDraftProblem(`${this.name}'s roster draft is not on this device. Wait for Drafts to sync, or start a new roster draft in Edit Season.`);
    }
    if (roster.isTrashed) Team.#restoreToArchive(roster);
    return roster;
  }

  // **********************
  // Private Functions
  // **********************

  static #restoreToArchive(trashed: Draft): void {
    trashed.isArchived = true;
    trashed.update();
  }

  #rosterDraftProblem(message: string): undefined {
    this.ui.displayErrorMessage(message, { team: this.id, rosterDraftID: this.attendanceDraftID });
    return undefined;
  }

  #submitTestGameReport(): void {
    if (typeof GameReportTest == "undefined") require("modules/bvr/core/GameReportTest.js");
    new GameReportTest(this.dependencies).submit();
  }

  #queueThingsProject(tmplSettings: ConstructorParameters<typeof Template>[0]): boolean {
    if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
    const projectTemplate = new Template(tmplSettings);
    if (projectTemplate.templateMissing) return false;
    return DraftsRuntime.queueAction("Things Parser", projectTemplate.draft);
  }

  #processNote(workingDraft: Draft): boolean {
    const { menuSettings, tempMessage } = this.bvr.ui.settingsCopy("notePrompt");
    menuSettings.menuMessage = `${tempMessage}\n\n${workingDraft.displayTitle}`;

    const notePrompt = this.bvr.ui.buildMenu(menuSettings);

    if (notePrompt.show() == false) return false;
    if (notePrompt.buttonPressed == "leave") return true;

    if (typeof BearSender == "undefined") require("modules/nr/BearSender.js");
    return new BearSender().sendAndReturn("bear-note.md", workingDraft);
  }

  #getTeamData(teamID: string, pickerOptions: Required<TeamPickerOptions>): TeamData {
    const teamData = this.#getTeamDataFromTag();
    if (teamData != undefined) return teamData;

    const id = teamID == "" ? this.#chooseTeamID(pickerOptions) : teamID;
    return this.teamsData.filter((team) => team.id == id)[0];
  }

  #getTeamDataFromTag(): TeamData | undefined {
    return this.teamsData.filter((team) => draft.hasTag(team.defaultTag))[0];
  }

  #chooseTeamID({ allTeams, alwaysAsk }: Required<TeamPickerOptions>): string {
    if (allTeams) return this.#getTeamIDFromPrompt(this.teamsData);

    const activeTeams = this.#activeTeams();
    if (activeTeams.length == 0) return this.#getTeamIDFromPrompt(this.teamsData, { noneActive: true });
    if (activeTeams.length > 1 || alwaysAsk) return this.#getTeamIDFromPrompt(activeTeams);

    const [onlyTeam] = activeTeams;
    this.bvr.ui.displayAppMessage("info", `Using ${onlyTeam.name}.`);
    return onlyTeam.id;
  }

  #activeTeams(): TeamData[] {
    if (typeof TeamFileStore == "undefined") require("modules/bvr/storage/TeamFileStore.js");
    const today = this.bvr.formatDateYMD(new Date());
    return TeamFileStore.activeTeams(this.teamsData, (id: string) => this.bvr.teamFilePath(id), today).map(({ team }: { team: TeamData }) => team);
  }

  #getTeamIDFromPrompt(teams: TeamData[], { noneActive = false }: { noneActive?: boolean } = {}): string {
    const { menuSettings, noneActiveMessage } = this.bvr.ui.settingsCopy("getTeamIDFromPrompt");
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

  #insertTextPosAtEnd(text: string): void {
    editor.setSelectedText(text);
    editor.setSelectedRange(
      editor.getSelectedRange()[0] + editor.getSelectedRange()[1],
      0,
    );
    editor.activate();
  }
}
