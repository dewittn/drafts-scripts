if (typeof DataFile == "undefined") require("modules/cp/filesystems/CloudFS.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");

class TeamConfig {
  static defaultTemplates = {
    gameReport: "bvr/game-report.md",
    recordRow: "bvr/game-record-row.md",
    seasonRecord: "bvr/game-season-record.md",
    attendance: "bvr/attendance.md",
    endOfSeasonProject: "bvr/end-of-season-project.mustache",
    weeklySchedule: "bvr/weekly-schedule.mustache",
    weeklySummaryPrompt: "bvr/weekly-summary-prompt.mustache",
    teamEmail: "bvr/team-email.mustache",
    teamEmailList: "bvr/team-emails.mustache",
  };

  #team;
  #level;
  #forms;
  #staff;
  #attendanceOffice;
  #templateExists;
  #seasonRecipients;
  #seasonCoaches;
  #headCoach;
  #options;

  constructor(options) {
    const {
      team, level, forms, staff, attendanceOffice, templateExists = (_file) => false,
      seasonRecipients, seasonCoaches, headCoach,
    } = options;
    this.#options = options;
    this.#seasonRecipients = seasonRecipients == undefined ? {} : seasonRecipients;
    this.#seasonCoaches = seasonCoaches == undefined ? {} : seasonCoaches;
    this.#headCoach = headCoach;
    this.#team = team;
    this.#level = level == undefined ? {} : level;
    this.#forms = forms == undefined ? {} : forms;
    this.#staff = staff;
    this.#attendanceOffice = attendanceOffice;
    this.#templateExists = templateExists;
  }

  static merge(base, override) {
    if (!DataFile.isObject(base) || !DataFile.isObject(override)) {
      return override === undefined ? base : override;
    }

    const merged = { ...base };
    for (const [key, value] of Object.entries(override)) {
      merged[key] = TeamConfig.merge(base[key], value);
    }
    return merged;
  }

  withSeasonRecipients(seasonRecipients) {
    return new TeamConfig({ ...this.#options, seasonRecipients });
  }

  withSeason(seasonData) {
    return new TeamConfig({ ...this.#options, seasonRecipients: seasonData?.recipients, seasonCoaches: seasonData?.coaches });
  }

  static typedCoaches(fieldValues, defaults) {
    if (typeof Staff == "undefined") require("modules/bvr/utils/Staff.js");
    const head = Staff.parseInitials(fieldValues.headCoach)[0];
    const assistants = Staff.parseInitials(fieldValues.assistantCoaches);
    return {
      head: head || defaults.head,
      assistants: assistants.length > 0 ? assistants : defaults.assistants,
    };
  }

  static coachOverrides(coaches, defaults) {
    const sameList = (a, b) => a.join(",") == b.join(",");
    const overrides = {};
    if (coaches.head != defaults.head) overrides.head = coaches.head;
    if (!sameList(coaches.assistants, defaults.assistants)) overrides.assistants = coaches.assistants;
    return Object.keys(overrides).length > 0 ? overrides : null;
  }

  static typedRecipients(fieldValues, defaults) {
    if (typeof Staff == "undefined") require("modules/bvr/utils/Staff.js");
    const parse = (text, fallback) => {
      const initials = Staff.parseInitials(text);
      return initials.length > 0 ? initials : fallback;
    };
    return {
      attendance: parse(fieldValues.attendance, defaults.attendance),
      gameReport: parse(fieldValues.gameReport, defaults.gameReport),
    };
  }

  static recipientOverrides(lists, defaults) {
    const same = (a, b) => a.length == b.length && a.every((initials) => b.includes(initials));
    const overrides = {};
    if (!same(lists.attendance, defaults.attendance)) overrides.attendance = lists.attendance;
    if (!same(lists.gameReport, defaults.gameReport)) overrides.gameReport = lists.gameReport;
    return Object.keys(overrides).length > 0 ? overrides : null;
  }

  get teamID() {
    return this.#team.id;
  }

  get defaultRecipients() {
    const { absences, noAbsences } = this.attendance;
    const firstMessage = (this.gameReport.messages || [])[0];
    return {
      attendance: [...((absences || noAbsences)?.recipients || [])],
      gameReport: [...(firstMessage?.recipients || [])],
    };
  }

  get recipients() {
    const defaults = this.defaultRecipients;
    return {
      attendance: this.#seasonRecipients.attendance || defaults.attendance,
      gameReport: this.#seasonRecipients.gameReport || defaults.gameReport,
    };
  }

  get formNames() {
    if (this.#team.forms != undefined) return [...this.#team.forms];
    const levelForms = this.#level.gameReport?.forms;
    return levelForms != undefined ? [...levelForms] : [];
  }

  get attendance() {
    return TeamConfig.merge(this.#level.attendance || {}, this.#team.attendance || {});
  }

  get gameReport() {
    return TeamConfig.merge(this.#level.gameReport || {}, this.#team.gameReport || {});
  }

  get weeklySchedule() {
    return TeamConfig.merge(this.#level.weeklySchedule || {}, this.#team.weeklySchedule || {});
  }

  get defaultCoaches() {
    return {
      head: this.#team.headCoach || this.#headCoach,
      assistants: [...(this.#team.assistantCoaches || [])],
    };
  }

  get coaches() {
    const defaults = this.defaultCoaches;
    return {
      head: this.#seasonCoaches.head || defaults.head,
      assistants: this.#seasonCoaches.assistants || defaults.assistants,
    };
  }

  get assistantCoaches() {
    return [...this.coaches.assistants];
  }

  /**
   * @returns {AttendanceSettings}
   */
  get attendanceSettings() {
    const { absences, noAbsences, form, formTeam } = this.attendance;
    const seasonList = this.#seasonRecipients.attendance;
    const settings = {
      absencesMsgConfig: this.#resolveMessage(absences, seasonList),
      noAbsencesMsgConfig: this.#resolveMessage(noAbsences, seasonList),
    };
    if (form == undefined) return settings;
    return { ...settings, formSettings: this.form(form), formTeam };
  }

  /**
   * @returns {GameReportSettings}
   */
  get gameReportSettings() {
    const messages = this.gameReport.messages || [];
    return {
      messageSettings: messages.map((message) => this.#resolveMessage(message, this.#seasonRecipients.gameReport)),
      googleFormSettings: this.formNames.map((name) => this.form(name)),
    };
  }

  /**
   * @param {string} name
   * @returns {NamedFormSettings}
   */
  form(name) {
    const form = this.#forms[name];
    if (form == undefined) {
      throw new Error(`forms.yaml has no form named ${name} (listed for ${this.teamID})`);
    }
    return { name, ...JSON.parse(JSON.stringify(form)) };
  }

  get templateSettings() {
    const team = this.#team;
    const templates = TeamConfig.merge(this.#level.templates || {}, team.templates || {});
    const defaults = TeamConfig.defaultTemplates;

    const settings = {
      teamTemplateTags: this.teamTemplateTags,
      gameReport: {
        templateFile: templates.gameReport || defaults.gameReport,
        draftTags: [team.recapTag || `${team.defaultTag}/game/recap`],
      },
      recordRow: { templateFile: templates.recordRow || defaults.recordRow },
      seasonRecord: { templateFile: templates.seasonRecord || defaults.seasonRecord },
      practicePlan: { draftTags: [...(team.practicePlan?.draftTags || [])] },
      attendance: { templateFile: templates.attendance || defaults.attendance },
      endOfSeasonProject: { templateFile: templates.endOfSeasonProject || defaults.endOfSeasonProject },
      weeklySchedule: {
        templateFile: templates.weeklySchedule || defaults.weeklySchedule,
        draftTags: [`${team.defaultTag}/weekly-email`],
        summaryPrompt: templates.weeklySummaryPrompt || defaults.weeklySummaryPrompt,
      },
      teamEmail: {
        templateFile: templates.teamEmail || defaults.teamEmail,
        draftTags: [`${team.defaultTag}/team-email`],
      },
      teamEmailList: { templateFile: templates.teamEmailList || defaults.teamEmailList },
    };

    const thingsProject = templates.thingsProject || this.#derivedThingsProject();
    if (thingsProject) settings.thingsProject = { templateFile: thingsProject };
    if (templates.welcomeLetter) settings.welcomeLetter = { templateFile: templates.welcomeLetter };
    return settings;
  }

  get teamTemplateTags() {
    const tags = { ...(this.#team.templateTags || {}), ...this.coachTags };
    if (this.#staff.has(this.#attendanceOffice)) {
      tags.attendance_email = this.#staff.contact(this.#attendanceOffice, "email");
    }
    return tags;
  }

  get coachTags() {
    const { head, assistants } = this.coaches;
    const detail = (initials, field) => this.#staff.detail(initials, field) || "";
    const tags = {};
    if (head != undefined) {
      tags.hc_name = detail(head, "name");
      tags.hc_email = detail(head, "email");
      tags.hc_coach_name = this.#staff.coachName(head) || "";
      const coaching = this.#yearTag(this.#staff.detail(head, "coachingSince"));
      const headCoaching = this.#yearTag(this.#staff.detail(head, "headCoachSince")?.[this.#team.sport]);
      if (coaching != undefined) tags.hc_years_coaching = coaching;
      if (headCoaching != undefined) tags.hc_year = headCoaching;
    }
    if (assistants.length > 0) {
      tags.ac_name = detail(assistants[0], "name");
      tags.ac_email = detail(assistants[0], "email");
      tags.ac_names = TeamConfig.joinNames(assistants.map((initials) => detail(initials, "name")).filter((name) => name != ""));
      tags.assistants = assistants.map((initials) => ({ name: detail(initials, "name"), email: detail(initials, "email") }));
      if (assistants.length > 1) tags.ac_many = true;
    }
    return tags;
  }

  static joinNames(names) {
    if (names.length <= 2) return names.join(" and ");
    return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
  }

  #yearTag(startDate) {
    const count = BVRUtilities.yearCount(startDate);
    return count == undefined ? undefined : BVRUtilities.ordinal(count);
  }

  #resolveMessage(message, seasonList) {
    if (message == undefined) return undefined;

    const field = `${message.type}`.toLowerCase() == "email" ? "email" : "cell";
    const initials = seasonList || message.recipients || [];
    const resolved = { ...message, recipients: this.#staff.contacts(initials, field) };
    if (message.ccRecipients != undefined) {
      resolved.ccRecipients = this.#staff.contacts(message.ccRecipients, "email");
    }
    return resolved;
  }

  #derivedThingsProject() {
    const file = `bvr/${this.teamID}-game-day-project.mustache`;
    return this.#templateExists(file) ? file : undefined;
  }
}
