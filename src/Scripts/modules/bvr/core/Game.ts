class Game {
  #bvr: BVR;
  #team: Team;
  #gameData: Partial<GameData> = {};
  #settings: GameReportSettings | undefined;
  #tmplSettings: TeamTemplateSettings;
  #sport: Sport | undefined;

  constructor(dependencies: BVRDependencies, uuid: string | null = draft.uuid) {
    this.#bvr = dependencies.bvr;
    this.#team = dependencies.team;
    this.#tmplSettings = dependencies.tmplSettings;

    this.#gameData = this.#loadGameDataFromUUID(uuid);
  }

  static fromJSON(dependencies: BVRDependencies, gameData: GameRecord): Game {
    const game = new Game(dependencies, null);
    game.#gameData = Game.#dataFrom(gameData);
    return game;
  }

  static #dataFrom(record: GameRecord): GameData {
    return { ...record, date: new Date(record.date) };
  }

  static scoreColumns(maxValue: number): string[][] {
    const columValues = Array.from(
      { length: maxValue + 1 },
      (e, i) => i.toString(),
    );
    return [columValues, columValues];
  }

  static parseCalendarTitle(title: string | undefined): CalendarGameTitle | undefined {
    if (title == undefined || title.includes("Game") == false) return undefined;

    const description = title.split(":")[1];
    if (description == undefined) return undefined;

    const [location, ...opponent] = description.split("vs");
    return { location: location.trim(), opponent: opponent.join("vs").trim() || undefined };
  }

  static winLoseOrDraw(gameScore: string[]): GameResult {
    const bvrScore = Number(gameScore[0]);
    const theirScore = Number(gameScore[1]);

    if (bvrScore > theirScore) return "Win";
    if (bvrScore < theirScore) return "Loss";
    return "Draw";
  }

  get bvr(): BVR {
    return this.#bvr;
  }

  get team(): Team {
    return this.#team;
  }

  get sport(): Sport {
    if (!this.#sport) {
      if (typeof Sport == "undefined") require("modules/bvr/core/Sport.js");
      this.#sport = new Sport(this.teamPlays);
    }
    return this.#sport;
  }

  set sport(value: Sport) {
    this.#sport = value;
  }

  get settings(): GameReportSettings {
    if (!this.#settings) {
      this.#settings = this.team.gameReportSettings;
    }
    return this.#settings;
  }

  // **********************
  // Getter/Setter
  // **********************

  get ui(): UIService<BVRUISections> {
    return this.bvr.ui;
  }

  get teamID(): string {
    return this.team.id;
  }

  get teamName(): string {
    return this.team.name;
  }

  get teamPlays(): string {
    return this.team.plays;
  }

  get selectedRows(): number[] {
    return [this.sport.selectedValue, this.sport.selectedValue];
  }

  get result(): GameResult | undefined {
    return this.#gameData.result;
  }

  set result(value: GameResult | undefined) {
    this.#gameData.result = value;
  }

  get opponent(): string | undefined {
    return this.#gameData.opponent;
  }

  set opponent(value: string | undefined) {
    this.#gameData.opponent = value;
  }

  get submitted(): boolean | undefined {
    return this.#gameData.submitted;
  }

  set submitted(value: boolean) {
    this.#gameData.submitted = value;
  }

  get draftID(): string | undefined {
    return this.#gameData.draftID;
  }

  set draftID(value: string) {
    this.#gameData.draftID = value;
  }

  get date(): Date {
    if (this.#gameData?.date == undefined) return new Date();
    return this.#gameData.date;
  }

  set date(value: Date) {
    this.#gameData.date = value;
  }

  get formattedDate(): string {
    if (this.#gameData.formattedDate == undefined) return "";

    return this.#gameData.formattedDate;
  }

  get reportDueDate(): string {
    if (this.date == undefined) return "";

    return this.bvr.formatDateMDY(adjustDate(this.date, "+1 day"));
  }

  get googleFormDate(): string {
    const gameDate = new Date(this.date);
    return this.bvr.formatDateYMD(gameDate);
  }

  get yearPlayed(): number | "" {
    if (this.date == undefined) return "";

    return this.date.getFullYear();
  }

  get location(): string | undefined {
    return this.#gameData.location;
  }

  set location(value: string | undefined) {
    this.#gameData.location = value;
  }

  get locationGrammar(): string | undefined {
    if (this.location == "Home") return `at ${this.location.toLowerCase()}`;

    return this.location?.toLowerCase();
  }

  get isHome(): boolean {
    return this.location == "Home";
  }

  get summary(): string {
    if (this.recorded == false) return "No game recorded.";

    return `${this.teamName} recorded a ${this.result?.toLowerCase()} ${this.locationGrammar} against ${this.opponent}, with a score of ${this.fullScore} on ${this.formattedDate}.`;
  }

  get description(): string {
    return `${this.location} vs ${this.opponent} (${this.formattedDate})`;
  }

  get calOpponent(): string | undefined {
    const calOpponent = this.#gameData.calOpponent;
    if (calOpponent == "") return undefined;

    return calOpponent;
  }

  get calLocation(): string | undefined {
    const calLocation = this.#gameData.calLocation;
    if (calLocation == "") return undefined;

    return calLocation;
  }

  get googleFormSettings(): NamedFormSettings[] {
    return this.settings.googleFormSettings;
  }

  get msgSettings(): MessageSettings[] {
    return this.settings.messageSettings;
  }

  get highlights(): string {
    if (this.#gameData.highlights == undefined) return "";

    return this.#gameData.highlights;
  }

  set highlights(value: string) {
    this.#gameData.highlights = value;
  }

  get comments(): string {
    if (this.#gameData.comments == undefined) return "";

    return this.#gameData.comments;
  }

  set comments(value: string) {
    this.#gameData.comments = value;
  }

  get score(): string[] | undefined {
    return this.#gameData.score;
  }

  set score(value: string[] | undefined) {
    this.#gameData.score = value;
  }

  get scoreUs(): string {
    if (this.#gameData.score == undefined) return "";
    return this.#gameData.score[0];
  }

  get scoreThem(): string {
    if (this.#gameData.score == undefined) return "";
    return this.#gameData.score[1];
  }

  get fullScore(): string | undefined {
    return this.#gameData.score?.join(" - ");
  }

  get currentSeasonRecord(): GameRecord[] {
    return this.team.season.currentSeasonRecord;
  }

  get recorded(): boolean {
    if (this.#gameData.recorded == undefined) return false;

    return this.#gameData.recorded;
  }

  set recorded(value: boolean) {
    this.#gameData.recorded = value;
  }

  get appended(): boolean {
    if (this.#gameData.appended == undefined) return false;

    return this.#gameData.appended;
  }

  set appended(value: boolean) {
    this.#gameData.appended = value;
  }

  // **********************
  // Templating Getter/Setter
  // **********************

  get headCoachName(): string | undefined {
    return this.team.coachTags.hc_name || this.bvr.globalTags.hc_name;
  }

  get gblTmplSettings(): GlobalTemplateSettings {
    return this.team.gblTmplSettings;
  }

  get tmplSettingsGameReport(): TmplSettings {
    return this.generateTmplSettings("gameReport");
  }

  get tmplSettingsRecordRow(): TmplSettings {
    return this.generateTmplSettings("recordRow");
  }

  get tmplSettingsMessage(): TmplSettings {
    if (typeof TmplSettings == "undefined") require("modules/bvr/utils/TmplSettings.js");
    return new TmplSettings(this.gblTmplSettings, {}, this);
  }

  // **********************
  // Public Functions
  // **********************

  recordResult(): void {
    if (!this.team.season.ensureCurrentSeason()) return;

    if (typeof GameCalendar == "undefined") require("modules/bvr/utils/GameCalendar.js");
    const steps = [
      () => this.recordDate(this.#unreportedGames()),
      () => this.recordOpponent(),
      () => this.recordLocation(),
      () => this.recordScore(),
    ];

    this.recorded = steps.every((step) => step());

    if (this.recorded == false) return;
  }

  recordDate(games: CalendarGame[] = []): boolean {
    if (typeof GameCalendar == "undefined") require("modules/bvr/utils/GameCalendar.js");
    const { menuSettings, button } = this.bvr.ui.settingsCopy("recordDate");
    const picked = GameCalendar.pick(this.bvr.ui, games, { menuSettings, button });
    if (picked == undefined) return false;
    if (picked.game != undefined) return this.#useCalendarGame(picked.game);

    const firstValue = menuSettings.menuItems[0]?.data?.value;
    const date = picked.choice == firstValue ? new Date() : this.#getDateFromPrompt();
    if (date == undefined) return false;

    this.date = date;
    this.#gameData.formattedDate = this.bvr.formatDateMDY(this.date);
    this.#readCalendarData();
    return true;
  }

  recordOpponent(): boolean {
    const { menuSettings, textField } = this.bvr.ui.settings("recordOpponent");
    if (this.calOpponent != undefined) {
      textField.data.initialText = this.calOpponent;
    }

    menuSettings.menuItems.push(textField);
    const opponentPrompt = this.bvr.ui.buildMenu(menuSettings);

    if (opponentPrompt.show() == false) return false;

    this.#gameData.opponent = opponentPrompt.fieldValues[textField.data.name];
    return true;
  }

  recordLocation(): boolean {
    this.#gameData.location = this.calLocation != undefined
      ? this.calLocation
      : this.#getLocationFromPrompt();
    if (this.#gameData.location == undefined) return false;

    return true;
  }

  recordScore(): boolean {
    const { menuSettings, pickerData } = this.bvr.ui.settings("recordScore");
    const pickerColums = Game.scoreColumns(this.sport.maxScore);

    pickerData.columns = pickerColums;
    pickerData.selectedRows = this.selectedRows;
    menuSettings.menuItems.push({
      type: "picker",
      data: pickerData,
    });

    const scorePrompt = this.bvr.ui.buildMenu(menuSettings);
    if (scorePrompt.show() == false) return false;

    const pickerValues: number[] = scorePrompt.fieldValues[pickerData.name];
    const score = pickerValues.map((value, i) => pickerColums[i][value]);
    this.#gameData.score = score;
    this.#gameData.result = Game.winLoseOrDraw(score);
    return true;
  }

  toJSON(): GameRecord {
    return {
      calOpponent: this.calOpponent,
      calLocation: this.calLocation,
      opponent: this.opponent,
      location: this.location,
      date: this.date,
      score: this.score,
      result: this.result,
      formattedDate: this.formattedDate,
      draftID: this.draftID,
      highlights: this.highlights,
      comments: this.comments,
      recorded: this.recorded,
      appended: this.appended,
      submitted: this.submitted,
    };
  }

  toGoogleFormData(): GoogleFormAnswers {
    return {
      teamName: this.teamName,
      hcName: this.headCoachName,
      formattedDate: this.formattedDate,
      opponent: this.opponent,
      result: this.result,
      fullScore: this.fullScore,
      highlights: this.highlights,
      reported: "Not applicable (non-varsity team)",
      comments: this.comments,
      scoreUs: this.scoreUs,
      scoreThem: this.scoreThem,
      googleFormDate: this.googleFormDate,
    };
  }

  // **********************
  // Private Functions
  // **********************

  #loadGameDataFromUUID(uuid: string | null): Partial<GameData> {
    if (uuid == undefined) return {};

    const record = this.currentSeasonRecord.find((game) => game.draftID == uuid);
    if (record?.date == undefined) return {};
    return Game.#dataFrom(record);
  }

  #unreportedGames(): CalendarGame[] {
    const calendar = GameCalendar.find(this.team.calendar);
    if (calendar == undefined) return [];
    const { count, daysBack } = this.bvr.ui.settings("recordDate");
    return calendar.unreported(new Date(), this.currentSeasonRecord || [], { count, daysBack });
  }

  #useCalendarGame(game: CalendarGame): boolean {
    this.date = game.date;
    this.#gameData.formattedDate = this.bvr.formatDateMDY(this.date);
    this.#gameData.calOpponent = game.opponent;
    if (this.#validLocation(game.location)) this.#gameData.calLocation = game.location;
    return true;
  }

  #getDateFromPrompt(): Date | undefined {
    const { menuSettings } = this.bvr.ui.settings("getDateFromPrompt");
    const datePrompt = this.bvr.ui.buildMenu(menuSettings);

    if (datePrompt.show() == false) return undefined;

    const fieldName = menuSettings.menuItems[0]?.data?.name;
    return datePrompt.fieldValues[fieldName];
  }

  #getLocationFromPrompt(): string {
    const { menuSettings } = this.bvr.ui.settings("getLocationFromPrompt");
    const locationPrompt = this.bvr.ui.buildMenu(menuSettings);

    locationPrompt.show();

    return locationPrompt.buttonPressed;
  }

  #readCalendarData(): false | void {
    const cal = Calendar.find(this.team.calendar);
    if (cal == undefined) return;

    const startDate = adjustDate(this.date, "-12 hours");
    const endDate = adjustDate(this.date, "+12 hours");

    const events = cal.events(startDate, endDate);
    const match = Game.parseCalendarTitle(events[0]?.title);

    if (match == undefined) {
      this.bvr.ui.displayAppMessage(
        "info",
        "There does not appear to be a game today.",
      );
      return false;
    }

    if (this.#validLocation(match.location)) this.#gameData.calLocation = match.location;
    this.#gameData.calOpponent = match.opponent;
  }

  #validLocation(location: string): boolean {
    const validLocations = ["home", "away"];
    return validLocations.includes(location.toLowerCase());
  }

  // **********************
  // Game Report Functions
  // **********************

  generateReport(): void {
    if (this.recorded == false || this.tmplSettingsGameReport == undefined) {
      return;
    }

    if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
    const gameReportDraft = new Template(this.tmplSettingsGameReport);
    gameReportDraft.archive().save().activate();
    this.draftID = gameReportDraft.draftID;
    this.submitted = false;
    this.#updateSeasonRecord();
  }

  submitReport(): void {
    if (!this.team.season.ensureCurrentSeason() || !this.team.season.ensureDatedGames()) return;

    if (this.submitted) {
      this.ui.displayAppMessage(
        "info",
        "this game has already been submitted!",
      );
      const menuSettings = {
        menuTitle: "Game Already submitted",
        menuMessage: "Would you like to submit it anyway?",
      };

      if (this.ui.yesNoPrompt(menuSettings) == "no") return;
    }

    const draftID = this.draftID;
    const gameReportDraft = draftID == undefined ? undefined : Draft.find(draftID);
    if (gameReportDraft == undefined) {
      return this.ui.displayAppMessage(
        "error",
        "gameReportDraft could not be found",
        { draftID: this.draftID },
      );
    }

    this.readReportComments(gameReportDraft);

    const messages = this.#gameReportMessages();
    if (messages == undefined) return;

    const googleForms = this.resolveGoogleForms();
    messages.forEach((message) => Game.#sendComposed(message));
    googleForms.forEach((gform) => this.submitGoogleForm(gform));
    if (!this.submitted) {
      const shortcut = Shortcut.create("Complete Game Day Tasks");
      shortcut.run();
    }

    this.submitted = true;
    this.#updateSeasonRecord();
  }

  resolveGoogleForms(): GoogleFormSubmission[] {
    const forms = this.googleFormSettings == undefined ? [] : this.googleFormSettings;
    return forms.flatMap((gform) => {
      const url = this.team.season.ensureFormURL(gform.name);
      if (url == undefined) {
        this.ui.displayAppMessage(
          "info",
          `No ${gform.title || gform.name} link for this season, so it was not submitted.`,
        );
        return [];
      }
      return [{ ...gform, url }];
    });
  }

  generateTmplSettings(key: keyof TeamTemplateSettings): TmplSettings {
    const tmplSettings = this.#tmplSettings[key] != undefined
      ? this.#tmplSettings[key]
      : {};
    if (typeof TmplSettings == "undefined") {
      require("modules/bvr/utils/TmplSettings.js");
    }
    return new TmplSettings(this.gblTmplSettings, tmplSettings, this);
  }

  #updateSeasonRecord(): void {
    this.team.season.updateWith(this);
  }

  sendMessages(): boolean {
    const messages = this.#gameReportMessages();
    if (messages == undefined) return false;

    messages.forEach((message) => Game.#sendComposed(message));
    return true;
  }

  #gameReportMessages(): BVRMessage[] | undefined {
    const templateTags = this.tmplSettingsMessage.templateTags;
    const built = (this.msgSettings ?? []).map((msgConfig, index) =>
      meesageFactory({ ...msgConfig, templateTags }, `${this.teamName}'s game report message ${index + 1}`)
    );
    const problem = built.flatMap((result) => ("problem" in result ? [result.problem] : []))[0];
    if (problem != undefined) return this.ui.displayAppMessage("error", problem);

    return built.flatMap((result) => ("message" in result ? [result.message] : []));
  }

  static #sendComposed(message: BVRMessage): void {
    message.compose();
    if (message.messageText != "") message.send();
  }

  submitGoogleForm(gformSettings: GoogleFormSubmission): void {
    const { menuSettings } = this.ui.settings("submitGoogleForm");
    const dependencies = {
      settings: gformSettings,
      formData: this.toGoogleFormData(),
    };

    if (typeof GoogleForm == "undefined") require("modules/bvr/services/GoogleForm.js");
    const googleForm = new GoogleForm(dependencies);
    googleForm.submit();

    const formSubmittedPrompt = this.ui.buildMenu(menuSettings);
    formSubmittedPrompt.show();
  }

  readReportComments(gameReportDraft: Draft): void {
    if (typeof MarkdownSections == "undefined") require("shared/libraries/MarkdownSections.js");
    this.comments = this.#typedSectionText(gameReportDraft.lines, "## Other/Comments");
    this.highlights = this.#typedSectionText(gameReportDraft.lines, "## Highlights?");
  }

  #typedSectionText(lines: string[], heading: string): string {
    const body = MarkdownSections.body(lines, heading) || [];
    const isInstruction = /^_.*_$/.test(`${body[0] || ""}`.trim());
    return (isInstruction ? body.slice(1) : body).join("\n").trim();
  }

  // **********************
  // Edit Game
  // **********************

  editGame(): void {
    if (typeof GameEditor == "undefined") require("modules/bvr/core/GameEditor.js");
    return new GameEditor(this).edit();
  }
}
