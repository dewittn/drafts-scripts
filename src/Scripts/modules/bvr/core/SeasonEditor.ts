if (typeof Staff == "undefined") require("modules/bvr/utils/Staff.js");
if (typeof SeasonSetup == "undefined") require("modules/bvr/core/SeasonSetup.js");
if (typeof TeamFileStore == "undefined") require("modules/bvr/storage/TeamFileStore.js");
if (typeof TeamConfig == "undefined") require("modules/bvr/utils/TeamConfig.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");
if (typeof GoogleForm == "undefined") require("modules/bvr/services/GoogleForm.js");

class SeasonEditor {
  #season: Season;
  #setup: SeasonSetup;

  constructor(season: Season, setup: SeasonSetup) {
    this.#season = season;
    this.#setup = setup;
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

    const changes = this.#seasonEdits(entry, answers);
    const plans = entry.practicePlans || {};
    if (changes.startDate != undefined && Object.keys(plans).length > 0 && !this.#confirmStartDateChange()) {
      return this.#ui.displayAppMessage("info", "Nothing was changed.");
    }
    if (changes.clearedForms.length > 0 && !this.#confirmClearLinks(changes.clearedForms)) {
      changes.clearedForms = [];
    }

    const { changed, seasonChanged, sharedChanged } = this.#applySeasonEdits(entry, changes);
    const roster = answers.newRoster ? this.#setup.createAttendanceDraft(season.currentSeasonLabel) : undefined;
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

  #askSeasonEdits(entry: SeasonData): SeasonEditAnswers | undefined {
    const defaults = this.#team.defaultRecipients;
    const coachDefaults = this.#team.defaultCoaches;
    return SeasonSetup.askUpToThreeTimes<SeasonEditAnswers>(
      (previous) => this.#showEditSeasonPrompt(entry, previous),
      (answers) => !this.#setup.reportUnknownInitials(
        TeamConfig.typedRecipients(answers, defaults),
        TeamConfig.typedCoaches(answers, coachDefaults),
        { ccStaff: Staff.parseInitials(answers.ccStaff) },
      ),
    );
  }

  #showEditSeasonPrompt(entry: SeasonData, previous: SeasonEditAnswers | undefined): SeasonEditAnswers | undefined {
    const section = this.#ui.settingsCopy("editSeason");
    const {
      menuSettings, labelField, startDateField, hasEndDateField, endDateField, formField,
      attendanceField, gameReportField, headCoachField, assistantCoachesField, ccStaffField, rosterLabel, newRosterField,
    } = section;
    const startDate = BVRUtilities.parseDateYMD(entry.startDate) || new Date();
    const overrides: SeasonRecipients = entry.recipients || {};
    const defaults = this.#team.defaultRecipients;
    const term = this.#season.term;

    labelField.data.initialText = previous ? previous.label : this.#season.currentSeasonLabel ?? undefined;
    startDateField.data.initialDate = previous ? previous.startDate : startDate;
    hasEndDateField.data.initialValue = previous ? previous.hasEndDate : entry.endDate != undefined;
    endDateField.data.initialDate = previous ? previous.endDate : BVRUtilities.parseDateYMD(entry.endDate) || startDate;
    const formFields = this.#team.formNames.map((formName) => {
      const effective = this.#links.effective(formName, entry.formURLs, term);
      const title = this.#season.formTitle(formName);
      const label = effective.source == "term" && term != undefined ? `${title} (shared for ${this.#termLabel(term)})` : title;
      const typed = previous?.[`form:${formName}`];
      return {
        ...JSON.parse(JSON.stringify(formField)),
        data: { ...formField.data, name: `form:${formName}`, label, initialText: previous ? typed : effective.url || "" },
      };
    });
    const recipientField = (field: MenuItem, key: keyof RecipientLists) => {
      if (!overrides[key]) field.data.label = `${field.data.label} (team default)`;
      field.data.initialText = previous ? previous[key] : (overrides[key] || defaults[key]).join(", ");
      return field;
    };
    const coachOverrides: SeasonCoaches = entry.coaches || {};
    const coachDefaults = this.#team.defaultCoaches;
    const coachField = (field: MenuItem, key: keyof CoachLists, name: keyof CoachFields) => {
      if (!coachOverrides[key]) field.data.label = `${field.data.label} (team default)`;
      const initials = [coachOverrides[key] || coachDefaults[key] || []].flat();
      field.data.initialText = previous ? previous[name] : initials.join(", ");
      return field;
    };
    ccStaffField.data.initialText = previous ? previous.ccStaff : (entry.ccStaff || []).join(", ");
    rosterLabel.data.label = entry.attendanceDraftID
      ? `Roster draft: ${this.#setup.draftTitle(entry.attendanceDraftID)}`
      : "This season has no roster draft yet.";
    newRosterField.data.initialValue = previous ? previous.newRoster : false;
    menuSettings.menuItems.push(
      labelField, startDateField, hasEndDateField, endDateField, ...formFields,
      recipientField(attendanceField, "attendance"), recipientField(gameReportField, "gameReport"),
      coachField(headCoachField, "head", "headCoach"), coachField(assistantCoachesField, "assistants", "assistantCoaches"),
      ccStaffField, rosterLabel, newRosterField,
    );

    const seasonPrompt = this.#ui.buildMenu(menuSettings);
    if (seasonPrompt.show() == false) return undefined;
    return seasonPrompt.fieldValues as SeasonEditAnswers;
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

  #termLabel(term: string): string {
    return TeamFileStore.seasonLabel(term);
  }

  // **********************
  // Changes
  // **********************

  #seasonEdits(entry: SeasonData, answers: SeasonEditAnswers): SeasonEdits {
    const edits: SeasonEdits = { links: {}, clearedForms: [] };

    const label = `${answers.label || ""}`.trim();
    if (label != "" && label != entry.label) edits.label = label;

    const startDate = this.#season.bvr.formatDateYMD(answers.startDate);
    if (startDate != entry.startDate) edits.startDate = startDate;

    const endDate = answers.hasEndDate ? this.#season.bvr.formatDateYMD(answers.endDate) : null;
    if (endDate != (entry.endDate == undefined ? null : entry.endDate)) edits.endDate = endDate;

    const defaults = this.#team.defaultRecipients;
    const recipients = TeamConfig.recipientOverrides(TeamConfig.typedRecipients(answers, defaults), defaults);
    const savedRecipients = entry.recipients == undefined ? null : entry.recipients;
    if (JSON.stringify(recipients) != JSON.stringify(savedRecipients)) edits.recipients = recipients;

    const coachDefaults = this.#team.defaultCoaches;
    const coaches = TeamConfig.coachOverrides(TeamConfig.typedCoaches(answers, coachDefaults), coachDefaults);
    const savedCoaches = entry.coaches == undefined ? null : entry.coaches;
    if (JSON.stringify(coaches) != JSON.stringify(savedCoaches)) edits.coaches = coaches;

    const ccStaff = Staff.parseInitials(answers.ccStaff);
    const typedCC = ccStaff.length > 0 ? ccStaff : null;
    const savedCC = entry.ccStaff == undefined ? null : entry.ccStaff;
    if (JSON.stringify(typedCC) != JSON.stringify(savedCC)) edits.ccStaff = typedCC;

    const term = this.#season.term;
    for (const formName of this.#team.formNames) {
      const effective = this.#links.effective(formName, entry.formURLs, term);
      const typed = `${answers[`form:${formName}`] || ""}`.trim();
      if (typed == "") {
        if (effective.url) edits.clearedForms.push(formName);
        continue;
      }
      const url = GoogleForm.baseURL(typed);
      if (url == undefined) {
        this.#ui.displayAppMessage("info", `The ${this.#season.formTitle(formName)} link is not a link, so it was left as it was.`);
      } else if (url != effective.url) {
        edits.links[formName] = url;
      }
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
