if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class PracticePlan {
  #bvr: BVR | undefined;
  #team: Team | undefined;
  #settings: unknown;
  #tmplSettings: TeamTemplateSettings | undefined;
  #weekID: string | undefined;
  #monday: Date | undefined;
  #dependencies: BVRDependencies | undefined;

  constructor(dependencies?: BVRDependencies) {
    this.#dependencies = dependencies;

    if (dependencies != undefined) {
      this.#bvr = dependencies.bvr;
      this.#team = dependencies.team;
      this.#tmplSettings = dependencies.tmplSettings;
    }
  }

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

  static create(): PracticePlan {
    return new PracticePlan();
  }

  get settingsFile(): string {
    return this.bvr.ppSettingsFile;
  }

  get ppTmplSettings(): TeamTemplateSettings["practicePlan"] | undefined {
    return this.#tmplSettings?.practicePlan;
  }

  get store(): SeasonStore {
    return this.team.season.store;
  }

  get practicePlans(): PracticePlanIDs | undefined {
    return this.store.practicePlans;
  }

  get planID(): string {
    return this.store.practicePlanKey(this.weekID);
  }

  get weekID(): string {
    if (this.#weekID == undefined) this.#weekID = `W${this.#getCurrentWeek()}`;
    return this.#weekID;
  }

  get monday(): Date {
    return this.#monday ?? PracticePlan.planMonday(new Date());
  }

  get teamID(): string {
    return this.team.id;
  }

  get teamName(): string {
    return this.team.name;
  }
  get teamStartDate(): string | undefined {
    return this.team.season.startDate;
  }

  get ppTemplateFile(): string {
    return `${this.bvr.dirPrefix}${this.templateFile}`;
  }

  get defaultTemplateFile(): string {
    return this.bvr.defaultTemplateFile;
  }

  get templateFile(): string {
    return `${this.teamID}-${this.defaultTemplateFile}`;
  }

  get defaultTag(): string {
    return this.team.defaultTag;
  }

  get weekIDTemplateTag(): string {
    return this.bvr.weekIDTemplateTag;
  }

  get coachingDocument(): CoachingDocument {
    if (typeof CoachingDocument == "undefined") require("modules/bvr/core/CoachingDocument.js");
    return new CoachingDocument(this.bvr);
  }

  create({ dryRun = false }: { dryRun?: boolean } = {}): false | void {
    if (!this.team.season.ensureCurrentSeason() || !this.#hasStartDate()) return;
    if (this.ppTmplSettings == undefined) {
      return this.bvr.ui.displayErrorMessage("ppTmplSettings is undefined!", {
        class: "PracticePlan",
        function: "create()",
      });
    }
    if (!this.#pickWeek()) return;
    if (!dryRun && this.practicePlans?.[this.planID] != undefined) {
      return this.load();
    }

    const templateSettings = this.ppTmplSettings;
    templateSettings.draftTags = [
      this.defaultTag,
      ...templateSettings.draftTags,
    ];
    templateSettings.templateFile = this.ppTemplateFile;
    if (templateSettings.templateTags == undefined) {
      templateSettings.templateTags = {};
    }
    templateSettings.templateTags[this.weekIDTemplateTag] = this.weekID;
    Object.assign(templateSettings.templateTags, this.#scheduleTags());
    PracticePlan.#requireTemplate();
    const newPlan = new Template(templateSettings).archive();
    this.#savePracticePlan(newPlan, dryRun);
    newPlan.activate();
    this.#unflagPreviousPlan();
    if (dryRun) return this.bvr.ui.displayAppMessage("info", this.bvr.ui.settings("practicePlanMarks").test.message);

    this.#insertPracticePlanLink(newPlan.displayTitle);
  }

  load(): void {
    if (!this.team.season.ensureCurrentSeason() || !this.#hasStartDate()) return;
    const draftID = this.practicePlans?.[this.planID];
    if (draftID == undefined) {
      return this.bvr.ui.displayAppMessage("info", "No practice plan found.");
    }
    const practicePlan = Draft.find(draftID);

    this.bvr.pinDraft(practicePlan);
    this.#showOutstandingTodos(practicePlan);
  }

  #showOutstandingTodos(plan: Draft): void {
    if (typeof PracticePlanTodos == "undefined") require("modules/bvr/core/PracticePlanTodos.js");
    const groups = PracticePlanTodos.outstanding(plan?.content);
    if (groups.length == 0) return;

    const { dialog } = this.bvr.ui.settingsCopy("practicePlanTodos");
    this.bvr.ui.buildMenu({ ...dialog, menuMessage: PracticePlanTodos.message(groups) }).show();
  }

  delete(): void {
    if (!this.team.season.ensureCurrentSeason()) return;
    const plans = this.practicePlans || {};
    const planID = this.#pickPlan(plans);
    if (planID == undefined) return;

    const plan = DraftsRuntime.findDraft(plans[planID]);
    const title = plan == undefined ? planID : plan.displayTitle;
    if (!this.#confirmDelete(title)) return;

    if (plan != undefined) {
      plan.isTrashed = true;
      plan.update();
      this.#removePracticePlanLink(title);
    }
    this.store.deletePracticePlan(planID);
    this.bvr.ui.displayAppMessage("success", `Deleted ${title}.`);
  }

  #savePracticePlan(plan: Template, dryRun: boolean): void {
    const { flag, tags = [] } = this.#planMarks(dryRun);
    tags.forEach((tag) => plan.draft.addTag(tag));
    plan.flag(flag);
    plan.save();
    if (!dryRun) this.store.savePracticePlan(this.planID, plan.draftID);
  }

  #planMarks(dryRun: boolean): PracticePlanMark {
    return this.bvr.ui.settings("practicePlanMarks")[dryRun ? "test" : "plan"];
  }

  #unflagPreviousPlan(): void {
    const previousID = this.store.practicePlanKey(`W${this.#getCurrentWeek() - 1}`);
    const draftID = this.practicePlans?.[previousID];
    if (draftID == undefined) return;

    const previous = DraftsRuntime.findDraft(draftID);
    if (previous == undefined) return;
    previous.isFlagged = false;
    previous.update();
  }

  #insertPracticePlanLink(title: string): void {
    if (title == undefined) {
      return this.bvr.ui.displayAppMessage("error", "The new practice plan has no title.");
    }
    this.coachingDocument.addPlanLink(this.teamName, title);
  }

  #pickPlan(plans: PracticePlanIDs): string | undefined {
    const planIDs = PracticePlan.newestFirst(Object.keys(plans));
    if (planIDs.length == 0) {
      this.bvr.ui.displayAppMessage("info", `${this.teamName} has no practice plans this season.`);
      return undefined;
    }

    const { pickPlan } = this.bvr.ui.settingsCopy("deletePracticePlan");
    const menuItems = planIDs.map((planID): MenuItem => {
      const plan = Draft.find(plans[planID]);
      const name = plan == undefined ? `${planID} (draft not found)` : plan.displayTitle;
      return { type: "button", data: { name, value: planID } };
    });
    const prompt = this.bvr.ui.buildMenu({ ...pickPlan, menuItems });
    if (prompt.show() == false) return undefined;
    return prompt.buttonPressed;
  }

  #confirmDelete(title: string): boolean {
    const { confirmPrompt } = this.bvr.ui.settingsCopy("deletePracticePlan");
    const menuMessage = `${confirmPrompt.menuMessage}\n\n${title}`;
    return this.bvr.ui.yesNoPrompt({ ...confirmPrompt, menuMessage }) == "yes";
  }

  #removePracticePlanLink(title: string): void {
    this.coachingDocument.removePlanLink(title);
  }

  #scheduleTags(): ScheduleTags {
    const monday = this.monday;
    const calendarName = this.team.calendar;
    const calendar = calendarName == undefined ? undefined : Calendar.find(calendarName);
    if (calendarName != undefined && calendar == undefined) {
      this.bvr.ui.displayAppMessage("warning", `There is no calendar named ${calendarName}.`);
    }

    const events = calendar == undefined ? [] : calendar.events(monday, WeeklySchedule.addDays(monday, 7));
    return PracticePlan.scheduleTags(events, monday);
  }

  #pickWeek(): boolean {
    PracticePlan.#requireWeeklySchedule();
    const monday = WeeklySchedule.pickWeek(this.bvr.ui, "practicePlanWeek");
    if (monday == undefined) return false;

    this.#monday = monday;
    return true;
  }

  #hasStartDate(): boolean {
    if (this.teamStartDate) return true;

    this.bvr.ui.displayAppMessage(
      "info",
      `${this.teamName}'s current season has no start date. Run Start New Season, or set startDate in its team file.`,
    );
    return false;
  }

  #getCurrentWeek(): number {
    return PracticePlan.weekNumber(this.teamStartDate ?? "", this.monday);
  }

  // **********************
  // Static Functions
  // **********************

  static planMonday(date: Date): Date {
    PracticePlan.#requireWeeklySchedule();
    return WeeklySchedule.scheduleMonday(date);
  }

  static scheduleTags(events: ScheduleEvent[], monday: Date): ScheduleTags {
    PracticePlan.#requireWeeklySchedule();
    const tags: ScheduleTags = {};
    WeeklySchedule.dayNames.forEach((day, index) => {
      const lines = WeeklySchedule.eventsOn(events, WeeklySchedule.addDays(monday, index))
        .filter((event: ScheduleEvent) => !PracticePlan.isPractice(event))
        .map((event: ScheduleEvent) => `- ${PracticePlan.describeEvent(event)}`);
      tags[`${day.toLowerCase()}_schedule`] = lines.length > 0 ? lines.join("\n") : "- ";
    });
    return tags;
  }

  static isPractice(event: ScheduleEvent): boolean {
    return `${event.title || ""}`.trim().toLowerCase() == "practice";
  }

  static describeEvent(event: ScheduleEvent): string {
    const calendarTitle = `${event.title || ""}`.trim();
    const title = PracticePlan.isHighlighted(calendarTitle) ? `**${calendarTitle}**` : calendarTitle;
    const notes = `${event.notes || ""}`
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line != "")
      .join(", ");
    return notes == "" ? title : `${title} (${notes})`;
  }

  static isHighlighted(title: string): boolean {
    if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
    return title.toLowerCase() == "no practice" || Game.parseCalendarTitle(title) != undefined;
  }

  static newestFirst(planIDs: string[]): string[] {
    const week = (planID: string) => Number(`${planID}`.split("W").pop());
    return [...planIDs].sort((a, b) => week(b) - week(a));
  }

  static #requireTemplate(): void {
    if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
  }

  static #requireWeeklySchedule(): void {
    if (typeof WeeklySchedule == "undefined") require("modules/bvr/core/WeeklySchedule.js");
  }

  static weekNumber(startDate: string, currentDate: Date = new Date()): number {
    if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");
    const start = BVRUtilities.parseDateYMD(startDate);
    if (start == undefined) throw new Error(`"${startDate}" is not a start date (YYYY-MM-DD)`);
    const msPerWeek = 7 * 24 * 60 * 60 * 1000;
    const weeks = (this.isoMonday(currentDate) - this.isoMonday(start)) / msPerWeek;
    return Math.floor(weeks) + 1;
  }

  static isoMonday(date: Date): number {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const day = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() - day + 1);
    return d.getTime();
  }

  #getNextWeek(): number {
    return this.#getCurrentWeek() + 1;
  }
}
