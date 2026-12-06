if (typeof SeasonSetup == "undefined") require("modules/bvr/core/SeasonSetup.js");
if (typeof SeasonForm == "undefined") require("modules/bvr/core/SeasonForm.js");

class SeasonEditor {
  #season: Season;
  #setup: SeasonSetup;
  #form: SeasonForm;

  constructor(season: Season, setup: SeasonSetup) {
    this.#season = season;
    this.#setup = setup;
    this.#form = new SeasonForm(season);
  }

  get #ui(): UIService<BVRUISections> {
    return this.#season.ui;
  }

  get #team(): Team {
    return this.#season.team;
  }

  get #store(): TeamFileStore {
    return this.#season.store;
  }

  get #links(): SeasonFormLinks {
    return this.#season.seasonFormLinks;
  }

  // **********************
  // Public Functions
  // **********************

  edit(): void {
    const season = this.#season;
    const entry = season.ensureCurrentSeason() ? season.currentSeasonData : undefined;
    if (entry == undefined) return;

    this.#links.liftSeasonLinks(season.currentSeasonID);
    const answers = this.#askSeasonEdits(entry);
    if (answers == undefined) return;

    const values = this.#form.read(answers);
    const changes = this.#seasonEdits(entry, values);
    const plans = entry.practicePlans || {};
    if (changes.startDate != undefined && Object.keys(plans).length > 0 && !this.#confirmStartDateChange()) {
      return this.#ui.displayAppMessage("info", "Nothing was changed.");
    }
    if (changes.clearedForms.length > 0 && !this.#confirmClearLinks(changes.clearedForms)) {
      changes.clearedForms = [];
    }

    const { changed, seasonChanged, sharedChanged } = this.#applySeasonEdits(entry, changes);
    const roster = values.newRoster ? this.#setup.createAttendanceDraft(season.currentSeasonLabel) : undefined;
    if (roster?.templateMissing) return;
    if (roster != undefined) {
      this.#store.updateSeason(season.currentSeasonID, { attendanceDraftID: roster.draftID });
      changed.push("roster draft");
    }
    if (changed.length == 0) return this.#ui.displayAppMessage("info", "Nothing changed.");

    if (sharedChanged) season.formLinks.save();
    if (seasonChanged || roster != undefined) this.#store.save();
    if (roster != undefined) season.bvr.pinDraft(roster.draft);
    this.#ui.displayAppMessage("success", `Updated ${season.currentSeasonLabel}: ${changed.join(", ")}.`);
  }

  // **********************
  // Prompt
  // **********************

  #askSeasonEdits(entry: SeasonData): SeasonFormAnswers | undefined {
    return SeasonSetup.askUpToThreeTimes<SeasonFormAnswers>(
      (previous) => this.#showEditSeasonPrompt(entry, previous),
      (answers) => this.#form.initialsAreKnown(answers),
    );
  }

  #showEditSeasonPrompt(entry: SeasonData, previous: SeasonFormAnswers | undefined): SeasonFormAnswers | undefined {
    const { menuSettings, noRosterText } = this.#ui.settingsCopy("editSeason");
    const seed: SeasonFormSeed = { entry, label: this.#season.currentSeasonLabel ?? "", term: this.#season.term, noRosterText };
    menuSettings.menuItems.push(...this.#form.fields(seed, previous));

    const seasonPrompt = this.#ui.buildMenu(menuSettings);
    if (seasonPrompt.show() == false) return undefined;
    return seasonPrompt.fieldValues as SeasonFormAnswers;
  }

  #confirmStartDateChange(): boolean {
    const { startDateWarning } = this.#ui.settings("editSeason");
    return this.#ui.yesNoPrompt({ ...startDateWarning }) == "yes";
  }

  #confirmClearLinks(formNames: string[]): boolean {
    const { clearLinksPrompt } = this.#ui.settings("editSeason");
    const titles = formNames.map((formName) => this.#season.formTitle(formName)).join(", ");
    return this.#ui.yesNoPrompt({ ...clearLinksPrompt, menuMessage: `${clearLinksPrompt.menuMessage}\n\n${titles}` }) == "yes";
  }

  // **********************
  // Changes
  // **********************

  #seasonEdits(entry: SeasonData, values: SeasonFormValues): SeasonEdits {
    const edits: SeasonEdits = this.#linkEdits(entry, values);
    if (values.label != "" && values.label != entry.label) edits.label = values.label;
    if (values.startDate != entry.startDate) edits.startDate = values.startDate;
    if (this.#differs(values.endDate, entry.endDate)) edits.endDate = values.endDate;
    if (this.#differs(values.recipients, entry.recipients)) edits.recipients = values.recipients;
    if (this.#differs(values.coaches, entry.coaches)) edits.coaches = values.coaches;
    if (this.#differs(values.ccStaff, entry.ccStaff)) edits.ccStaff = values.ccStaff;
    return edits;
  }

  #differs(typed: unknown, saved: unknown): boolean {
    return JSON.stringify(typed) != JSON.stringify(saved == undefined ? null : saved);
  }

  #linkEdits(entry: SeasonData, values: SeasonFormValues): SeasonEdits {
    const edits: SeasonEdits = { links: {}, clearedForms: [] };
    const term = this.#season.term;
    for (const formName of this.#team.formNames) {
      const effective = this.#links.effective(formName, entry.formURLs, term).url;
      const typed = values.links[formName];
      if (values.blankForms.includes(formName) && effective) edits.clearedForms.push(formName);
      if (typed != undefined && typed != effective) edits.links[formName] = typed;
    }
    return edits;
  }

  #applySeasonEdits(entry: SeasonData, edits: SeasonEdits): AppliedSeasonEdits {
    const changed: string[] = [];
    const fields: Partial<SeasonData> = {};
    if (edits.label != undefined) {
      fields.label = edits.label;
      changed.push("name");
    }
    if (edits.startDate != undefined) {
      fields.startDate = edits.startDate;
      changed.push("first day");
    }
    if (edits.endDate !== undefined) {
      fields.endDate = edits.endDate;
      changed.push("last day");
    }
    if (edits.recipients !== undefined) {
      fields.recipients = edits.recipients;
      changed.push("recipients");
    }
    if (edits.coaches !== undefined) {
      fields.coaches = edits.coaches;
      changed.push("coaches");
    }
    if (edits.ccStaff !== undefined) {
      fields.ccStaff = edits.ccStaff;
      changed.push("team email CC");
    }
    let seasonChanged = changed.length > 0;

    const term = this.#season.term;
    const formURLs = { ...(entry.formURLs || {}) };
    const placed = this.#links.place(term, formURLs, edits.links);
    for (const formName of Object.keys(edits.links)) {
      const title = this.#season.formTitle(formName);
      changed.push(formName in placed.season ? `${title} link` : `${title} link (shared)`);
    }
    Object.assign(formURLs, placed.season);
    if (Object.keys(placed.season).length > 0) seasonChanged = true;
    let sharedChanged = placed.shared.length > 0;

    for (const formName of edits.clearedForms) {
      if (formURLs[formName]) {
        delete formURLs[formName];
        seasonChanged = true;
      }
      if (term != undefined && this.#season.formLinks.link(term, formName)) {
        this.#season.formLinks.clearLink(term, formName);
        sharedChanged = true;
      }
      changed.push(`${this.#season.formTitle(formName)} link`);
    }
    if (seasonChanged) this.#store.updateSeason(this.#season.currentSeasonID, { ...fields, formURLs });
    return { changed, seasonChanged, sharedChanged };
  }
}
