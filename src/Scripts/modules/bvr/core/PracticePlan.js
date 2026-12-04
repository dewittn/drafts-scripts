if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class PracticePlan {
  /** @type {BVR} */
  #bvr;
  /** @type {Team} */
  #team;
  #settings;
  /** @type {TeamTemplateSettings} */
  #tmplSettings;
  #weekID;
  #monday;
  #ppData;
  /** @type {BVRDependencies} */
  #dependencies;

  /**
   * @param {BVRDependencies} [dependencies]
   */
  constructor(dependencies) {
    this.#dependencies = dependencies;

    if (dependencies != undefined) {
      this.#bvr = dependencies.bvr;
      this.#team = dependencies.team;
      this.#tmplSettings = dependencies.tmplSettings;
    }
  }

  get bvr() {
    if (!this.#bvr && this.#dependencies == undefined) {
      if (typeof BVR == "undefined") require("modules/bvr/core/BVR.js");
      this.#bvr = new BVR();
    }
    return this.#bvr;
  }

  get team() {
    if (!this.#team && this.#dependencies == undefined) {
      if (typeof Team == "undefined") require("modules/bvr/core/Team.js");
      this.#team = new Team();
    }
    return this.#team;
  }

  get ppData() {
    if (!this.#ppData) {
      this.#ppData = this.bvr.ppData;
    }
    return this.#ppData;
  }

  static create() {
    return new PracticePlan();
  }

  get settingsFile() {
    return this.bvr.ppSettingsFile;
  }

  get ppTmplSettings() {
    return this.#tmplSettings?.practicePlan;
  }

  get store() {
    return this.team.season.store;
  }

  get practicePlans() {
    return this.store.practicePlans;
  }

  get planID() {
    return this.store.practicePlanKey(this.weekID);
  }

  get weekID() {
    if (this.#weekID == undefined) this.#weekID = `W${this.#getCurrentWeek()}`;
    return this.#weekID;
  }

  get monday() {
    return this.#monday ?? PracticePlan.planMonday(new Date());
  }

  get teamID() {
    return this.team.id;
  }

  get teamName() {
    return this.team.name;
  }
  get teamStartDate() {
    return this.team.season.startDate;
  }

  get ppTemplateFile() {
    return `${this.bvr.dirPrefix}${this.templateFile}`;
  }

  get defaultTemplateFile() {
    return this.bvr.defaultTemplateFile;
  }

  get templateFile() {
    if (this.ppData.practicePlanFile == undefined) {
      return `${this.teamID}-${this.defaultTemplateFile}`;
    }

    return this.team.templateFile;
  }

  get defaultTag() {
    return this.team.defaultTag;
  }

  get weekIDTemplateTag() {
    return this.bvr.weekIDTemplateTag;
  }

  get coachingDocument() {
    if (typeof CoachingDocument == "undefined") require("modules/bvr/core/CoachingDocument.js");
    return new CoachingDocument(this.bvr);
  }

  /**
   * @param {{ dryRun?: boolean }} [options]
   * @returns {false | void}
   */
  create({ dryRun = false } = {}) {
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
    if (dryRun) return this.bvr.ui.displayAppMessage("info", this.#planMarks(dryRun).message);

    this.#insertPracticePlanLink(newPlan.displayTitle);
  }

  load() {
    if (!this.team.season.ensureCurrentSeason() || !this.#hasStartDate()) return;
    const draftID = this.practicePlans?.[this.planID];
    if (draftID == undefined) {
      return this.bvr.ui.displayAppMessage("info", "No practice plan found.");
    }
    const practicePlan = Draft.find(draftID);

    this.bvr.pinDraft(practicePlan);
    this.#showOutstandingTodos(practicePlan);
  }

  #showOutstandingTodos(plan) {
    if (typeof PracticePlanTodos == "undefined") require("modules/bvr/core/PracticePlanTodos.js");
    const groups = PracticePlanTodos.outstanding(plan?.content);
    if (groups.length == 0) return;

    const { dialog } = this.bvr.ui.settingsCopy("practicePlanTodos");
    this.bvr.ui.buildMenu({ ...dialog, menuMessage: PracticePlanTodos.message(groups) }).show();
  }

  delete() {
    if (!this.team.season.ensureCurrentSeason()) return;
    const planID = this.#pickPlan();
    if (planID == undefined) return;

    const plan = DraftsRuntime.findDraft(this.practicePlans[planID]);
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

  #savePracticePlan(plan, dryRun) {
    const { flag, tags = [] } = this.#planMarks(dryRun);
    tags.forEach((tag) => plan.draft.addTag(tag));
    plan.flag(flag);
    plan.save();
    if (!dryRun) this.store.savePracticePlan(this.planID, plan.draftID);
  }

  #planMarks(dryRun) {
    return this.bvr.ui.settings("practicePlanMarks")[dryRun ? "test" : "plan"];
  }

  #unflagPreviousPlan() {
    const previousID = this.store.practicePlanKey(`W${this.#getCurrentWeek() - 1}`);
    const draftID = this.practicePlans?.[previousID];
    if (draftID == undefined) return;

    const previous = DraftsRuntime.findDraft(draftID);
    if (previous == undefined) return;
    previous.isFlagged = false;
    previous.update();
  }

  #insertPracticePlanLink(title) {
    if (title == undefined) {
      return this.bvr.ui.displayAppMessage("error", "The new practice plan has no title.");
    }
    this.coachingDocument.addPlanLink(this.teamName, title);
  }

  #pickPlan() {
    const planIDs = PracticePlan.newestFirst(Object.keys(this.practicePlans || {}));
    if (planIDs.length == 0) {
      this.bvr.ui.displayAppMessage("info", `${this.teamName} has no practice plans this season.`);
      return undefined;
    }

    const { pickPlan } = this.bvr.ui.settingsCopy("deletePracticePlan");
    const menuItems = planIDs.map((planID) => {
      const plan = Draft.find(this.practicePlans[planID]);
      const name = plan == undefined ? `${planID} (draft not found)` : plan.displayTitle;
      return /** @type {MenuItem} */ ({ type: "button", data: { name, value: planID } });
    });
    const prompt = this.bvr.ui.buildMenu({ ...pickPlan, menuItems });
    if (prompt.show() == false) return undefined;
    return prompt.buttonPressed;
  }

  #confirmDelete(title) {
    const { confirmPrompt } = this.bvr.ui.settingsCopy("deletePracticePlan");
    const menuMessage = `${confirmPrompt.menuMessage}\n\n${title}`;
    return this.bvr.ui.yesNoPrompt({ ...confirmPrompt, menuMessage }) == "yes";
  }

  #removePracticePlanLink(title) {
    this.coachingDocument.removePlanLink(title);
  }

  #scheduleTags() {
    const monday = this.monday;
    const calendarName = this.team.calendar;
    const calendar = calendarName == undefined ? undefined : Calendar.find(calendarName);
    if (calendarName != undefined && calendar == undefined) {
      this.bvr.ui.displayAppMessage("warning", `There is no calendar named ${calendarName}.`);
    }

    const events = calendar == undefined ? [] : calendar.events(monday, WeeklySchedule.addDays(monday, 7));
    return PracticePlan.scheduleTags(events, monday);
  }

  #pickWeek() {
    PracticePlan.#requireWeeklySchedule();
    const monday = WeeklySchedule.pickWeek(this.bvr.ui, "practicePlanWeek");
    if (monday == undefined) return false;

    this.#monday = monday;
    return true;
  }

  #hasStartDate() {
    if (this.teamStartDate != undefined) return true;

    this.bvr.ui.displayAppMessage(
      "info",
      `${this.teamName}'s current season has no start date. Run Start New Season, or set startDate in its team file.`,
    );
    return false;
  }

  #getCurrentWeek() {
    return PracticePlan.weekNumber(this.teamStartDate, this.monday);
  }

  // **********************
  // Static Functions
  // **********************

  static planMonday(date) {
    PracticePlan.#requireWeeklySchedule();
    return WeeklySchedule.scheduleMonday(date);
  }

  static scheduleTags(events, monday) {
    PracticePlan.#requireWeeklySchedule();
    const tags = {};
    WeeklySchedule.dayNames.forEach((day, index) => {
      const lines = WeeklySchedule.eventsOn(events, WeeklySchedule.addDays(monday, index))
        .filter((event) => !PracticePlan.isPractice(event))
        .map((event) => `- ${PracticePlan.describeEvent(event)}`);
      tags[`${day.toLowerCase()}_schedule`] = lines.length > 0 ? lines.join("\n") : "- ";
    });
    return tags;
  }

  static isPractice(event) {
    return `${event.title || ""}`.trim().toLowerCase() == "practice";
  }

  static describeEvent(event) {
    const calendarTitle = `${event.title || ""}`.trim();
    const title = PracticePlan.isHighlighted(calendarTitle) ? `**${calendarTitle}**` : calendarTitle;
    const notes = `${event.notes || ""}`
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line != "")
      .join(", ");
    return notes == "" ? title : `${title} (${notes})`;
  }

  static isHighlighted(title) {
    if (typeof Game == "undefined") require("modules/bvr/core/Game.js");
    return title.toLowerCase() == "no practice" || Game.parseCalendarTitle(title) != undefined;
  }

  static newestFirst(planIDs) {
    const week = (planID) => Number(`${planID}`.split("W").pop());
    return [...planIDs].sort((a, b) => week(b) - week(a));
  }

  static #requireTemplate() {
    if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
  }

  static #requireWeeklySchedule() {
    if (typeof WeeklySchedule == "undefined") require("modules/bvr/core/WeeklySchedule.js");
  }

  static weekNumber(startDate, currentDate = new Date()) {
    if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");
    const start = BVRUtilities.parseDateYMD(startDate);
    const msPerWeek = 7 * 24 * 60 * 60 * 1000;
    const weeks = (this.isoMonday(currentDate) - this.isoMonday(start)) / msPerWeek;
    return Math.floor(weeks) + 1;
  }

  static isoMonday(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const day = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() - day + 1);
    return d.getTime();
  }

  #getNextWeek() {
    return this.#getCurrentWeek() + 1;
  }
}
