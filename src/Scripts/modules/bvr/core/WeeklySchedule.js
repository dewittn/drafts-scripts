if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
if (typeof TmplSettings == "undefined") require("modules/bvr/utils/TmplSettings.js");
if (typeof SeasonRecordTable == "undefined") require("modules/bvr/utils/SeasonRecordTable.js");
if (typeof PracticePlan == "undefined") require("modules/bvr/core/PracticePlan.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");
if (typeof Template == "undefined") require("modules/cp/templates/Template.js");

class WeeklySchedule {
  static dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  static monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  static schoolDays = 5;

  /** @type {BVR} */
  #bvr;
  /** @type {Team} */
  #team;
  /** @type {TeamTemplateSettings} */
  #tmplSettings;
  /** @type {BVRDependencies} */
  #dependencies;

  /**
   * @param {BVRDependencies} dependencies
   */
  constructor(dependencies) {
    const { bvr, team, tmplSettings } = dependencies;
    this.#dependencies = dependencies;
    this.#bvr = bvr;
    this.#team = team;
    this.#tmplSettings = tmplSettings;
  }

  get ui() {
    return this.#bvr.ui;
  }

  get wording() {
    const { wording } = this.ui.settings("weeklySchedule");
    return { ...wording, practiceTime: this.#team.weeklyScheduleSettings.practiceTime };
  }

  create(date) {
    if (!this.#team.season.ensureDatedGames()) return;
    const monday = date == undefined ? WeeklySchedule.pickWeek(this.ui, "weeklySchedule") : WeeklySchedule.scheduleMonday(date);
    if (monday == undefined) return;

    const calendar = Calendar.find(this.#team.calendar);
    if (calendar == undefined) {
      return this.ui.displayAppMessage("error", `There is no calendar named ${this.#team.calendar}.`);
    }

    const events = calendar.events(monday, WeeklySchedule.addDays(monday, 7));
    const weekTags = this.#weekTags(monday, events);
    const summary = this.#summarize(weekTags);
    const emailDraft = new Template(this.#templateSettings(monday, weekTags, summary));
    emailDraft.archive().save().activate();

    if (summary != undefined) this.#showLastWeek(weekTags.last_week);
  }

  // **********************
  // Static Functions
  // **********************

  static scheduleMonday(date) {
    const day = date.getDay();
    const offset = day == 0 ? 1 : day == 6 ? 2 : 1 - day;
    return WeeklySchedule.addDays(date, offset);
  }

  static addDays(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  }

  static shortDate(date) {
    return `${WeeklySchedule.monthNames[date.getMonth()]} ${date.getDate()}`;
  }

  static buildDays(events, monday, wording) {
    return WeeklySchedule.dayNames
      .map((day, index) => {
        const dayEvents = WeeklySchedule.eventsOn(events, WeeklySchedule.addDays(monday, index));

        if (dayEvents.length == 0) {
          return index < WeeklySchedule.schoolDays ? { day, description: wording.emptyDay } : undefined;
        }

        const description = dayEvents.map((event) => WeeklySchedule.describeEvent(event, wording)).join("; ");
        return { day, description };
      })
      .filter((line) => line != undefined);
  }

  static eventsOn(events, date) {
    const dayStart = WeeklySchedule.addDays(date, 0);
    const dayEnd = WeeklySchedule.addDays(date, 1);
    const covers = (event) =>
      WeeklySchedule.sameDay(event.startDate, date) || (event.startDate < dayEnd && event.endDate > dayStart);
    return events.filter(covers).sort((a, b) => a.startDate - b.startDate);
  }

  static describeEvent(event, wording) {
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

  static timeRange(event) {
    const clock = (date) => {
      const hours = date.getHours() % 12 || 12;
      return `${hours}:${`${date.getMinutes()}`.padStart(2, "0")}`;
    };
    return `${clock(event.startDate)} - ${clock(event.endDate)}`;
  }

  static lastWeek(games, monday, wording) {
    const played = games.filter((game) => game.recorded && game.date < monday);
    if (played.length == 0) return undefined;

    const weekBefore = WeeklySchedule.addDays(monday, -7);
    const lines = played
      .filter((game) => game.date >= weekBefore)
      .sort((a, b) => a.date - b.date)
      .map((game) => ({ line: WeeklySchedule.describeGame(game, wording) }));

    return {
      games: lines.length > 0 ? lines : [{ line: wording.noGamesLastWeek }],
      record: WeeklySchedule.record(played),
      record_words: WeeklySchedule.recordWords(played),
    };
  }

  static dayName(date) {
    return WeeklySchedule.dayNames[(date.getDay() + 6) % 7];
  }

  static describeGame(game, wording) {
    const day = WeeklySchedule.dayName(game.date);
    const { result, opponent, fullScore: score } = game;
    return BVRUtilities.fill(wording.lastWeekGame, { day, result, opponent, score });
  }

  static record(games) {
    const tally = SeasonRecordTable.tally(games);
    return tally.endsWith("-0") ? tally.slice(0, -2) : tally;
  }

  static recordWords(games) {
    const [wins, losses, draws] = SeasonRecordTable.tally(games).split("-").map(Number);
    const count = (number, word) => `${number} ${word}${number == 1 ? "" : word.endsWith("s") ? "es" : "s"}`;
    const words = [count(wins, "win"), count(losses, "loss")];
    if (draws > 0) words.push(count(draws, "draw"));
    return words.join(", ");
  }

  static seasonProgress(startDate, endDate, monday) {
    if (startDate == undefined || endDate == undefined) return undefined;

    const week = PracticePlan.weekNumber(startDate, monday);
    const totalWeeks = PracticePlan.weekNumber(startDate, BVRUtilities.parseDateYMD(endDate));
    if (week < 1 || week > totalWeeks) return undefined;

    if (week == totalWeeks) return `This is the final week of the season (week ${week} of ${totalWeeks}).`;
    const left = totalWeeks - week;
    return `This is week ${week} of ${totalWeeks}, with ${left} more week${left == 1 ? "" : "s"} after this one.`;
  }

  static lastWeekText(lastWeek) {
    const lines = lastWeek.games.map((game) => `- ${game.line}`);
    return ["Last Week:", ...lines, `- Season Record: ${lastWeek.record}`].join("\n");
  }

  static signOff(names) {
    if (names.length <= 1) return names.join("");
    return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  }

  /**
   * @param {any} ui
   * @param {string} copyKey
   * @returns {Date | undefined}
   */
  static pickWeek(ui, copyKey) {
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

  static sameDay(a, b) {
    return a.getFullYear() == b.getFullYear() && a.getMonth() == b.getMonth() && a.getDate() == b.getDate();
  }

  // **********************
  // Private Functions
  // **********************

  #weekTags(monday, events) {
    const { startDate } = this.#team.season;
    const endDate = this.#team.season.currentSeasonData?.endDate;
    return {
      team_name: this.#team.name,
      schedule_days: WeeklySchedule.buildDays(events, monday, this.wording),
      last_week: WeeklySchedule.lastWeek(this.#seasonGames, monday, this.wording),
      season_progress: WeeklySchedule.seasonProgress(startDate, endDate, monday),
    };
  }

  #templateSettings(monday, weekTags, summary) {
    const gblTmplSettings = this.#team.gblTmplSettings;
    const teamTemplateTags = {
      ...gblTmplSettings.teamTemplateTags,
      ...weekTags,
      week_of: WeeklySchedule.shortDate(monday),
      today: WeeklySchedule.dayName(new Date()),
      summary,
      coach_sign_off: WeeklySchedule.signOff(this.#team.coachNames),
    };
    return new TmplSettings({ ...gblTmplSettings, teamTemplateTags }, this.#tmplSettings.weeklySchedule);
  }

  #showLastWeek(lastWeek) {
    const { lastWeekPage } = this.ui.settings("weeklySchedule");
    this.ui.showPages([{ ...lastWeekPage, menuMessage: WeeklySchedule.lastWeekText(lastWeek) }]);
  }

  #summarize(weekTags) {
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

  static renderPrompt(templateFile, tags) {
    const mustache = MustacheTemplate.createWithTemplate(Template.load(templateFile));
    mustache.contentType = "text";
    return mustache.render(tags);
  }

  get #seasonGames() {
    const entries = this.#team.season.currentSeasonRecord || [];
    return entries.map((entry) => Game.fromJSON(this.#dependencies, entry));
  }
}
