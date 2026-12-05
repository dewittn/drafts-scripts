class Season {
  #bvr: BVR | undefined;
  #team: Team | undefined;
  #tmplSettings: TeamTemplateSettings | undefined;
  #store: SeasonStore | undefined;
  #formLinks: FormLinkStore | undefined;
  #seasonFormLinks: SeasonFormLinks | undefined;
  #dependencies: BVRDependencies | undefined;
  declare recordsDraft: Draft | undefined;

  constructor(dependencies?: BVRDependencies) {
    this.#dependencies = dependencies;

    if (dependencies != undefined) {
      this.#bvr = dependencies.bvr;
      this.#team = dependencies.team;
      this.#tmplSettings = dependencies.tmplSettings;
    }
  }

  // **********************
  // Getters/Setters
  // **********************

  get bvr(): BVR {
    if (!this.#bvr && this.#dependencies == undefined) {
      if (typeof BVR == "undefined") require("modules/bvr/core/BVR.js");
      this.#bvr = new BVR();
    }
    return this.#bvr;
  }

  get team(): Team {
    if (!this.#team && this.#dependencies == undefined) {
      if (typeof Team == "undefined") require("modules/bvr/core/Team.js");
      this.#team = new Team();
    }
    return this.#team;
  }

  get store(): SeasonStore {
    if (!this.#store) this.#store = this.#selectStore();
    return this.#store;
  }

  set store(value: SeasonStore) {
    this.#store = value;
  }

  get formLinks(): FormLinkStore {
    if (!this.#formLinks) {
      if (typeof FormLinkStore == "undefined") require("modules/bvr/storage/FormLinkStore.js");
      try {
        this.#formLinks = FormLinkStore.load(this.bvr.formLinksFile);
      } catch (error) {
        const message = `${error instanceof Error ? error.message : error}. Nothing was changed. If iCloud is still syncing, wait and try again.`;
        this.ui.displayAppMessage("error", message);
        throw new Error(message);
      }
    }
    return this.#formLinks;
  }

  set formLinks(value: FormLinkStore) {
    this.#formLinks = value;
  }

  get seasonFormLinks(): SeasonFormLinks {
    if (!this.#seasonFormLinks) {
      if (typeof SeasonFormLinks == "undefined") require("modules/bvr/utils/SeasonFormLinks.js");
      this.#seasonFormLinks = new SeasonFormLinks(this);
    }
    return this.#seasonFormLinks;
  }

  get term(): string | undefined {
    if (!this.usesTeamFile) return undefined;
    if (typeof FormLinkStore == "undefined") require("modules/bvr/storage/FormLinkStore.js");
    return FormLinkStore.termFor(this.currentSeasonID);
  }

  get usesTeamFile(): boolean {
    return this.store.isTeamFile;
  }

  get ui(): UIService<BVRUISections> {
    return this.bvr.ui;
  }

  get globalTemplateTags(): TemplateTags {
    return this.bvr.globalTags;
  }

  get defaultDraftTags(): string[] {
    return [this.team.defaultTag];
  }

  get recordsFile(): string {
    return this.bvr.recordsFile;
  }

  get teamFilePath(): string {
    return this.bvr.teamFilePath(this.teamID);
  }

  get teamID(): string {
    return this.team.id;
  }

  get teamName(): string {
    return this.team.name;
  }

  get currentSeasonID(): string | number | null {
    return this.store.seasonID;
  }

  get currentSeasonLabel(): string | null {
    return this.store.label;
  }

  get currentSeasonData(): SeasonData | LegacySeasonData | undefined {
    return this.store.season;
  }

  get currentSeasonRecord(): GameRecord[] {
    return this.store.games;
  }

  set currentSeasonRecord(arry: GameRecord[]) {
    this.store.games = arry;
  }

  get seasonRecordDraftID(): string | undefined {
    return this.store.seasonRecordDraftID;
  }

  get startDate(): string | undefined {
    const seasonStart = this.store.startDate;
    return seasonStart != undefined ? seasonStart : this.team.startDate;
  }

  get gblTmplSettings(): GlobalTemplateSettings {
    return this.team.gblTmplSettings;
  }

  get tmplSettingsSeasonRecord(): TmplSettings {
    if (typeof TmplSettings == "undefined") require("modules/bvr/utils/TmplSettings.js");
    return new TmplSettings(
      this.gblTmplSettings,
      this.#tmplSettings?.seasonRecord,
    );
  }

  // **********************
  // Public Functions
  // **********************

  ensureCurrentSeason(): boolean {
    if (this.currentSeasonData != undefined) return true;

    this.ui.displayAppMessage(
      "error",
      `${this.teamName} has no current season. Run Start New Season first.`,
    );
    return false;
  }

  ensureFormURL(formName: string): string | undefined {
    const links = this.seasonFormLinks;
    if (this.usesTeamFile) links.liftSeasonLinks(this.currentSeasonID);

    const effective = links.effective(formName, this.store.formURLs, this.term);
    if (effective.url) return effective.url;

    const url = this.promptForFormURL(formName);
    if (url == undefined) return undefined;
    const placed = links.place(this.term, this.store.formURLs, { [formName]: url });
    if (placed.shared.length > 0) this.formLinks.save();
    if (formName in placed.season) this.store.saveFormURL(formName, url);
    return url;
  }

  updateWith(game: Game): void {
    if (game == undefined) {
      return this.ui.displayAppMessage("error", "Game data missing!");
    }
    if (!this.ensureCurrentSeason()) return;
    game.appended = this.#appendToRecordsDraft(game);
    this.#saveRecordsData(game);
  }

  rebuildRecordWith(game: Game, oldRow: string): RecordRebuildOutcome | void {
    if (game == undefined) {
      return this.ui.displayAppMessage("error", "Game data missing!");
    }
    if (!this.ensureCurrentSeason()) return undefined;
    const outcome = this.#rebuildRecordsDraft(game, oldRow);
    this.#saveRecordsData(game);
    return outcome;
  }

  recordRow(game: Game): string {
    if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
    return new Template(game.tmplSettingsRecordRow).content;
  }

  startNewSeason(): void {
    if (typeof SeasonSetup == "undefined") require("modules/bvr/core/SeasonSetup.js");
    return new SeasonSetup(this, this.#tmplSettings).start();
  }

  editCurrentSeason(): void {
    if (typeof SeasonSetup == "undefined") require("modules/bvr/core/SeasonSetup.js");
    if (typeof SeasonEditor == "undefined") require("modules/bvr/core/SeasonEditor.js");
    return new SeasonEditor(this, new SeasonSetup(this, this.#tmplSettings)).edit();
  }

  // **********************
  // Forms (also used by SeasonSetup and SeasonEditor)
  // **********************

  formTitle(formName: string): string {
    return this.team.form(formName).title || formName;
  }

  promptForFormURL(formName: string, seasonLabel: string | null = this.currentSeasonLabel): string | undefined {
    if (typeof GoogleForm == "undefined") require("modules/bvr/services/GoogleForm.js");
    const section = this.ui.settingsCopy("formURLPrompt");
    const { menuSettings, urlField } = section;
    const title = this.formTitle(formName);
    menuSettings.menuMessage = `${menuSettings.menuMessage}\n\n${title}, ${seasonLabel}`;
    menuSettings.menuItems.push(urlField);

    const urlPrompt = this.ui.buildMenu(menuSettings);
    if (urlPrompt.show() == false) return undefined;

    const pasted = `${urlPrompt.fieldValues[urlField.data.name] || ""}`.trim();
    if (pasted == "") return undefined;

    const url = GoogleForm.baseURL(pasted);
    if (url == undefined) {
      this.ui.displayAppMessage("info", `That is not a link, so the ${title} link was not saved.`);
    }
    return url;
  }

  // **********************
  // Private Functions
  // **********************

  #selectStore(): SeasonStore {
    if (typeof TeamFileStore == "undefined") require("modules/bvr/storage/TeamFileStore.js");
    let teamFile;
    try {
      teamFile = TeamFileStore.load(this.teamFilePath);
    } catch (error) {
      const message = `${error instanceof Error ? error.message : error}. Nothing was changed. If iCloud is still syncing, wait and try again; otherwise restore it from ~/Backups/drafts-bvr.`;
      this.ui.displayAppMessage("error", message);
      throw new Error(message);
    }
    if (teamFile != undefined) return teamFile;

    this.ui.displayAppMessage(
      "info",
      `${this.teamName} has not been migrated to a team file yet. Using records.json.`,
    );
    return this.#legacyStore();
  }

  #legacyStore(): LegacySeasonStore {
    if (typeof LegacySeasonStore == "undefined") require("modules/bvr/storage/LegacySeasonStore.js");
    return new LegacySeasonStore({
      teamID: this.teamID,
      year: new Date().getFullYear(),
      startDate: this.team.startDate,
      loadRecords: () => {
        if (typeof DataFile == "undefined") require("modules/cp/filesystems/CloudFS.js");
        return new DataFile(this.recordsFile);
      },
      loadPracticePlans: () => this.bvr.ppData,
    });
  }

  #appendToRecordsDraft(game: Game): boolean {
    if (game.appended == true) return true;
    if (
      this.seasonRecordDraftID == undefined ||
      game.tmplSettingsRecordRow == undefined
    ) {
      this.ui.displayAppMessage("error", "Game could not be appended.");
      return false;
    }

    if (typeof SeasonRecordTable == "undefined") require("modules/bvr/utils/SeasonRecordTable.js");
    if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");
    if (this.recordsDraft == undefined) {
      this.recordsDraft = DraftsRuntime.findDraft(this.seasonRecordDraftID);
    }

    this.recordsDraft.append(this.recordRow(game));
    const tally = SeasonRecordTable.tally(this.#gamesWith(game));
    this.recordsDraft.content = SeasonRecordTable.withTally(this.recordsDraft.content.split("\n"), tally).join("\n");
    this.recordsDraft.update();
    return true;
  }

  #rebuildRecordsDraft(game: Game, oldRow: string): RecordRebuildOutcome {
    if (typeof SeasonRecordTable == "undefined") require("modules/bvr/utils/SeasonRecordTable.js");
    const recordsDraft = this.#findRecordsDraft();
    if (recordsDraft == undefined) return "missing";

    const written = this.#recordedGames(game);
    const rows = written.map(({ game: rowGame }) => this.recordRow(rowGame));
    const rebuilt = SeasonRecordTable.rebuild(recordsDraft.content.split("\n"), rows, [oldRow]);
    if (rebuilt == undefined) return "noTable";
    if (rebuilt.vanished.length > 0 && !this.#confirmRemoveRows(rebuilt.vanished)) return "declined";

    const tally = SeasonRecordTable.tally(written.map(({ game: rowGame }) => rowGame));
    recordsDraft.content = SeasonRecordTable.withTally(rebuilt.lines, tally).join("\n");
    recordsDraft.update();
    written.forEach(({ entry, game: rowGame }) => {
      entry.appended = true;
      rowGame.appended = true;
    });
    return "rebuilt";
  }

  #recordedGames(editedGame: Game): { entry: GameRecord; game: Game }[] {
    if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
    return this.currentSeasonRecord
      .map((entry) => {
        const isEdited = entry.draftID != undefined && entry.draftID == editedGame.draftID;
        return { entry, game: isEdited ? editedGame : Game.fromJSON(this.#dependencies, entry) };
      })
      .filter(({ game }) => game.recorded);
  }

  #findRecordsDraft(): Draft | undefined {
    if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");
    const draftID = this.seasonRecordDraftID;
    if (draftID == undefined) return undefined;
    return DraftsRuntime.findDraft(draftID);
  }

  #confirmRemoveRows(rows: string[]): boolean {
    const { removeRowsPrompt } = this.ui.settings("editGame");
    const count = rows.length == 1 ? "1 row" : `${rows.length} rows`;
    const menuMessage = `${removeRowsPrompt.menuMessage}\n\n${count}:\n${rows.join("\n")}`;
    return this.ui.yesNoPrompt({ ...removeRowsPrompt, menuMessage }) == "yes";
  }

  #saveRecordsData(game: Game): void {
    if (game == undefined) {
      return this.ui.displayAppMessage(
        "error",
        "Season record could not be saved.",
      );
    }

    this.currentSeasonRecord = this.#gamesWith(game);
    this.store.save();
  }

  #gamesWith(game: Game): GameRecord[] {
    const games = this.currentSeasonRecord;
    const index = games.findIndex((recordItem) => recordItem.draftID == game.draftID);
    if (index == -1) return [...games, game.toJSON()];
    return games.map((recordItem, i) => (i == index ? game.toJSON() : recordItem));
  }
}
