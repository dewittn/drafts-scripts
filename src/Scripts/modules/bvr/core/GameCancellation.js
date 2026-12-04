if (typeof GameCalendar == "undefined") require("modules/bvr/utils/GameCalendar.js");
if (typeof WeeklySchedule == "undefined") require("modules/bvr/core/WeeklySchedule.js");
if (typeof TeamEmail == "undefined") require("modules/bvr/core/TeamEmail.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");

class GameCancellation {
  /** @type {BVR} */
  #bvr;
  /** @type {Team} */
  #team;
  /** @type {TeamEmail} */
  #teamEmail;

  /**
   * @param {BVRDependencies} dependencies
   * @param {TeamEmail} [teamEmail]
   */
  constructor(dependencies, teamEmail = new TeamEmail(dependencies)) {
    this.#bvr = dependencies.bvr;
    this.#team = dependencies.team;
    this.#teamEmail = teamEmail;
  }

  get #ui() {
    return this.#bvr.ui;
  }

  get #settings() {
    return this.#ui.settingsCopy("cancelGame");
  }

  /**
   * @param {Date} date
   * @param {Date} today
   * @returns {"today" | "tomorrow" | "later"}
   */
  static when(date, today) {
    const daysAway = Math.round(
      (GameCalendar.startOfDay(date).getTime() - GameCalendar.startOfDay(today).getTime()) / 86400000,
    );
    if (daysAway == 0) return "today";
    if (daysAway == 1) return "tomorrow";
    return "later";
  }

  /**
   * @param {{ date: Date, opponent: string, location: string }} game
   * @param {Record<string, string>} wording
   * @param {{ today: Date, signOff: string }} context
   * @returns {{ subject: string, body: string }}
   */
  static message(game, wording, { today, signOff }) {
    const day = GameCalendar.dayLabel(game.date);
    const when = BVRUtilities.fill(wording[GameCancellation.when(game.date, today)], { day });
    const values = { day, when, opponent: game.opponent, location: game.location.toLowerCase(), sign_off: signOff };
    return { subject: BVRUtilities.fill(wording.subject, values), body: BVRUtilities.fill(wording.body, values).trim() };
  }

  /**
   * @param {Date} [now]
   * @returns {void}
   */
  create(now = new Date()) {
    const calendar = GameCalendar.find(this.#team.calendar);
    if (calendar == undefined) {
      return this.#ui.displayAppMessage(
        "error",
        BVRUtilities.fill(this.#settings.messages.noCalendar, { calendar: this.#team.calendar }),
      );
    }

    const game = this.#pickGame(calendar, now);
    if (game == undefined) return;

    const signOff = WeeklySchedule.signOff(this.#team.coachNames);
    this.#teamEmail.create(GameCancellation.message(game, this.#settings.wording, { today: now, signOff }));
  }

  #pickGame(calendar, now) {
    const { pickGame, wording, count, daysAhead } = this.#settings;
    const games = calendar.upcoming(now, { count, daysAhead });
    const picked = GameCalendar.pick(this.#ui, games, { menuSettings: pickGame, button: wording.button });
    if (picked == undefined) return undefined;
    return picked.game ?? this.#gameOnPickedDate(calendar);
  }

  #gameOnPickedDate(calendar) {
    const { datePrompt, pickGame, wording, messages } = this.#settings;
    const prompt = this.#ui.buildMenu(datePrompt);
    if (prompt.show() == false) return undefined;

    const date = prompt.fieldValues[datePrompt.menuItems[0].data.name];
    const games = calendar.gamesOn(date);
    if (games.length == 1) return games[0];
    if (games.length == 0) {
      this.#ui.displayAppMessage("info", BVRUtilities.fill(messages.noGameOn, { day: GameCalendar.dayLabel(date) }));
      return undefined;
    }

    const picked = GameCalendar.pick(this.#ui, games, { menuSettings: { ...pickGame, menuItems: [] }, button: wording.button });
    return picked?.game;
  }
}
