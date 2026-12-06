if (typeof TeamFileStore == "undefined") require("modules/bvr/storage/TeamFileStore.js");
if (typeof FormLinkStore == "undefined") require("modules/bvr/storage/FormLinkStore.js");
if (typeof TeamConfig == "undefined") require("modules/bvr/utils/TeamConfig.js");
if (typeof Template == "undefined") require("modules/cp/templates/Template.js");

class SeasonSetup {
  #season: Season;
  #tmplSettings: TeamTemplateSettings;

  constructor(season: Season, tmplSettings: TeamTemplateSettings) {
    this.#season = season;
    this.#tmplSettings = tmplSettings;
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

  // **********************
  // Public Functions
  // **********************

  start(): void {
    if (!Template.available(this.#season.tmplSettingsSeasonRecord.templateFile, this.#tmplSettings.attendance.templateFile)) return;
    const details = this.#promptForNewSeason();
    if (details == undefined) return;

    const existing = this.#store.seasonFor(details.seasonID);
    if (existing != undefined) return this.#completeExistingSeason(details, existing);
    const rosterBefore = this.#team.attendanceDraftID;
    const label = TeamFileStore.seasonLabel(details.seasonID);
    const formURLs = this.#promptForMissingLinks(details.seasonID, {}, label);
    const recipients = this.#promptForRecipients(this.#team.defaultRecipients);
    this.#store.addSeason(details.seasonID, {
      startDate: details.startDate,
      formURLs,
      recipients: recipients == undefined ? null : recipients,
    });
    this.#store.setCurrentSeason(details.seasonID);
    this.#createSeasonRecordDraft();
    this.#settleAttendanceDraft(details.seasonID, rosterBefore, label);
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

  draftTitle(draftID: string): string {
    const found = typeof Draft == "undefined" ? undefined : Draft.find(draftID);
    return found?.displayTitle || "the current roster draft";
  }

  reportUnknownInitials(...lists: InitialsLists[]): boolean {
    const initials = lists.flatMap((list) => Object.values(list)).flat().filter((value) => value != undefined);
    const unknown = this.#bvr.staff.unknown([...new Set(initials)]);
    if (unknown.length == 0) return false;
    this.#ui.displayAppMessage("info", `No one in staff.yaml.tpl has the initials ${unknown.join(", ")}. Check them and try again.`);
    return true;
  }

  // **********************
  // Starting a season
  // **********************

  #completeExistingSeason({ seasonID, startDate }: NewSeasonDetails, entry: SeasonData): void {
    const wasCurrent = this.#season.currentSeasonID == seasonID;
    const hadDraft = Boolean(entry.seasonRecordDraftID);
    const filledStartDate = !entry.startDate;
    this.#links.liftSeasonLinks(seasonID);
    const savedURLs = entry.formURLs || {};
    const newURLs = this.#promptForMissingLinks(seasonID, savedURLs, entry.label || seasonID);
    const addedURLs = Object.keys(newURLs).length > 0;

    const fields: Partial<SeasonData> = {};
    if (filledStartDate) fields.startDate = startDate;
    if (addedURLs) fields.formURLs = { ...savedURLs, ...newURLs };
    this.#store.updateSeason(seasonID, fields);
    const rosterBefore = this.#team.attendanceDraftID;
    const needsRoster = !entry.attendanceDraftID;
    this.#store.setCurrentSeason(seasonID);
    if (!hadDraft) this.#createSeasonRecordDraft();
    if (needsRoster) this.#settleAttendanceDraft(seasonID, rosterBefore, entry.label || seasonID);
    if (!hadDraft || needsRoster) return;

    if (!wasCurrent || filledStartDate || addedURLs) this.#store.save();
    const message = wasCurrent
      ? `${this.#season.teamName} already has a ${seasonID} season.`
      : `${seasonID} is now the current season. It already had a season record draft.`;
    return this.#ui.displayAppMessage("info", message);
  }

  #createSeasonRecordDraft(): void {
    if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
    const seasonRecordDraft = new Template(this.#season.tmplSettingsSeasonRecord);
    seasonRecordDraft.archive().save();

    this.#store.seasonRecordDraftID = seasonRecordDraft.draftID;
    this.#store.save();

    return this.#ui.displayAppMessage("success", "Season record draft created.");
  }

  // **********************
  // Season prompt
  // **********************

  #promptForNewSeason(): NewSeasonDetails | undefined {
    return SeasonSetup.askUpToThreeTimes<NewSeasonDetails>(
      (previous) => this.#showNewSeasonPrompt(previous ? previous.seasonID : this.#defaultNewSeasonID()),
      (answer) => this.#isSeasonName(answer.seasonID),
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

  #showNewSeasonPrompt(initialSeasonID: string): NewSeasonDetails | undefined {
    const section = this.#ui.settingsCopy("startNewSeason");
    const { menuSettings, seasonIDField, startDateField } = section;
    seasonIDField.data.initialText = initialSeasonID;
    startDateField.data.initialDate = this.#comingMonday();
    menuSettings.menuItems.push(seasonIDField, startDateField);

    const seasonPrompt = this.#ui.buildMenu(menuSettings);
    if (seasonPrompt.show() == false) return undefined;

    const seasonID = `${seasonPrompt.fieldValues[seasonIDField.data.name] || ""}`.trim();
    const startDate = seasonPrompt.fieldValues[startDateField.data.name];
    return { seasonID, startDate: this.#bvr.formatDateYMD(startDate) };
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
  // Form links and recipients
  // **********************

  #promptForMissingLinks(seasonID: string, seasonURLs: FormURLs, seasonLabel: string): FormURLs {
    const term = FormLinkStore.termFor(seasonID);
    const missing = this.#team.formNames.filter((formName) => !this.#links.effective(formName, seasonURLs, term).url);
    const given = this.#promptForFormURLs(missing, seasonLabel);
    const placed = this.#links.place(term, seasonURLs, given);
    if (placed.shared.length > 0) this.#season.formLinks.save();
    return placed.season;
  }

  #promptForFormURLs(formNames: string[], seasonLabel: string): FormURLs {
    const formURLs: FormURLs = {};
    for (const formName of formNames) {
      const url = this.#season.promptForFormURL(formName, seasonLabel);
      if (url != undefined) formURLs[formName] = url;
    }
    return formURLs;
  }

  #promptForRecipients(current: RecipientLists): SeasonRecipients | null | undefined {
    const defaults = this.#team.defaultRecipients;
    const lists = SeasonSetup.askUpToThreeTimes<RecipientLists>(
      (previous) => this.#showRecipientsPrompt(previous || current, defaults),
      (typed) => !this.reportUnknownInitials(typed),
    );
    return lists == undefined ? undefined : TeamConfig.recipientOverrides(lists, defaults);
  }

  #showRecipientsPrompt(lists: RecipientLists, defaults: RecipientLists): RecipientLists | undefined {
    const section = this.#ui.settingsCopy("recipientsPrompt");
    const { menuSettings, attendanceField, gameReportField } = section;
    attendanceField.data.initialText = lists.attendance.join(", ");
    gameReportField.data.initialText = lists.gameReport.join(", ");
    menuSettings.menuItems.push(attendanceField, gameReportField);

    const recipientsPrompt = this.#ui.buildMenu(menuSettings);
    if (recipientsPrompt.show() == false) return undefined;
    return TeamConfig.typedRecipients(recipientsPrompt.fieldValues, defaults);
  }

  // **********************
  // Roster draft
  // **********************

  #settleAttendanceDraft(seasonID: string, rosterBefore: string | undefined, seasonLabel: string): void {
    if (rosterBefore && this.#askKeepRoster(rosterBefore, seasonLabel)) {
      this.#store.updateSeason(seasonID, { attendanceDraftID: rosterBefore });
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

  #askKeepRoster(draftID: string, seasonLabel: string): boolean {
    const section = this.#ui.settingsCopy("attendanceDraftPrompt");
    const { menuSettings } = section;
    menuSettings.menuMessage = menuSettings.menuMessage
      .replace("[[roster]]", () => this.draftTitle(draftID))
      .replace("[[season]]", () => seasonLabel);
    const rosterPrompt = this.#ui.buildMenu(menuSettings);
    if (rosterPrompt.show() == false) return true;
    return rosterPrompt.buttonPressed != "new";
  }
}
