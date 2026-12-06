if (typeof TestGameStore == "undefined") require("modules/bvr/storage/TestGameStore.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");

class GameReportTest implements GameReportTarget {
  #dependencies: BVRDependencies;
  #store: TestGameStore | undefined;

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

    const game = this.findOrCreateGame();
    if (game == undefined) return;
    game.submitReport(this);
  }

  findOrCreateGame(): Game | undefined {
    const saved = this.store.game(this.#team.id);
    if (saved != undefined && GameReportTest.#reportIsKept(saved.draftID)) {
      return Game.fromJSON(this.#dependencies, saved);
    }
    return this.#createGame();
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
    this.store.saveGame(this.#team.id, game.toJSON());
  }

  static #reportIsKept(draftID: string | undefined): boolean {
    const report = draftID == undefined ? undefined : Draft.find(draftID);
    return report != undefined && !report.isTrashed;
  }

  #createGame(): Game | undefined {
    const { game: setup, mark, messages } = this.#wording;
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
    this.save(game);
    report.activate();
    this.#ui.displayAppMessage("info", messages.created);
    return game;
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
