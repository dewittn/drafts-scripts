if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
if (typeof WeeklySchedule == "undefined") require("modules/bvr/core/WeeklySchedule.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");

class GameCalendar {
  static gameValuePrefix = "game-";

  #calendar;

  constructor(calendar) {
    this.#calendar = calendar;
  }

  /**
   * @param {string} name
   * @returns {GameCalendar | undefined}
   */
  static find(name) {
    const calendar = Calendar.find(name);
    return calendar == undefined ? undefined : new GameCalendar(calendar);
  }

  /**
   * @param {{ title: string, startDate: Date }[]} events
   * @returns {{ date: Date, opponent: string, location: string }[]}
   */
  static gamesIn(events) {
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
   * @returns {Date}
   */
  static startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  /**
   * @param {{ date: Date, opponent: string }} game
   * @param {{ date: any, opponent?: string }[]} recordedGames
   * @returns {boolean}
   */
  static isRecorded(game, recordedGames) {
    const day = GameCalendar.startOfDay(game.date).getTime();
    const opponent = game.opponent.trim().toLowerCase();
    return recordedGames.some(
      (recorded) =>
        GameCalendar.startOfDay(new Date(recorded.date)).getTime() == day &&
        `${recorded.opponent || ""}`.trim().toLowerCase() == opponent,
    );
  }

  /**
   * @param {any} ui
   * @param {{ date: Date, opponent: string, location: string }[]} games
   * @param {{ menuSettings: any, button: string }} menu
   * @returns {{ game?: { date: Date, opponent: string, location: string }, choice?: string } | undefined}
   */
  static pick(ui, games, { menuSettings, button }) {
    const gameButtons = games.map((game, index) => {
      const name = BVRUtilities.fill(button, { day: GameCalendar.dayLabel(game.date), opponent: game.opponent });
      return { type: "button", data: { name, value: `${GameCalendar.gameValuePrefix}${index}` } };
    });
    const prompt = ui.buildMenu({ ...menuSettings, menuItems: [...gameButtons, ...(menuSettings.menuItems || [])] });
    if (prompt.show() == false) return undefined;

    const choice = `${prompt.buttonPressed}`;
    if (!choice.startsWith(GameCalendar.gameValuePrefix)) return { choice };
    return { game: games[Number(choice.slice(GameCalendar.gameValuePrefix.length))] };
  }

  /**
   * @param {Date} date
   * @returns {{ date: Date, opponent: string, location: string }[]}
   */
  gamesOn(date) {
    const start = GameCalendar.startOfDay(date);
    return GameCalendar.gamesIn(this.#calendar.events(start, WeeklySchedule.addDays(start, 1)));
  }

  /**
   * @param {Date} now
   * @param {{ count: number, daysAhead: number }} limits
   * @returns {{ date: Date, opponent: string, location: string }[]}
   */
  upcoming(now, { count, daysAhead }) {
    const start = GameCalendar.startOfDay(now);
    const events = this.#calendar.events(start, WeeklySchedule.addDays(start, daysAhead));
    return GameCalendar.gamesIn(events)
      .filter((game) => game.date >= now)
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(0, count);
  }

  /**
   * @param {Date} now
   * @param {{ date: any, opponent?: string }[]} recordedGames
   * @param {{ count: number, daysBack: number }} limits
   * @returns {{ date: Date, opponent: string, location: string }[]}
   */
  unreported(now, recordedGames, { count, daysBack }) {
    const start = WeeklySchedule.addDays(GameCalendar.startOfDay(now), -daysBack);
    return GameCalendar.gamesIn(this.#calendar.events(start, now))
      .filter((game) => game.date <= now && !GameCalendar.isRecorded(game, recordedGames))
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, count);
  }
}
