if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");
if (typeof MarkdownSections == "undefined") require("shared/libraries/MarkdownSections.js");
if (typeof Template == "undefined") require("modules/cp/templates/Template.js");

class GameEditor {
  #game: Game;

  constructor(game: Game) {
    this.#game = game;
  }

  get #ui(): UIService<BVRUISections> {
    return this.#game.ui;
  }

  get #season(): Season {
    return this.#game.team.season;
  }

  // **********************
  // Public Functions
  // **********************

  edit(): void {
    const game = this.#game;
    if (!this.#season.ensureCurrentSeason() || !this.#season.ensureDatedGames()) return;

    const settings = this.#ui.settingsCopy("editGame");
    if (game.recorded == false || game.draftID == undefined) {
      return this.#ui.displayAppMessage("error", settings.notFoundMessage);
    }

    if (!Template.available(game.tmplSettingsRecordRow?.templateFile, game.tmplSettingsGameReport?.templateFile)) return;

    const oldRow = this.#season.recordRow(game);
    const answers = this.#askGameEdits(settings);
    if (answers == undefined) return;

    const changes = this.#describeGameEdits(answers);
    if (changes.length == 0) return this.#ui.displayAppMessage("info", "Nothing changed.");
    this.#applyGameEdits(answers);

    const reportDraft = DraftsRuntime.findDraft(game.draftID);
    const sentSteps = game.submittedSteps;
    if (sentSteps.message || sentSteps.form) game.readReportComments(reportDraft);
    const notes = this.#rewriteReportDraft(reportDraft, settings.reportSections);
    const recordOutcome = this.#season.rebuildRecordWith(game, oldRow);
    notes.push(...this.#recordNotes(recordOutcome));

    if (!this.#correctSubmission(settings, sentSteps)) return;

    this.#ui.displayAppMessage(this.#editMessageType(recordOutcome, notes), [...changes, ...notes].join(" "));
  }

  // **********************
  // Prompt
  // **********************

  #askGameEdits(settings: BVRUISections["editGame"]): GameEdits | undefined {
    const game = this.#game;
    const { menuSettings, opponentField, locationField, scorePicker } = settings;
    const columns = Game.scoreColumns(game.sport.maxScore);
    opponentField.data.initialText = game.opponent || "";
    locationField.data.selectedValues = game.location ? [game.location] : [];
    scorePicker.data.columns = columns;
    scorePicker.data.selectedRows = this.#recordedScoreRows(game.sport.maxScore);
    menuSettings.menuItems.push(opponentField, locationField, scorePicker);

    const editPrompt = this.#ui.buildMenu(menuSettings);
    if (editPrompt.show() == false) return undefined;

    const values = editPrompt.fieldValues;
    const [location] = values[locationField.data.name] || [];
    const opponent = `${values[opponentField.data.name] || ""}`.trim();
    return {
      opponent: opponent == "" ? game.opponent : opponent,
      location: location || game.location,
      score: values[scorePicker.data.name].map((row: number, i: number) => columns[i][row]),
    };
  }

  #recordedScoreRows(maxScore: number): number[] {
    const game = this.#game;
    if (game.score == undefined) return game.selectedRows;
    return game.score.map((value) => Math.min(Math.max(Number(value) || 0, 0), maxScore));
  }

  // **********************
  // Changes
  // **********************

  #describeGameEdits({ opponent, location, score }: GameEdits): string[] {
    const game = this.#game;
    const changes: string[] = [];
    if (opponent != game.opponent) changes.push(`Opponent ${game.opponent} → ${opponent}.`);
    if (location != game.location) changes.push(`Location ${game.location} → ${location}.`);

    const fullScore = score.join(" - ");
    if (fullScore != game.fullScore) {
      const result = Game.winLoseOrDraw(score);
      const resultText = result == game.result ? `still a ${result}` : `now a ${result}`;
      changes.push(`Score ${game.fullScore} → ${fullScore}, ${resultText}.`);
    }
    return changes;
  }

  #applyGameEdits({ opponent, location, score }: GameEdits): void {
    const game = this.#game;
    game.opponent = opponent;
    game.location = location;
    game.score = score;
    game.result = Game.winLoseOrDraw(score);
  }

  #rewriteReportDraft(reportDraft: Draft, headings: string[]): string[] {
    const rendered = new Template(this.#game.tmplSettingsGameReport).content.split("\n");
    const { lines, missing } = MarkdownSections.transplant(reportDraft.content.split("\n"), rendered, headings);

    reportDraft.content = lines.join("\n");
    reportDraft.update();
    if (missing.length == 0) return [];
    const names = missing.map((heading) => heading.replace(/^#+\s*/, ""));
    return [`Not found in the report, so not updated: ${names.join(", ")}.`];
  }

  // **********************
  // Results
  // **********************

  #recordNotes(outcome: RecordRebuildOutcome | undefined): string[] {
    const notes: Partial<Record<RecordRebuildOutcome, string>> = {
      declined: "The season record draft was not updated.",
      missing: "The season record draft could not be found, so it was not updated.",
      noTable: "The season record draft has no table, so it was not updated.",
    };
    const note = outcome == undefined ? undefined : notes[outcome];
    return note == undefined ? [] : [note];
  }

  #editMessageType(recordOutcome: RecordRebuildOutcome | undefined, notes: string[]): AppMessageType {
    if (recordOutcome == "missing" || recordOutcome == "noTable") return "error";
    if (notes.length > 0) return "warning";
    return "success";
  }

  #correctSubmission({ resendTextsPrompt, reviewFormsPrompt }: BVRUISections["editGame"], sentSteps: GameReportSteps): boolean {
    const game = this.#game;
    const resend = sentSteps.message && game.msgSettings != undefined && this.#ui.yesNoPrompt({ ...resendTextsPrompt }) == "yes";
    if (resend && !game.sendMessages()) return false;
    if (!sentSteps.form || game.googleFormSettings == undefined || game.googleFormSettings.length == 0) return true;
    if (this.#ui.yesNoPrompt({ ...reviewFormsPrompt }) != "yes") return true;

    game.resolveGoogleForms().forEach((gform) => game.submitGoogleForm({ ...gform, postData: false }));
    return true;
  }
}
