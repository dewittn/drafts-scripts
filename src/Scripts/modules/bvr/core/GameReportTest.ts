if (typeof TestGameStore == "undefined") require("modules/bvr/storage/TestGameStore.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");

class GameReportTest implements GameReportTarget {
  #dependencies: BVRDependencies;
  #store: TestGameStore | undefined;
  #stepRan = false;

  constructor(dependencies: BVRDependencies) {
    this.#dependencies = dependencies;
  }

  get #bvr(): BVR {
    return this.#dependencies.bvr;
  }

  get #team(): Team {
    return this.#dependencies.team;
  }

  get #ui(): UIService<BVRUISections> {
    return this.#bvr.ui;
  }

  get #wording(): BVRUISections["gameReportTest"] {
    return this.#ui.settings("gameReportTest");
  }

  get store(): TestGameStore {
    if (!this.#store) this.#store = this.#loadStore();
    return this.#store;
  }

  set store(value: TestGameStore) {
    this.#store = value;
  }

  submit(): void {
    if (!this.#team.season.ensureCurrentSeason()) return;

    const continued = this.continuedGame();
    const game = continued ?? this.createGame();
    if (game == undefined) return;

    const before = game.submittedSteps;
    game.submitReport(this);
    this.#trashAndOpenReport(game.draftID);

    const run = { isNew: continued == undefined, before, after: game.submittedSteps, stepRan: this.#stepRan };
    const { summary } = this.#wording;
    this.#ui.showPages([{ menuTitle: summary.menuTitle, menuMessage: GameReportTest.summary(summary, run) }]);
  }

  continuedGame(): Game | undefined {
    const saved = this.store.game(this.#team.id);
    if (saved == undefined || !DraftsRuntime.isOpenDraft(saved.draftID)) return undefined;
    return Game.fromJSON(this.#dependencies, saved);
  }

  createGame(): Game | undefined {
    const { game: setup, mark } = this.#wording;
    const today = new Date();
    const game = Game.fromJSON(this.#dependencies, {
      ...setup,
      date: today,
      formattedDate: this.#bvr.formatDateMDY(today),
      result: Game.winLoseOrDraw(setup.score),
      recorded: true,
    });

    const report = this.#markedReport(game, mark);
    if (report == undefined) return undefined;

    game.draftID = report.draftID;
    this.#saveGame(game);
    return game;
  }

  messages(game: Game): BVRMessage[] | undefined {
    const messages = game.gameReportMessages();
    if (messages == undefined) return undefined;

    const contacts = messages.map((message) => this.#headCoachContact(message.contactField));
    const missing = contacts.findIndex((contact) => contact == undefined);
    if (missing != -1) return this.#stopForContact(messages[missing].contactField);

    return messages.map((message, index) => message.addressedTo(contacts[index] as string));
  }

  forms(game: Game): GoogleFormSubmission[] {
    return game.resolveGoogleForms().map((form) => ({ ...form, postData: false }));
  }

  save(game: Game): void {
    this.#stepRan = true;
    this.#saveGame(game);
  }

  static summary(wording: GameReportTestSummary, run: GameReportTestRun): string {
    const doneBefore = Game.reportSteps.filter((step) => run.before[step]);
    const doneLine = BVRUtilities.fill(wording.doneBefore, { steps: doneBefore.map((step) => wording.steps[step].name).join(", ") });
    return [
      run.isNew ? wording.newGame : wording.continuedGame,
      ...(doneBefore.length == 0 ? [] : [doneLine]),
      ...GameReportTest.#outcomes(wording, run),
      wording.next,
    ].join("\n");
  }

  static #outcomes(wording: GameReportTestSummary, { before, after, stepRan }: GameReportTestRun): string[] {
    if (!stepRan) return [wording.stopped];

    const ranNow = Game.reportSteps.filter((step) => !before[step]);
    if (ranNow.length == 0) return [wording.repeated];
    return ranNow.map((step) => wording.steps[step][after[step] ? "done" : "notDone"]);
  }

  #saveGame(game: Game): void {
    this.store.saveGame(this.#team.id, game.toJSON());
  }

  #trashAndOpenReport(draftID: string | undefined): void {
    const report = draftID == undefined ? undefined : DraftsRuntime.findDraft(draftID);
    if (report == undefined) return;

    report.isTrashed = true;
    report.update();
    if (DraftsRuntime.isOpenDraft(draftID)) return;
    editor.load(report);
    editor.activate();
  }

  #markedReport(game: Game, { flag, tags = [] }: DraftMark): Template | undefined {
    if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
    const report = new Template(game.tmplSettingsGameReport);
    if (report.templateMissing) return undefined;

    tags.forEach((tag) => report.draft.addTag(tag));
    return report.flag(flag).archive().save();
  }

  #headCoachContact(field: MessageContactField): string | undefined {
    const head = this.#team.coaches.head;
    if (head == undefined) return undefined;
    return this.#bvr.staff.detail(head, field) || undefined;
  }

  #stopForContact(field: MessageContactField): undefined {
    const head = this.#team.coaches.head;
    const { noHeadCoach, noContact } = this.#wording.messages;
    const message = head == undefined ? noHeadCoach : noContact;
    return this.#ui.displayAppMessage("error", BVRUtilities.fill(message, { team: this.#team.name, initials: head, field }));
  }

  #loadStore(): TestGameStore {
    try {
      return TestGameStore.load(this.#bvr.gameReportTestFile);
    } catch (error) {
      const message = `${error instanceof Error ? error.message : error}. Nothing was changed. If iCloud is still syncing, wait and try again.`;
      this.#ui.displayAppMessage("error", message);
      throw new Error(message);
    }
  }
}
