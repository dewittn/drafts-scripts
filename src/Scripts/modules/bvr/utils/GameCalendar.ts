if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
if (typeof WeeklySchedule == "undefined") require("modules/bvr/core/WeeklySchedule.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");

class GameCalendar {
  static gameValuePrefix = "game-";

  #calendar: Calendar;

  constructor(calendar: Calendar) {
    this.#calendar = calendar;
  }

  static find(name: string): GameCalendar | undefined {
    const calendar = Calendar.find(name);
    return calendar == undefined ? undefined : new GameCalendar(calendar);
  }

  static gamesIn(events: Pick<Event, "title" | "startDate">[]): CalendarGame[] {
    return events.flatMap((event) => {
      const game = Game.parseCalendarTitle(event.title);
      if (game?.opponent == undefined) return [];
      return [{ date: event.startDate, opponent: game.opponent, location: game.location }];
    });
  }

  static dayLabel(date: Date): string {
    return `${WeeklySchedule.dayName(date)} ${date.getMonth() + 1}/${date.getDate()}`;
  }

  static startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  static isRecorded(game: Pick<CalendarGame, "date" | "opponent">, recordedGames: GameRecord[]): boolean {
    const day = GameCalendar.startOfDay(game.date).getTime();
    const opponent = game.opponent.trim().toLowerCase();
    return recordedGames.some(
      (recorded) =>
        GameCalendar.startOfDay(new Date(recorded.date)).getTime() == day &&
        `${recorded.opponent || ""}`.trim().toLowerCase() == opponent,
    );
  }

  static pick(ui: UIService<BVRUISections>, games: CalendarGame[], { menuSettings, button }: GamePickMenu): GamePick | undefined {
    const gameButtons = games.map((game, index): MenuItem => {
      const name = BVRUtilities.fill(button, { day: GameCalendar.dayLabel(game.date), opponent: game.opponent });
      return { type: "button", data: { name, value: `${GameCalendar.gameValuePrefix}${index}` } };
    });
    const prompt = ui.buildMenu({ ...menuSettings, menuItems: [...gameButtons, ...(menuSettings.menuItems || [])] });
    if (prompt.show() == false) return undefined;

    const choice = `${prompt.buttonPressed}`;
    if (!choice.startsWith(GameCalendar.gameValuePrefix)) return { choice };
    return { game: games[Number(choice.slice(GameCalendar.gameValuePrefix.length))] };
  }

  gamesOn(date: Date): CalendarGame[] {
    return GameCalendar.gamesIn(this.#eventsOn(date));
  }

  firstGameOn(date: Date): CalendarGameTitle | undefined {
    return this.#eventsOn(date)
      .map((event) => Game.parseCalendarTitle(event.title))
      .find((game) => game != undefined);
  }

  #eventsOn(date: Date): Event[] {
    const start = GameCalendar.startOfDay(date);
    return this.#calendar.events(start, WeeklySchedule.addDays(start, 1));
  }

  upcoming(now: Date, { count, daysAhead }: { count: number; daysAhead: number }): CalendarGame[] {
    const start = GameCalendar.startOfDay(now);
    const events = this.#calendar.events(start, WeeklySchedule.addDays(start, daysAhead));
    return GameCalendar.gamesIn(events)
      .filter((game) => game.date >= now)
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(0, count);
  }

  unreported(now: Date, recordedGames: GameRecord[], { count, daysBack }: { count: number; daysBack: number }): CalendarGame[] {
    const start = WeeklySchedule.addDays(GameCalendar.startOfDay(now), -daysBack);
    return GameCalendar.gamesIn(this.#calendar.events(start, now))
      .filter((game) => game.date <= now && !GameCalendar.isRecorded(game, recordedGames))
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, count);
  }
}
