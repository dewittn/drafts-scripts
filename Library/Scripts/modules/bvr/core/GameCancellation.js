if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
if (typeof WeeklySchedule == "undefined") require("modules/bvr/core/WeeklySchedule.js");
if (typeof TeamEmail == "undefined") require("modules/bvr/core/TeamEmail.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");

class GameCancellation {
  #bvr;
  #team;
  #teamEmail;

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
   * @param {{ title: string, startDate: Date }[]} events
   * @returns {{ date: Date, opponent: string, location: string }[]}
   */
  static upcomingGames(events) {
    return events.flatMap((event) => {
      const game = Game.parseCalendarTitle(event.title);
      if (game?.opponent == undefined) return [];
      return [{ date: event.startDate, opponent: game.opponent, location: game.location }];
    });
  }

  /**
   * @param {Date} date
   * @returns {string}
   */
  static dayLabel(date) {
    return `${WeeklySchedule.dayName(date)} ${date.getMonth() + 1}/${date.getDate()}`;
  }

  /**
   * @param {Date} date
   * @param {Date} today
   * @returns {"today" | "tomorrow" | "later"}
   */
  static when(date, today) {
    const startOf = (day) => new Date(day.getFullYear(), day.getMonth(), day.getDate());
    const daysAway = Math.round((startOf(date).getTime() - startOf(today).getTime()) / 86400000);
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
    const day = GameCancellation.dayLabel(game.date);
    const when = BVRUtilities.fill(wording[GameCancellation.when(game.date, today)], { day });
    const values = { day, when, opponent: game.opponent, location: game.location.toLowerCase(), sign_off: signOff };
    return { subject: BVRUtilities.fill(wording.subject, values), body: BVRUtilities.fill(wording.body, values).trim() };
  }

  /**
   * @param {Date} [today]
   * @returns {void}
   */
  create(today = new Date()) {
    const games = this.#calendarGames(today);
    if (games == undefined) return;

    const game = this.#pickGame(games);
    if (game == undefined) return;

    const signOff = WeeklySchedule.signOff(this.#team.coachNames);
    const message = GameCancellation.message(game, this.#settings.wording, { today, signOff });
    this.#teamEmail.create(message);
  }

  #calendarGames(today) {
    const { daysAhead, messages } = this.#settings;
    const calendar = Calendar.find(this.#team.calendar);
    if (calendar == undefined) {
      return this.#error(BVRUtilities.fill(messages.noCalendar, { calendar: this.#team.calendar }));
    }

    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const games = GameCancellation.upcomingGames(calendar.events(start, WeeklySchedule.addDays(start, daysAhead)));
    if (games.length > 0) return games;

    this.#ui.displayAppMessage("info", BVRUtilities.fill(messages.noGames, { days: daysAhead }));
    return undefined;
  }

  #pickGame(games) {
    const { pickGame, wording } = this.#settings;
    const menuItems = games.map((game, index) => {
      const name = BVRUtilities.fill(wording.button, { day: GameCancellation.dayLabel(game.date), opponent: game.opponent });
      return { type: "button", data: { name, value: `${index}` } };
    });
    const prompt = this.#ui.buildMenu({ ...pickGame, menuItems });
    if (prompt.show() == false) return undefined;
    return games[Number(prompt.buttonPressed)];
  }

  #error(message) {
    this.#ui.displayAppMessage("error", message);
    return undefined;
  }
}
