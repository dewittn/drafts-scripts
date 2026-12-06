if (typeof Staff == "undefined") require("modules/bvr/utils/Staff.js");
if (typeof TeamConfig == "undefined") require("modules/bvr/utils/TeamConfig.js");
if (typeof TeamFileStore == "undefined") require("modules/bvr/storage/TeamFileStore.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");
if (typeof GoogleForm == "undefined") require("modules/bvr/services/GoogleForm.js");

type SeasonFormSettings = BVRUISections["seasonForm"];

class SeasonForm {
  #season: Season;

  constructor(season: Season) {
    this.#season = season;
  }

  get #ui(): UIService<BVRUISections> {
    return this.#season.ui;
  }

  get #team(): Team {
    return this.#season.team;
  }

  get #links(): SeasonFormLinks {
    return this.#season.seasonFormLinks;
  }

  get #wording(): SeasonFormWording {
    return this.#ui.settings("seasonForm").wording;
  }

  // **********************
  // Public Functions
  // **********************

  fields(seed: SeasonFormSeed, previous: SeasonFormAnswers | undefined): MenuItem[] {
    const section = this.#ui.settingsCopy("seasonForm");
    const { labelField, startDateField, hasEndDateField, endDateField, ccStaffField, rosterLabel, newRosterField } = section;
    const { entry } = seed;
    const startDate = BVRUtilities.parseDateYMD(entry.startDate) || new Date();

    labelField.data.initialText = previous ? previous.label : seed.label;
    startDateField.data.initialDate = previous ? previous.startDate : startDate;
    hasEndDateField.data.initialValue = previous ? previous.hasEndDate : entry.endDate != undefined;
    endDateField.data.initialDate = previous ? previous.endDate : BVRUtilities.parseDateYMD(entry.endDate) || startDate;
    ccStaffField.data.initialText = previous ? previous.ccStaff : (entry.ccStaff || []).join(", ");
    rosterLabel.data.label = entry.attendanceDraftID
      ? BVRUtilities.fill(this.#wording.rosterDraft, { title: this.draftTitle(entry.attendanceDraftID) })
      : seed.noRosterText;
    newRosterField.data.initialValue = previous ? previous.newRoster : false;

    return [
      labelField, startDateField, hasEndDateField, endDateField,
      ...this.#formFields(section.formField, seed, previous),
      ...this.#recipientFields(section, entry.recipients, previous),
      ...this.#coachFields(section, entry.coaches, previous),
      ccStaffField, rosterLabel, newRosterField,
    ];
  }

  initialsAreKnown(answers: SeasonFormAnswers): boolean {
    const lists: InitialsLists[] = [
      TeamConfig.typedRecipients(answers, this.#team.defaultRecipients),
      TeamConfig.typedCoaches(answers, this.#team.defaultCoaches),
      { ccStaff: Staff.parseInitials(answers.ccStaff) },
    ];
    const initials = lists.flatMap((list) => Object.values(list)).flat().filter((value) => value != undefined);
    const unknown = this.#season.bvr.staff.unknown([...new Set(initials)]);
    if (unknown.length == 0) return true;

    this.#ui.displayAppMessage("info", BVRUtilities.fill(this.#wording.unknownInitials, { initials: unknown.join(", ") }));
    return false;
  }

  read(answers: SeasonFormAnswers): SeasonFormValues {
    const bvr = this.#season.bvr;
    const defaults = this.#team.defaultRecipients;
    const coachDefaults = this.#team.defaultCoaches;
    const ccStaff = Staff.parseInitials(answers.ccStaff);
    return {
      label: `${answers.label || ""}`.trim(),
      startDate: bvr.formatDateYMD(answers.startDate),
      endDate: answers.hasEndDate ? bvr.formatDateYMD(answers.endDate) : null,
      recipients: TeamConfig.recipientOverrides(TeamConfig.typedRecipients(answers, defaults), defaults),
      coaches: TeamConfig.coachOverrides(TeamConfig.typedCoaches(answers, coachDefaults), coachDefaults),
      ccStaff: ccStaff.length > 0 ? ccStaff : null,
      ...this.#readLinks(answers),
      newRoster: answers.newRoster == true,
    };
  }

  summary(values: SeasonFormValues): string[] {
    const section = this.#ui.settings("seasonForm");
    const { none } = section.wording;
    const line = (field: MenuItem, text: string | null) => `${field.data.label}: ${text || none}`;
    const recipients = values.recipients || {};
    const coaches = values.coaches || {};
    const defaults = this.#team.defaultRecipients;
    const coachDefaults = this.#team.defaultCoaches;
    return [
      line(section.labelField, values.label),
      line(section.startDateField, values.startDate),
      line(section.endDateField, values.endDate),
      ...this.#team.formNames.map((formName) => `${this.#season.formTitle(formName)}: ${values.links[formName] || none}`),
      line(section.attendanceField, this.#listText(recipients.attendance, defaults.attendance)),
      line(section.gameReportField, this.#listText(recipients.gameReport, defaults.gameReport)),
      line(section.headCoachField, this.#listText(coaches.head, coachDefaults.head)),
      line(section.assistantCoachesField, this.#listText(coaches.assistants, coachDefaults.assistants)),
      line(section.ccStaffField, (values.ccStaff || []).join(", ")),
    ];
  }

  draftTitle(draftID: string): string {
    const found = typeof Draft == "undefined" ? undefined : Draft.find(draftID);
    return found?.displayTitle || this.#wording.rosterDraftGone;
  }

  // **********************
  // Fields
  // **********************

  #formFields(formField: SeasonFormSettings["formField"], { entry, term }: SeasonFormSeed, previous: SeasonFormAnswers | undefined): MenuItem[] {
    return this.#team.formNames.map((formName) => {
      const effective = this.#links.effective(formName, entry.formURLs, term);
      const title = this.#season.formTitle(formName);
      const isShared = effective.source == "term" && term != undefined;
      const label = isShared ? BVRUtilities.fill(this.#wording.sharedLink, { text: title, term: TeamFileStore.seasonLabel(term) }) : title;
      const name = SeasonForm.#fieldName(formName);
      const initialText = previous ? previous[name] : effective.url || "";
      return { type: formField.type, data: { ...formField.data, name, label, initialText } };
    });
  }

  #recipientFields(section: SeasonFormSettings, saved: SeasonRecipients | null | undefined, previous: SeasonFormAnswers | undefined): MenuItem[] {
    const overrides = saved || {};
    const defaults = this.#team.defaultRecipients;
    const field = (item: MenuItem, key: keyof RecipientLists) => {
      if (!overrides[key]) item.data.label = this.#teamDefault(item.data.label);
      item.data.initialText = previous ? previous[key] : (overrides[key] || defaults[key]).join(", ");
      return item;
    };
    return [field(section.attendanceField, "attendance"), field(section.gameReportField, "gameReport")];
  }

  #coachFields(section: SeasonFormSettings, saved: SeasonCoaches | null | undefined, previous: SeasonFormAnswers | undefined): MenuItem[] {
    const overrides = saved || {};
    const defaults = this.#team.defaultCoaches;
    const field = (item: MenuItem, key: keyof CoachLists, name: keyof CoachFields) => {
      if (!overrides[key]) item.data.label = this.#teamDefault(item.data.label);
      const initials = [overrides[key] || defaults[key] || []].flat();
      item.data.initialText = previous ? previous[name] : initials.join(", ");
      return item;
    };
    return [field(section.headCoachField, "head", "headCoach"), field(section.assistantCoachesField, "assistants", "assistantCoaches")];
  }

  #teamDefault(text: string | undefined): string {
    return BVRUtilities.fill(this.#wording.teamDefault, { text });
  }

  #listText(override: string | string[] | undefined, fallback: string | string[] | undefined): string {
    const text = (list: string | string[] | undefined) => [list || []].flat().join(", ") || this.#wording.none;
    return override != undefined ? text(override) : this.#teamDefault(text(fallback));
  }

  static #fieldName(formName: string): FormFieldName {
    return `form:${formName}`;
  }

  // **********************
  // Answers
  // **********************

  #readLinks(answers: SeasonFormAnswers): Pick<SeasonFormValues, "links" | "blankForms"> {
    const typedLinks: Pick<SeasonFormValues, "links" | "blankForms"> = { links: {}, blankForms: [] };
    for (const formName of this.#team.formNames) {
      const typed = `${answers[SeasonForm.#fieldName(formName)] || ""}`.trim();
      if (typed == "") {
        typedLinks.blankForms.push(formName);
        continue;
      }
      const url = GoogleForm.baseURL(typed);
      if (url == undefined) {
        this.#ui.displayAppMessage("info", BVRUtilities.fill(this.#wording.notALink, { form: this.#season.formTitle(formName) }));
        continue;
      }
      typedLinks.links[formName] = url;
    }
    return typedLinks;
  }
}
