class GameReportSubmission {
  static shortcutName = "Complete Game Day Tasks";
  static seasonRecord: GameReportTarget = {
    messages: (game) => game.gameReportMessages(),
    forms: (game) => game.resolveGoogleForms(),
    save: (game) => game.updateSeasonRecord(),
  };
  #game: Game;
  #target: GameReportTarget;

  constructor(game: Game, target: GameReportTarget = GameReportSubmission.seasonRecord) {
    this.#game = game;
    this.#target = target;
  }

  get #ui(): UIService<BVRUISections> {
    return this.#game.ui;
  }

  submit(): void {
    const season = this.#game.team.season;
    if (!season.ensureCurrentSeason() || !season.ensureDatedGames()) return;

    const steps = this.#stepsToRun();
    if (steps.length == 0) return;

    const reportDraft = this.#findReportDraft();
    if (reportDraft == undefined) return;
    this.#game.readReportComments(reportDraft);

    const runners = this.#prepare(steps);
    if (runners == undefined) return;

    runners.forEach(({ step, run }) => this.#runStep(step, run));
  }

  #stepsToRun(): GameReportStep[] {
    if (this.#game.submitted) return this.#askStepsToResubmit();

    const done = this.#game.submittedSteps;
    return Game.reportSteps.filter((step) => !done[step]);
  }

  #askStepsToResubmit(): GameReportStep[] {
    const { stepLabels, stepsField, menuSettings } = this.#ui.settingsCopy("resubmitGameReport");
    stepsField.data.values = Game.reportSteps.map((step) => stepLabels[step]);
    stepsField.data.selectedValues = [];
    menuSettings.menuItems.push(stepsField);

    const prompt = this.#ui.buildMenu(menuSettings);
    if (prompt.show() == false) return [];

    const ticked: string[] = prompt.fieldValues[stepsField.data.name] ?? [];
    return Game.reportSteps.filter((step) => ticked.includes(stepLabels[step]));
  }

  #findReportDraft(): Draft | undefined {
    const draftID = this.#game.draftID;
    const reportDraft = draftID == undefined ? undefined : Draft.find(draftID);
    if (reportDraft != undefined) return reportDraft;

    return this.#ui.displayAppMessage("error", "gameReportDraft could not be found", { draftID });
  }

  #prepare(steps: GameReportStep[]): { step: GameReportStep; run: () => boolean }[] | undefined {
    const messages = steps.includes("message") ? this.#target.messages(this.#game) : [];
    if (messages == undefined) return undefined;

    const forms = steps.includes("form") ? this.#target.forms(this.#game) : [];
    const everyFormHasLink = forms.length == this.#formCount;
    const runs: Record<GameReportStep, () => boolean> = {
      message: () => Game.sendAll(messages),
      form: () => this.#submitForms(forms) && everyFormHasLink,
      shortcut: () => Shortcut.create(GameReportSubmission.shortcutName, "").run(),
    };
    return steps.map((step) => ({ step, run: runs[step] }));
  }

  get #formCount(): number {
    return (this.#game.googleFormSettings ?? []).length;
  }

  #submitForms(forms: GoogleFormSubmission[]): boolean {
    const answers = forms.map((form) => this.#game.submitGoogleForm(form));
    return answers.every((submitted) => submitted);
  }

  #runStep(step: GameReportStep, run: () => boolean): void {
    if (run()) this.#game.finishStep(step);
    this.#target.save(this.#game);
  }
}
