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

  #team: TeamData;
  #level: LevelSettings;
  #forms: FormsFile;
  #staff: Staff;
  #attendanceOffice: string;
  #templateExists: (file: string) => boolean;
  #seasonRecipients: SeasonRecipients;
  #seasonCoaches: SeasonCoaches;
  #headCoach: string | undefined;
  #options: TeamConfigOptions;

  constructor(options: TeamConfigOptions) {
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

  static merge<Value>(base: Value, override: unknown): Value;
  static merge(base: unknown, override: unknown): unknown {
    if (!DataFile.isObject(base) || !DataFile.isObject(override)) {
      return override == undefined ? base : override;
    }

    const merged: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(override)) {
      merged[key] = TeamConfig.merge(base[key], value);
    }
    return merged;
  }

  withSeasonRecipients(seasonRecipients: SeasonRecipients | null | undefined): TeamConfig {
    return new TeamConfig({ ...this.#options, seasonRecipients });
  }

  withSeason(seasonData: SeasonData | undefined): TeamConfig {
    return new TeamConfig({ ...this.#options, seasonRecipients: seasonData?.recipients, seasonCoaches: seasonData?.coaches });
  }

  static typedCoaches(fieldValues: CoachFields, defaults: CoachLists): CoachLists {
    if (typeof Staff == "undefined") require("modules/bvr/utils/Staff.js");
    const head = Staff.parseInitials(fieldValues.headCoach)[0];
    const assistants = Staff.parseInitials(fieldValues.assistantCoaches);
    return {
      head: head || defaults.head,
      assistants: assistants.length > 0 ? assistants : defaults.assistants,
    };
  }

  static coachOverrides(coaches: CoachLists, defaults: CoachLists): SeasonCoaches | null {
    const sameList = (a: string[], b: string[]) => a.join(",") == b.join(",");
    const overrides: SeasonCoaches = {};
    if (coaches.head != defaults.head) overrides.head = coaches.head;
    if (!sameList(coaches.assistants, defaults.assistants)) overrides.assistants = coaches.assistants;
    return Object.keys(overrides).length > 0 ? overrides : null;
  }

  static typedRecipients(fieldValues: RecipientFields, defaults: RecipientLists): RecipientLists {
    if (typeof Staff == "undefined") require("modules/bvr/utils/Staff.js");
    const parse = (text: string | undefined, fallback: string[]) => {
      const initials = Staff.parseInitials(text);
      return initials.length > 0 ? initials : fallback;
    };
    return {
      attendance: parse(fieldValues.attendance, defaults.attendance),
      gameReport: parse(fieldValues.gameReport, defaults.gameReport),
    };
  }

  static recipientOverrides(lists: RecipientLists, defaults: RecipientLists): SeasonRecipients | null {
    const same = (a: string[], b: string[]) => a.length == b.length && a.every((initials) => b.includes(initials));
    const overrides: SeasonRecipients = {};
    if (!same(lists.attendance, defaults.attendance)) overrides.attendance = lists.attendance;
    if (!same(lists.gameReport, defaults.gameReport)) overrides.gameReport = lists.gameReport;
    return Object.keys(overrides).length > 0 ? overrides : null;
  }

  get teamID(): string {
    return this.#team.id;
  }

  get defaultRecipients(): RecipientLists {
    const { absences, noAbsences } = this.attendance;
    const firstMessage = (this.gameReport.messages || [])[0];
    return {
      attendance: [...((absences || noAbsences)?.recipients || [])],
      gameReport: [...(firstMessage?.recipients || [])],
    };
  }

  get recipients(): RecipientLists {
    const defaults = this.defaultRecipients;
    return {
      attendance: this.#seasonRecipients.attendance || defaults.attendance,
      gameReport: this.#seasonRecipients.gameReport || defaults.gameReport,
    };
  }

  get formNames(): string[] {
    if (this.#team.forms != undefined) return [...this.#team.forms];
    const levelForms = this.#level.gameReport?.forms;
    return levelForms != undefined ? [...levelForms] : [];
  }

  get attendance(): LevelAttendanceSettings {
    return TeamConfig.merge(this.#level.attendance || {}, this.#team.attendance || {});
  }

  get gameReport(): GameReportConfig {
    return TeamConfig.merge(this.#level.gameReport || {}, this.#team.gameReport || {});
  }

  get weeklySchedule(): WeeklyScheduleSettings {
    return TeamConfig.merge(this.#level.weeklySchedule || {}, this.#team.weeklySchedule || {});
  }

  get defaultCoaches(): CoachLists {
    return {
      head: this.#team.headCoach || this.#headCoach,
      assistants: [...(this.#team.assistantCoaches || [])],
    };
  }

  get coaches(): CoachLists {
    const defaults = this.defaultCoaches;
    return {
      head: this.#seasonCoaches.head || defaults.head,
      assistants: this.#seasonCoaches.assistants || defaults.assistants,
    };
  }

  get assistantCoaches(): string[] {
    return [...this.coaches.assistants];
  }

  get attendanceSettings(): AttendanceSettings {
    const { absences, noAbsences, form, formTeam } = this.attendance;
    const seasonList = this.#seasonRecipients.attendance;
    const settings = {
      absencesMsgConfig: this.#resolveMessage(absences, seasonList),
      noAbsencesMsgConfig: this.#resolveMessage(noAbsences, seasonList),
    };
    if (form == undefined) return settings;
    return { ...settings, formSettings: this.form(form), formTeam };
  }

  get gameReportSettings(): GameReportSettings {
    const messages = this.gameReport.messages || [];
    return {
      messageSettings: messages.map((message) => this.#resolveMessage(message, this.#seasonRecipients.gameReport)),
      googleFormSettings: this.formNames.map((name) => this.form(name)),
    };
  }

  form(name: string): NamedFormSettings {
    const form = this.#forms[name];
    if (form == undefined) {
      throw new Error(`forms.yaml has no form named ${name} (listed for ${this.teamID})`);
    }
    return { name, ...JSON.parse(JSON.stringify(form)) };
  }

  get templateSettings(): TeamTemplateSettings {
    const team = this.#team;
    const templates = TeamConfig.merge<TeamTemplateFiles>(this.#level.templates || {}, team.templates || {});
    const defaults = TeamConfig.defaultTemplates;

    const settings: TeamTemplateSettings = {
      teamTemplateTags: this.teamTemplateTags,
      gameReport: {
        templateFile: templates.gameReport || defaults.gameReport,
        draftTags: [team.recapTag || `${team.defaultTag}/game/recap`],
      },
      recordRow: { templateFile: templates.recordRow || defaults.recordRow },
      seasonRecord: { templateFile: templates.seasonRecord || defaults.seasonRecord },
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

    if (templates.practicePlan !== false) settings.practicePlan = { draftTags: [...(team.practicePlan?.draftTags || [])] };
    const thingsProject = this.#thingsProjectFile(templates.thingsProject);
    if (thingsProject) settings.thingsProject = { templateFile: thingsProject };
    if (templates.welcomeLetter) settings.welcomeLetter = { templateFile: templates.welcomeLetter };
    return settings;
  }

  get teamTemplateTags(): TemplateTags {
    const tags = { ...(this.#team.templateTags || {}), ...this.coachTags };
    if (this.#staff.has(this.#attendanceOffice)) {
      tags.attendance_email = this.#staff.contact(this.#attendanceOffice, "email");
    }
    return tags;
  }

  get coachTags(): CoachTags {
    const { head, assistants } = this.coaches;
    const detail = (initials: string, field: "name" | "email" | "coachName") => this.#staff.detail(initials, field) || "";
    const tags: CoachTags = {};
    if (head != undefined) {
      tags.hc_name = detail(head, "name");
      tags.hc_email = detail(head, "email");
      tags.hc_coach_name = detail(head, "coachName") || detail(head, "name");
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

  static joinNames(names: string[]): string {
    if (names.length <= 2) return names.join(" and ");
    return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
  }

  #yearTag(startDate: string | undefined): string | undefined {
    const count = BVRUtilities.yearCount(startDate);
    return count == undefined ? undefined : BVRUtilities.ordinal(count);
  }

  #resolveMessage(message: MessageSettings, seasonList: string[] | undefined): MessageSettings;
  #resolveMessage(message: MessageSettings | undefined, seasonList: string[] | undefined): MessageSettings | undefined;
  #resolveMessage(message: MessageSettings | undefined, seasonList: string[] | undefined): MessageSettings | undefined {
    if (message == undefined) return undefined;

    const field = `${message.type}`.toLowerCase() == "email" ? "email" : "cell";
    const initials = seasonList || message.recipients || [];
    const resolved = { ...message, recipients: this.#staff.contacts(initials, field) };
    if (message.ccRecipients != undefined) {
      resolved.ccRecipients = this.#staff.contacts(message.ccRecipients, "email");
    }
    return resolved;
  }

  #thingsProjectFile(setting: string | false | undefined): string | undefined {
    if (setting === false) return undefined;
    return setting || this.#derivedThingsProject();
  }

  #derivedThingsProject(): string | undefined {
    const file = `bvr/${this.teamID}-game-day-project.mustache`;
    return this.#templateExists(file) ? file : undefined;
  }
}
