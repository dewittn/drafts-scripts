if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
if (typeof TmplSettings == "undefined") require("modules/bvr/utils/TmplSettings.js");
if (typeof SeasonRecordTable == "undefined") require("modules/bvr/utils/SeasonRecordTable.js");
if (typeof PracticePlan == "undefined") require("modules/bvr/core/PracticePlan.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");
if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
if (typeof TeamEmail == "undefined") require("modules/bvr/core/TeamEmail.js");

class WeeklySchedule {
  static dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  static monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  static schoolDays = 5;

  #bvr: BVR;
  #team: Team;
  #tmplSettings: TeamTemplateSettings;
  #dependencies: BVRDependencies;
  #teamEmail: TeamEmail;

  constructor(dependencies: BVRDependencies, teamEmail: TeamEmail = new TeamEmail(dependencies)) {
    const { bvr, team, tmplSettings } = dependencies;
    this.#dependencies = dependencies;
    this.#bvr = bvr;
    this.#team = team;
    this.#tmplSettings = tmplSettings;
    this.#teamEmail = teamEmail;
  }

  get ui(): UIService<BVRUISections> {
    return this.#bvr.ui;
  }

  get wording(): ScheduleWording {
    const { wording } = this.ui.settings("weeklySchedule");
    return { ...wording, practiceTime: this.#team.weeklyScheduleSettings.practiceTime ?? "" };
  }

  create(date?: Date): void {
    if (!this.#team.season.ensureDatedGames()) return;
    const { templateFile, summaryPrompt } = this.#tmplSettings.weeklySchedule;
    if (!Template.available(templateFile, summaryPrompt)) return;
    const monday = date == undefined ? WeeklySchedule.pickWeek(this.ui, "weeklySchedule") : WeeklySchedule.scheduleMonday(date);
    if (monday == undefined) return;

    const calendar = Calendar.find(this.#team.calendar);
    if (calendar == undefined) {
      return this.ui.displayAppMessage("error", `There is no calendar named ${this.#team.calendar}.`);
    }

    const addresses = this.#teamEmail.addresses();
    if (addresses == undefined) return;

    const events = calendar.events(monday, WeeklySchedule.addDays(monday, 7));
    const weekTags = this.#weekTags(monday, events);
    const summary = this.#summarize(weekTags);
    const emailDraft = new Template(this.#templateSettings(monday, weekTags, summary, addresses));
    emailDraft.archive().save().activate();

    const lastWeek = weekTags.last_week;
    if (summary != undefined && lastWeek != undefined) this.#showLastWeek(lastWeek);
  }

  // **********************
  // Static Functions
  // **********************

  static scheduleMonday(date: Date): Date {
    const day = date.getDay();
    const offset = day == 0 ? 1 : day == 6 ? 2 : 1 - day;
    return WeeklySchedule.addDays(date, offset);
  }

  static addDays(date: Date, days: number): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  }

  static shortDate(date: Date): string {
    return `${WeeklySchedule.monthNames[date.getMonth()]} ${date.getDate()}`;
  }

  static buildDays(events: ScheduleEvent[], monday: Date, wording: ScheduleWording): ScheduleDay[] {
    const listed = events.filter(WeeklySchedule.isForParents);
    const days = WeeklySchedule.dayNames.map((day, index) => ({
      day,
      description: WeeklySchedule.describeDay(listed, WeeklySchedule.addDays(monday, index), index, wording),
    }));
    return WeeklySchedule.groupDays(days, wording);
  }

  static describeDay(events: ScheduleEvent[], date: Date, index: number, wording: ScheduleWording): string | undefined {
    const dayEvents = WeeklySchedule.eventsOn(events, date);
    if (dayEvents.length > 0) return dayEvents.map((event) => WeeklySchedule.describeEvent(event, wording)).join("; ");
    return index < WeeklySchedule.schoolDays ? wording.emptyDay : undefined;
  }

  static isForParents(event: ScheduleEvent): boolean {
    if (!event.isAllDay) return true;
    return PracticePlan.isPractice(event) || PracticePlan.isHighlighted(`${event.title || ""}`.trim());
  }

  static groupDays(days: { day: string; description: string | undefined }[], wording: ScheduleWording): ScheduleDay[] {
    const runs: { first: string; last: string; description: string | undefined }[] = [];
    days.forEach(({ day, description }) => {
      const run = runs[runs.length - 1];
      if (run != undefined && run.description == description) {
        run.last = day;
        return;
      }
      runs.push({ first: day, last: day, description });
    });

    return runs
      .filter((run) => run.description != undefined)
      .map(({ first, last, description }) => ({
        day: first == last ? first : BVRUtilities.fill(wording.dayRange, { first, last }),
        description: description ?? "",
      }));
  }

  static eventsOn(events: ScheduleEvent[], date: Date): ScheduleEvent[] {
    const dayStart = WeeklySchedule.addDays(date, 0);
    const dayEnd = WeeklySchedule.addDays(date, 1);
    const covers = (event: ScheduleEvent) =>
      WeeklySchedule.sameDay(event.startDate, date) || (event.startDate < dayEnd && event.endDate > dayStart);
    return events.filter(covers).sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  }

  static describeEvent(event: ScheduleEvent, wording: ScheduleWording): string {
    const title = `${event.title || ""}`.trim();
    const notes = `${event.notes || ""}`.trim();

    if (title.toLowerCase() == "no practice") {
      return notes == ""
        ? wording.noPractice
        : BVRUtilities.fill(wording.noPracticeWithReason, { reason: notes });
    }

    const game = Game.parseCalendarTitle(title);
    if (game != undefined) {
      const details = notes == "" ? wording.missingGameDetails : notes;
      return BVRUtilities.fill(wording.game, { ...game, details });
    }

    if (title.toLowerCase() == "practice") {
      const time = wording.practiceTime || WeeklySchedule.timeRange(event);
      return BVRUtilities.fill(wording.practice, { time });
    }

    return event.isAllDay ? title : `${title}, ${WeeklySchedule.timeRange(event)}`;
  }

  static timeRange(event: Pick<ScheduleEvent, "startDate" | "endDate">): string {
    const clock = (date: Date) => {
      const hours = date.getHours() % 12 || 12;
      return `${hours}:${`${date.getMinutes()}`.padStart(2, "0")}`;
    };
    return `${clock(event.startDate)} - ${clock(event.endDate)}`;
  }

  static lastWeek(games: Game[], monday: Date, wording: ScheduleWording): LastWeekSummary | undefined {
    const played = games.filter((game) => game.recorded && game.date < monday);
    if (played.length == 0) return undefined;

    const weekBefore = WeeklySchedule.addDays(monday, -7);
    const lines = played
      .filter((game) => game.date >= weekBefore)
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .map((game) => ({ line: WeeklySchedule.describeGame(game, wording) }));

    return {
      games: lines.length > 0 ? lines : [{ line: wording.noGamesLastWeek }],
      record: WeeklySchedule.record(played),
      record_words: WeeklySchedule.recordWords(played),
    };
  }

  static dayName(date: Date): string {
    return WeeklySchedule.dayNames[(date.getDay() + 6) % 7];
  }

  static describeGame(game: Game, wording: ScheduleWording): string {
    const day = WeeklySchedule.dayName(game.date);
    const { result, opponent, fullScore: score } = game;
    return BVRUtilities.fill(wording.lastWeekGame, { day, result, opponent, score });
  }

  static record(games: TalliedGame[]): string {
    const tally = SeasonRecordTable.tally(games);
    return tally.endsWith("-0") ? tally.slice(0, -2) : tally;
  }

  static recordWords(games: TalliedGame[]): string {
    const [wins, losses, draws] = SeasonRecordTable.tally(games).split("-").map(Number);
    const count = (number: number, word: string) => `${number} ${word}${number == 1 ? "" : word.endsWith("s") ? "es" : "s"}`;
    const words = [count(wins, "win"), count(losses, "loss")];
    if (draws > 0) words.push(count(draws, "draw"));
    return words.join(", ");
  }

  static seasonProgress(startDate: string | undefined, endDate: string | null | undefined, monday: Date): string | undefined {
    if (startDate == undefined || endDate == undefined) return undefined;

    const week = PracticePlan.weekNumber(startDate, monday);
    const totalWeeks = PracticePlan.weekNumber(startDate, BVRUtilities.parseDateYMD(endDate));
    if (week < 1 || week > totalWeeks) return undefined;

    if (week == totalWeeks) return `This is the final week of the season (week ${week} of ${totalWeeks}).`;
    const left = totalWeeks - week;
    return `This is week ${week} of ${totalWeeks}, with ${left} more week${left == 1 ? "" : "s"} after this one.`;
  }

  static lastWeekText(lastWeek: LastWeekSummary): string {
    const lines = lastWeek.games.map((game) => `- ${game.line}`);
    return ["Last Week:", ...lines, `- Season Record: ${lastWeek.record}`].join("\n");
  }

  static signOff(names: string[]): string {
    if (names.length <= 1) return names.join("");
    return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  }

  static pickWeek(ui: UIService<BVRUISections>, copyKey: "weeklySchedule" | "practicePlanWeek"): Date | undefined {
    const { weekMenu, datePrompt } = ui.settingsCopy(copyKey);
    const weekPrompt = ui.buildMenu(weekMenu);
    if (weekPrompt.show() == false) return undefined;

    const comingWeek = weekMenu.menuItems[0]?.data?.value;
    if (weekPrompt.buttonPressed == comingWeek) return WeeklySchedule.scheduleMonday(new Date());

    const picker = ui.buildMenu(datePrompt);
    if (picker.show() == false) return undefined;

    const fieldName = datePrompt.menuItems[0]?.data?.name;
    return WeeklySchedule.scheduleMonday(picker.fieldValues[fieldName]);
  }

  static sameDay(a: Date, b: Date): boolean {
    return a.getFullYear() == b.getFullYear() && a.getMonth() == b.getMonth() && a.getDate() == b.getDate();
  }

  // **********************
  // Private Functions
  // **********************

  #weekTags(monday: Date, events: ScheduleEvent[]): WeekTags {
    const { startDate } = this.#team.season;
    const endDate = this.#team.season.currentSeasonData?.endDate;
    return {
      team_name: this.#team.name,
      schedule_days: WeeklySchedule.buildDays(events, monday, this.wording),
      last_week: WeeklySchedule.lastWeek(this.#seasonGames, monday, this.wording),
      season_progress: WeeklySchedule.seasonProgress(startDate, endDate, monday),
    };
  }

  #templateSettings(monday: Date, weekTags: WeekTags, summary: string | undefined, addresses: TeamEmailAddresses): TmplSettings {
    const gblTmplSettings = this.#team.gblTmplSettings;
    const teamTemplateTags = {
      ...gblTmplSettings.teamTemplateTags,
      ...weekTags,
      ...TeamEmail.addressTags(addresses),
      week_of: WeeklySchedule.shortDate(monday),
      today: WeeklySchedule.dayName(new Date()),
      summary,
      coach_sign_off: WeeklySchedule.signOff(this.#team.coachNames),
    };
    return new TmplSettings({ ...gblTmplSettings, teamTemplateTags }, this.#tmplSettings.weeklySchedule);
  }

  #showLastWeek(lastWeek: LastWeekSummary): void {
    const { lastWeekPage } = this.ui.settings("weeklySchedule");
    this.ui.showPages([{ ...lastWeekPage, menuMessage: WeeklySchedule.lastWeekText(lastWeek) }]);
  }

  #summarize(weekTags: WeekTags): string | undefined {
    const modelSettings = this.#bvr.settings.languageModel;
    if (modelSettings == undefined || weekTags.last_week == undefined) return undefined;

    if (typeof LanguageModel == "undefined") require("shared/libraries/LanguageModel.js");
    const prompt = WeeklySchedule.renderPrompt(this.#tmplSettings.weeklySchedule.summaryPrompt, weekTags);
    const model = LanguageModel.create(modelSettings);
    const summary = model.respond(prompt);
    if (summary == undefined) {
      this.ui.displayAppMessage("warning", `No summary written: ${model.lastError}`, {
        function: "WeeklySchedule.summarize",
        provider: modelSettings.provider,
        lastError: model.lastError,
      });
    }
    return summary;
  }

  static renderPrompt(templateFile: string, tags: WeekTags): string {
    const mustache = MustacheTemplate.createWithTemplate(Template.load(templateFile));
    mustache.contentType = "text";
    return mustache.render(tags);
  }

  get #seasonGames(): Game[] {
    const entries = this.#team.season.currentSeasonRecord || [];
    return entries.map((entry) => Game.fromJSON(this.#dependencies, entry));
  }
}
