if (typeof GameCalendar == "undefined") require("modules/bvr/utils/GameCalendar.js");
if (typeof WeeklySchedule == "undefined") require("modules/bvr/core/WeeklySchedule.js");
if (typeof TeamEmail == "undefined") require("modules/bvr/core/TeamEmail.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");

class GameCancellation {
  #bvr: BVR;
  #team: Team;
  #teamEmail: TeamEmail;

  constructor(dependencies: BVRDependencies, teamEmail: TeamEmail = new TeamEmail(dependencies)) {
    this.#bvr = dependencies.bvr;
    this.#team = dependencies.team;
    this.#teamEmail = teamEmail;
  }

  get #ui(): UIService<BVRUISections> {
    return this.#bvr.ui;
  }

  get #settings(): BVRUISections["cancelGame"] {
    return this.#ui.settingsCopy("cancelGame");
  }

  static when(date: Date, today: Date): "today" | "tomorrow" | "later" {
    const daysAway = Math.round(
      (GameCalendar.startOfDay(date).getTime() - GameCalendar.startOfDay(today).getTime()) / 86400000,
    );
    if (daysAway == 0) return "today";
    if (daysAway == 1) return "tomorrow";
    return "later";
  }

  static message(game: CalendarGame, wording: Record<string, string>, { today, signOff }: { today: Date; signOff: string }): TeamEmailMessage {
    const day = GameCalendar.dayLabel(game.date);
    const when = BVRUtilities.fill(wording[GameCancellation.when(game.date, today)], { day });
    const values = { day, when, opponent: game.opponent, location: game.location.toLowerCase(), sign_off: signOff };
    return { subject: BVRUtilities.fill(wording.subject, values), body: BVRUtilities.fill(wording.body, values).trim() };
  }

  create(now: Date = new Date()): void {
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

  #pickGame(calendar: GameCalendar, now: Date): CalendarGame | undefined {
    const { pickGame, wording, count, daysAhead } = this.#settings;
    const games = calendar.upcoming(now, { count, daysAhead });
    const picked = GameCalendar.pick(this.#ui, games, { menuSettings: pickGame, button: wording.button });
    if (picked == undefined) return undefined;
    return picked.game ?? this.#gameOnPickedDate(calendar);
  }

  #gameOnPickedDate(calendar: GameCalendar): CalendarGame | undefined {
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
