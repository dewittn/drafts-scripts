if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
if (typeof TmplSettings == "undefined") require("modules/bvr/utils/TmplSettings.js");
if (typeof TeamEmailList == "undefined") require("modules/bvr/utils/TeamEmailList.js");
if (typeof BVRUtilities == "undefined") require("modules/bvr/utils/BVRUtilities.js");

class TeamEmail {
  #bvr: BVR;
  #team: Team;
  #tmplSettings: TeamTemplateSettings;

  constructor({ bvr, team, tmplSettings }: BVRDependencies) {
    this.#bvr = bvr;
    this.#team = team;
    this.#tmplSettings = tmplSettings;
  }

  get #ui(): UIService<BVRUISections> {
    return this.#bvr.ui;
  }

  get #season(): Season {
    return this.#team.season;
  }

  get #messages(): Record<string, string> {
    return this.#ui.settings("teamEmail").messages;
  }

  static clean(target: Draft, ui: UIService<BVRUISections>): void {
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

  static addressTags({ to, cc }: TeamEmailAddresses): { to: string; cc?: string } {
    return cc.length > 0 ? { to: to.join(", "), cc: cc.join(", ") } : { to: to.join(", ") };
  }

  create({ subject, body }: Partial<TeamEmailMessage> = {}): void {
    const addresses = this.addresses();
    if (addresses == undefined) return;

    const emailSubject = subject ?? this.#askSubject();
    if (emailSubject == undefined) return;

    const email = new Template(this.#emailSettings({ subject: emailSubject, body }, addresses));
    email.archive().save().activate();
  }

  addresses(): TeamEmailAddresses | undefined {
    const season = this.#season;
    const entry = season.ensureCurrentSeason() ? season.currentSeasonData : undefined;
    if (entry == undefined) return undefined;

    const listDraft = this.#listDraft(entry);
    if (listDraft == undefined) {
      this.#startList();
      return undefined;
    }

    const to = this.#recipientsFrom(listDraft);
    if (to == undefined) return undefined;

    const cc = this.#ccRecipients(entry);
    if (cc == undefined) return undefined;

    return { to, cc };
  }

  #listDraft(entry: SeasonData): Draft | undefined {
    const draftID = entry.teamEmailsDraftID;
    if (!draftID) return undefined;
    const found = Draft.find(draftID);
    return found == undefined || found.isTrashed ? undefined : found;
  }

  #startList(): void {
    const season = this.#season;
    const headings = TeamEmailList.headings;
    const tags = { player_heading: headings.players, parent_heading: headings.parents };
    const listDraft = new Template(this.#templateSettings("teamEmailList", tags));
    if (listDraft.templateMissing) return;
    listDraft.archive().save();
    season.store.updateSeason(season.currentSeasonID, { teamEmailsDraftID: listDraft.draftID });
    season.store.save();
    listDraft.activate();
    this.#ui.displayAppMessage("info", BVRUtilities.fill(this.#messages.listCreated, { title: listDraft.displayTitle }));
  }

  #recipientsFrom(listDraft: Draft): string[] | undefined {
    const list = new TeamEmailList(listDraft.content);
    const title = listDraft.displayTitle;
    if (list.invalid.length > 0) {
      const addresses = list.invalid.join(", ");
      return this.#error(BVRUtilities.fill(this.#messages.invalidAddresses, { title, addresses }));
    }
    if (list.recipients.length == 0) return this.#error(BVRUtilities.fill(this.#messages.noAddresses, { title }));
    return list.recipients;
  }

  #ccRecipients(entry: SeasonData): string[] | undefined {
    const staff = this.#bvr.staff;
    const initials = entry.ccStaff || [];
    const unknown = staff.unknown(initials);
    if (unknown.length > 0) {
      return this.#error(BVRUtilities.fill(this.#messages.unknownStaff, { initials: unknown.join(", ") }));
    }
    const emails = staff.contacts(initials, "email");
    return initials.map((person, index) => TeamEmail.#formatAddress(staff.detail(person, "name"), emails[index]));
  }

  static #formatAddress(name: string | undefined, email: string): string {
    return name ? `${name} <${email}>` : email;
  }

  #askSubject(): string | undefined {
    const { subjectPrompt } = this.#ui.settingsCopy("teamEmail");
    const prompt = this.#ui.buildMenu(subjectPrompt);
    if (prompt.show() == false) return undefined;

    const subject = `${prompt.fieldValues.subject || ""}`.trim();
    if (subject == "") return this.#info(this.#messages.noSubject);
    return subject;
  }

  #emailSettings({ subject, body }: { subject: string; body: string | undefined }, addresses: TeamEmailAddresses): TmplSettings {
    const tags: Record<string, string> = { subject, ...TeamEmail.addressTags(addresses) };
    if (body) tags.body = body;
    return this.#templateSettings("teamEmail", tags);
  }

  #templateSettings(key: "teamEmail" | "teamEmailList", tags: Record<string, string>): TmplSettings {
    const settings = new TmplSettings(this.#team.gblTmplSettings, this.#tmplSettings[key]);
    return { ...settings, templateTags: { ...settings.templateTags, ...tags } };
  }

  #error(message: string): undefined {
    this.#ui.displayAppMessage("error", message);
    return undefined;
  }

  #info(message: string): undefined {
    this.#ui.displayAppMessage("info", message);
    return undefined;
  }
}
