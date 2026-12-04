if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
if (typeof TmplSettings == "undefined") require("modules/bvr/utils/TmplSettings.js");
if (typeof TeamEmailList == "undefined") require("modules/bvr/utils/TeamEmailList.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");

class TeamEmail {
  /** @type {BVR} */
  #bvr;
  /** @type {Team} */
  #team;
  /** @type {TeamTemplateSettings} */
  #tmplSettings;

  /**
   * @param {BVRDependencies} dependencies
   */
  constructor({ bvr, team, tmplSettings }) {
    this.#bvr = bvr;
    this.#team = team;
    this.#tmplSettings = tmplSettings;
  }

  get #ui() {
    return this.#bvr.ui;
  }

  get #season() {
    return this.#team.season;
  }

  get #messages() {
    return this.#ui.settings("teamEmail").messages;
  }

  /**
   * @param {Draft} target
   * @param {UIService<BVRUISections>} ui
   * @returns {void}
   */
  static clean(target, ui) {
    const { messages } = ui.settings("teamEmail");
    const list = new TeamEmailList(target.content);
    if (!list.hasSections) return ui.displayAppMessage("error", messages.noSections);

    target.content = list.cleanedContent;
    target.update();

    const count = list.recipients.length;
    if (list.invalid.length == 0) return ui.displayAppMessage("success", BVRUtilities.fill(messages.cleaned, { count }));
    const addresses = list.invalid.join(", ");
    ui.displayAppMessage("warning", BVRUtilities.fill(messages.cleanedWithInvalid, { count, addresses }));
  }

  /**
   * @param {{ subject?: string, body?: string }} [message]
   * @returns {void}
   */
  create({ subject, body } = {}) {
    const season = this.#season;
    if (!season.usesTeamFile) {
      return this.#ui.displayAppMessage("info", `${season.teamName} still uses records.json. Run bun run bvr:migrate first.`);
    }
    if (!season.ensureCurrentSeason()) return;

    const listDraft = this.#listDraft();
    if (listDraft == undefined) return this.#startList();

    const recipients = this.#recipientsFrom(listDraft);
    if (recipients == undefined) return;

    const cc = this.#ccRecipients();
    if (cc == undefined) return;

    const emailSubject = subject ?? this.#askSubject();
    if (emailSubject == undefined) return;

    const email = new Template(this.#emailSettings({ subject: emailSubject, body }, recipients, cc));
    email.archive().save().activate();
  }

  #listDraft() {
    const draftID = this.#season.currentSeasonData.teamEmailsDraftID;
    if (!draftID) return undefined;
    const found = Draft.find(draftID);
    return found == undefined || found.isTrashed ? undefined : found;
  }

  #startList() {
    const season = this.#season;
    const headings = TeamEmailList.headings;
    const tags = { player_heading: headings.players, parent_heading: headings.parents };
    const listDraft = new Template(this.#templateSettings("teamEmailList", tags));
    listDraft.archive().save();
    season.store.updateSeason(season.currentSeasonID, { teamEmailsDraftID: listDraft.draftID });
    season.store.save();
    listDraft.activate();
    this.#ui.displayAppMessage("info", BVRUtilities.fill(this.#messages.listCreated, { title: listDraft.displayTitle }));
  }

  #recipientsFrom(listDraft) {
    const list = new TeamEmailList(listDraft.content);
    const title = listDraft.displayTitle;
    if (list.invalid.length > 0) {
      const addresses = list.invalid.join(", ");
      return this.#error(BVRUtilities.fill(this.#messages.invalidAddresses, { title, addresses }));
    }
    if (list.recipients.length == 0) return this.#error(BVRUtilities.fill(this.#messages.noAddresses, { title }));
    return list.recipients;
  }

  #ccRecipients() {
    const staff = this.#bvr.staff;
    const initials = this.#season.currentSeasonData.ccStaff || [];
    const unknown = staff.unknown(initials);
    if (unknown.length > 0) {
      return this.#error(BVRUtilities.fill(this.#messages.unknownStaff, { initials: unknown.join(", ") }));
    }
    const emails = staff.contacts(initials, "email");
    return initials.map((person, index) => TeamEmail.#formatAddress(staff.detail(person, "name"), emails[index]));
  }

  static #formatAddress(name, email) {
    return name ? `${name} <${email}>` : email;
  }

  #askSubject() {
    const { subjectPrompt } = this.#ui.settingsCopy("teamEmail");
    const prompt = this.#ui.buildMenu(subjectPrompt);
    if (prompt.show() == false) return undefined;

    const subject = `${prompt.fieldValues.subject || ""}`.trim();
    if (subject == "") return this.#info(this.#messages.noSubject);
    return subject;
  }

  #emailSettings({ subject, body }, recipients, cc) {
    const tags = { subject, to: recipients.join(", ") };
    if (body) tags.body = body;
    if (cc.length > 0) tags.cc = cc.join(", ");
    return this.#templateSettings("teamEmail", tags);
  }

  #templateSettings(key, tags) {
    const settings = /** @type {any} */ (new TmplSettings(this.#team.gblTmplSettings, this.#tmplSettings[key]));
    return { ...settings, templateTags: { ...settings.templateTags, ...tags } };
  }

  #error(message) {
    this.#ui.displayAppMessage("error", message);
    return undefined;
  }

  #info(message) {
    this.#ui.displayAppMessage("info", message);
    return undefined;
  }
}
