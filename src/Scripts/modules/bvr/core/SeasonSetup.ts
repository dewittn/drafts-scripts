if (typeof TeamFileStore == "undefined") require("modules/bvr/storage/TeamFileStore.js");
if (typeof FormLinkStore == "undefined") require("modules/bvr/storage/FormLinkStore.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");
if (typeof SeasonForm == "undefined") require("modules/bvr/core/SeasonForm.js");
if (typeof Template == "undefined") require("modules/cp/templates/Template.js");

class SeasonSetup {
  #season: Season;
  #tmplSettings: TeamTemplateSettings;
  #form: SeasonForm;

  constructor(season: Season, tmplSettings: TeamTemplateSettings) {
    this.#season = season;
    this.#tmplSettings = tmplSettings;
    this.#form = new SeasonForm(season);
  }

  static askUpToThreeTimes<Answer>(ask: (previous: Answer | undefined) => Answer | undefined, isAccepted: (answer: Answer) => boolean): Answer | undefined {
    let previous: Answer | undefined;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const answer = ask(previous);
      if (answer == undefined) return undefined;
      if (isAccepted(answer)) return answer;
      previous = answer;
    }
    return undefined;
  }

  get #ui(): UIService<BVRUISections> {
    return this.#season.ui;
  }

  get #bvr(): BVR {
    return this.#season.bvr;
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

  get #messages(): BVRUISections["startNewSeason"]["messages"] {
    return this.#ui.settings("startNewSeason").messages;
  }

  // **********************
  // Public Functions
  // **********************

  start({ dryRun = false }: { dryRun?: boolean } = {}): void {
    if (!Template.available(this.#season.tmplSettingsSeasonRecord.templateFile, this.#tmplSettings.attendance.templateFile)) return;
    const answers = this.#promptForNewSeason();
    if (answers == undefined) return;

    const seasonID = this.#typedSeasonID(answers);
    const values = this.#form.read(answers);
    const existing = this.#store.seasonFor(seasonID);
    if (dryRun) return this.#showDryRun(seasonID, values, existing);
    if (existing != undefined) return this.#completeExistingSeason(seasonID, values, existing);
    this.#addSeason(seasonID, values);
  }

  createAttendanceDraft(seasonLabel: string | null): Template {
    if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
    const { templateFile } = this.#tmplSettings.attendance;
    const roster = new Template({
      templateFile,
      draftTags: this.#season.defaultDraftTags,
      templateTags: { team_abbr: this.#team.abbr, season_label: seasonLabel },
    });
    roster.save();
    return roster;
  }

  // **********************
  // Starting a season
  // **********************

  #addSeason(seasonID: string, values: SeasonFormValues): void {
    const rosterBefore = this.#team.attendanceDraftID;
    const label = this.#seasonLabel(seasonID, values);
    const newLinks = this.#changedLinks(seasonID, this.#withoutShownLinks(seasonID, values.links));
    const { startDate, endDate, recipients, coaches, ccStaff } = values;
    this.#store.addSeason(seasonID, {
      label, startDate, endDate, recipients, coaches, ccStaff,
      formURLs: this.#placeLinks(seasonID, {}, newLinks),
    });
    this.#store.setCurrentSeason(seasonID);
    this.#createSeasonRecordDraft();
    this.#settleAttendanceDraft(seasonID, this.#keptRoster(rosterBefore, values), label);
  }

  #completeExistingSeason(seasonID: string, values: SeasonFormValues, entry: SeasonData): void {
    const wasCurrent = this.#season.currentSeasonID == seasonID;
    const hadDraft = Boolean(entry.seasonRecordDraftID);
    const filledStartDate = !entry.startDate;
    this.#links.liftSeasonLinks(seasonID);
    const savedURLs = entry.formURLs || {};
    const missingLinks = this.#missingLinks(seasonID, savedURLs, this.#withoutShownLinks(seasonID, values.links));
    const newURLs = this.#placeLinks(seasonID, savedURLs, missingLinks);
    const addedURLs = Object.keys(newURLs).length > 0;

    const fields: Partial<SeasonData> = {};
    if (filledStartDate) fields.startDate = values.startDate;
    if (addedURLs) fields.formURLs = { ...savedURLs, ...newURLs };
    this.#store.updateSeason(seasonID, fields);
    const rosterBefore = this.#team.attendanceDraftID;
    const needsRoster = !entry.attendanceDraftID;
    this.#store.setCurrentSeason(seasonID);
    if (!hadDraft || needsRoster) this.#ui.displayAppMessage("info", BVRUtilities.fill(this.#messages.completed, { season: seasonID }));
    if (!hadDraft) this.#createSeasonRecordDraft();
    if (needsRoster) this.#settleAttendanceDraft(seasonID, this.#keptRoster(rosterBefore, values), entry.label || seasonID);
    if (!hadDraft || needsRoster) return;

    if (!wasCurrent || filledStartDate || addedURLs) this.#store.save();
    const message = wasCurrent ? this.#messages.alreadyCurrent : this.#messages.madeCurrent;
    return this.#ui.displayAppMessage("info", BVRUtilities.fill(message, { team: this.#season.teamName, season: seasonID }));
  }

  #createSeasonRecordDraft(): void {
    if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
    const seasonRecordDraft = new Template(this.#season.tmplSettingsSeasonRecord);
    seasonRecordDraft.archive().save();

    this.#store.seasonRecordDraftID = seasonRecordDraft.draftID;
    this.#store.save();

    return this.#ui.displayAppMessage("success", "Season record draft created.");
  }

  #seasonLabel(seasonID: string, values: SeasonFormValues): string {
    return values.label || TeamFileStore.seasonLabel(seasonID);
  }

  // **********************
  // Season prompt
  // **********************

  #promptForNewSeason(): NewSeasonAnswers | undefined {
    return SeasonSetup.askUpToThreeTimes<NewSeasonAnswers>(
      (previous) => this.#showNewSeasonPrompt(previous),
      (answers) => this.#isSeasonName(this.#typedSeasonID(answers)) && this.#form.initialsAreKnown(answers),
    );
  }

  #isSeasonName(seasonID: string): boolean {
    if (TeamFileStore.isValidSeasonID(seasonID)) return true;
    this.#ui.displayAppMessage(
      "info",
      `"${seasonID}" is not a season name. Start with the year, then a name: 2026-winter or 2026-27.`,
    );
    return false;
  }

  #showNewSeasonPrompt(previous: NewSeasonAnswers | undefined): NewSeasonAnswers | undefined {
    const section = this.#ui.settingsCopy("startNewSeason");
    const { menuSettings, seasonIDField, noRosterText } = section;
    seasonIDField.data.initialText = previous ? previous.seasonID : this.#defaultNewSeasonID();
    menuSettings.menuItems.push(seasonIDField, ...this.#form.fields(this.#newSeasonSeed(noRosterText), previous));

    const seasonPrompt = this.#ui.buildMenu(menuSettings);
    if (seasonPrompt.show() == false) return undefined;
    return seasonPrompt.fieldValues as NewSeasonAnswers;
  }

  #newSeasonSeed(noRosterText: string): SeasonFormSeed {
    const outgoing = this.#season.currentSeasonData;
    return {
      entry: {
        startDate: this.#bvr.formatDateYMD(this.#comingMonday()),
        endDate: null,
        formURLs: {},
        recipients: outgoing?.recipients ?? null,
        coaches: outgoing?.coaches,
        ccStaff: outgoing?.ccStaff,
        attendanceDraftID: this.#team.attendanceDraftID ?? null,
      },
      label: "",
      term: this.#shownTerm(),
      noRosterText,
    };
  }

  #typedSeasonID(answers: NewSeasonAnswers): string {
    return `${answers.seasonID || ""}`.trim();
  }

  #defaultNewSeasonID(): string {
    const year = new Date().getFullYear();
    const seasonName = this.#team.seasonName;
    return seasonName ? `${year}-${seasonName}` : `${year}`;
  }

  #comingMonday(today: Date = new Date()): Date {
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const daysAhead = (8 - monday.getDay()) % 7;
    monday.setDate(monday.getDate() + daysAhead);
    return monday;
  }

  // **********************
  // Form links
  // **********************

  #shownTerm(): string | undefined {
    return FormLinkStore.termFor(this.#defaultNewSeasonID());
  }

  #withoutShownLinks(seasonID: string, links: FormURLs): FormURLs {
    const shownTerm = this.#shownTerm();
    if (shownTerm == undefined || FormLinkStore.termFor(seasonID) == shownTerm) return links;

    const shown = (formName: string) => this.#links.effective(formName, {}, shownTerm).url;
    const kept = Object.entries(links).filter(([formName, url]) => url != shown(formName));
    if (kept.length == Object.keys(links).length) return links;

    const shownLabel = TeamFileStore.seasonLabel(shownTerm);
    this.#ui.displayAppMessage("info", BVRUtilities.fill(this.#messages.shownLinksSkipped, { shown: shownLabel, season: seasonID }));
    return Object.fromEntries(kept);
  }

  #changedLinks(seasonID: string, links: FormURLs): FormURLs {
    const term = FormLinkStore.termFor(seasonID);
    return Object.fromEntries(Object.entries(links).filter(([formName, url]) => url != this.#links.effective(formName, {}, term).url));
  }

  #missingLinks(seasonID: string, seasonURLs: FormURLs, links: FormURLs): FormURLs {
    const term = FormLinkStore.termFor(seasonID);
    return Object.fromEntries(Object.entries(links).filter(([formName]) => !this.#links.effective(formName, seasonURLs, term).url));
  }

  #placeLinks(seasonID: string, seasonURLs: FormURLs, links: FormURLs): FormURLs {
    const placed = this.#links.place(FormLinkStore.termFor(seasonID), seasonURLs, links);
    if (placed.shared.length > 0) this.#season.formLinks.save();
    return placed.season;
  }

  // **********************
  // Roster draft
  // **********************

  #keptRoster(rosterBefore: string | undefined, values: SeasonFormValues): string | undefined {
    return values.newRoster ? undefined : rosterBefore;
  }

  #settleAttendanceDraft(seasonID: string, keptRoster: string | undefined, seasonLabel: string): void {
    if (keptRoster) {
      this.#store.updateSeason(seasonID, { attendanceDraftID: keptRoster });
      this.#store.save();
      return;
    }

    const roster = this.createAttendanceDraft(seasonLabel);
    this.#store.updateSeason(seasonID, { attendanceDraftID: roster.draftID });
    this.#store.save();
    this.#bvr.pinDraft(roster.draft);
    this.#ui.displayAppMessage(
      "success",
      `Roster draft for ${seasonLabel} created and opened. Add the players; next season, keep it and run Update Roster to move everyone up a grade.`,
    );
  }

  // **********************
  // Dry run
  // **********************

  #showDryRun(seasonID: string, values: SeasonFormValues, existing: SeasonData | undefined): void {
    const { dryRun, seasonIDField } = this.#ui.settings("startNewSeason");
    const page = { menuTitle: dryRun.menuTitle, menuMessage: BVRUtilities.fill(dryRun.existingSeason, { season: seasonID }) };
    if (existing != undefined) return this.#ui.showPages([page]);

    const keptRoster = this.#keptRoster(this.#team.attendanceDraftID, values);
    const roster = keptRoster ? BVRUtilities.fill(dryRun.keepRoster, { title: this.#form.draftTitle(keptRoster) }) : dryRun.newRoster;
    const saved = { ...values, label: this.#seasonLabel(seasonID, values), links: this.#withoutShownLinks(seasonID, values.links) };
    const lines = [
      `${seasonIDField.data.label}: ${seasonID}`,
      ...this.#form.summary(saved),
      BVRUtilities.fill(dryRun.roster, { choice: roster }),
    ];
    this.#ui.showPages([{ ...page, menuMessage: `${dryRun.menuMessage}\n\n${lines.join("\n")}` }]);
  }
}
