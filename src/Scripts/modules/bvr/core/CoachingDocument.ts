if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");
if (typeof MarkdownSections == "undefined") require("shared/libraries/MarkdownSections.js");

class CoachingDocument {
  #bvr: BVR;

  constructor(bvr: BVR) {
    this.#bvr = bvr;
  }

  get draft(): Draft {
    return DraftsRuntime.findDraft(this.#bvr.coachingDraftID);
  }

  addPlanLink(teamName: string, title: string): void {
    const link = CoachingDocument.link(title);
    this.#edit((content) => CoachingDocument.addLink(content, teamName, link));
  }

  removePlanLink(title: string): void {
    const link = CoachingDocument.link(title);
    this.#edit((content) => CoachingDocument.removeLink(content, link));
  }

  cleanUp(): void {
    let result: PlanLinkPlacement | undefined;
    this.#edit((content) => {
      result = CoachingDocument.placeLinks(content, this.#activePlanLinks());
      return result.content;
    });
    if (result != undefined) this.#reportCleanUp(result);
  }

  #edit(change: (content: string) => string): void {
    const coachingDraft = this.draft;
    if (coachingDraft == undefined) {
      return this.#bvr.ui.displayAppMessage("error", "The BVR Coaching draft was not found. Check coachingDraftID in bvr/settings.");
    }

    const content = change(coachingDraft.content);
    if (content == coachingDraft.content) return;
    coachingDraft.content = content;
    coachingDraft.update();
  }

  #activePlanLinks(): PlanLink[] {
    if (typeof Settings == "undefined") require("modules/cp/filesystems/CloudFS.js");
    if (typeof TeamFileStore == "undefined") require("modules/bvr/storage/TeamFileStore.js");
    if (typeof PracticePlan == "undefined") require("modules/bvr/core/PracticePlan.js");

    const teamsData = new Settings(this.#bvr.teamSettingsFile).load("teamsData") as TeamData[];
    const today = this.#bvr.formatDateYMD(new Date());
    const activeTeams = TeamFileStore.activeTeams(teamsData, (id) => this.#bvr.teamFilePath(id), today);

    return activeTeams.flatMap(({ team, store }) => {
      const plans = store.practicePlans || {};
      return PracticePlan.newestFirst(Object.keys(plans))
        .reverse()
        .map((planID) => Draft.find(plans[planID]))
        .filter((plan) => plan != undefined)
        .map((plan) => ({ teamName: team.name, link: CoachingDocument.link(plan.displayTitle) }));
    });
  }

  #reportCleanUp({ moved, ambiguous }: PlanLinkPlacement): void {
    const ui = this.#bvr.ui;
    if (ambiguous.length > 0) {
      ui.displayAppMessage("warning", `Left in place, more than one team has a plan named: ${ambiguous.join(", ")}`);
    }
    if (moved.length > 0) {
      const links = moved.length == 1 ? "link" : "links";
      ui.displayAppMessage("success", `Moved ${moved.length} practice plan ${links}.`);
    } else if (ambiguous.length == 0) {
      ui.displayAppMessage("info", "The coaching document is already tidy.");
    }
  }

  // **********************
  // Static Functions
  // **********************

  static link(title: string): string {
    return DraftsRuntime.wikiLink(title);
  }

  static heading(teamName: string): string {
    return `## ${teamName}`;
  }

  static addLink(content: string, teamName: string, link: string): string {
    const heading = CoachingDocument.heading(teamName);
    const lines = CoachingDocument.#withSection(`${content}`.split("\n"), heading);
    const body = MarkdownSections.body(lines, heading) || [];

    let end = body.length;
    while (end > 0 && body[end - 1].trim() == "") end--;
    const newBody = [...body.slice(0, end), link, ...body.slice(end)];
    return MarkdownSections.replaceBody(lines, heading, newBody).join("\n");
  }

  static removeLink(content: string, link: string): string {
    return `${content}`
      .split("\n")
      .filter((line) => line.trim() != link)
      .join("\n");
  }

  static placeLinks(content: string, plans: PlanLink[]): PlanLinkPlacement {
    const teamsByLink = new Map<string, Set<string>>();
    plans.forEach(({ teamName, link }) => {
      teamsByLink.set(link, new Set([...(teamsByLink.get(link) || []), teamName]));
    });

    const moved: string[] = [];
    const ambiguous: string[] = [];
    let text = `${content}`;
    plans.forEach(({ teamName, link }) => {
      if ((teamsByLink.get(link)?.size ?? 0) > 1) {
        if (!ambiguous.includes(link)) ambiguous.push(link);
        return;
      }
      const placed = CoachingDocument.#placeLink(text, teamName, link);
      if (placed == text) return;
      text = placed;
      moved.push(link);
    });

    return { content: text, moved, ambiguous };
  }

  static #placeLink(content: string, teamName: string, link: string): string {
    const heading = CoachingDocument.heading(teamName);
    const isLink = (line: string) => line.trim() == link;
    const lines = `${content}`.split("\n");
    const body = MarkdownSections.body(lines, heading) || [];

    const inSection = body.filter(isLink).length;
    const stray = lines.filter(isLink).length - inSection;
    if (stray == 0) return content;

    const withoutLink = CoachingDocument.removeLink(content, link);
    if (inSection == 0) return CoachingDocument.addLink(withoutLink, teamName, link);
    return MarkdownSections.replaceBody(withoutLink.split("\n"), heading, body).join("\n");
  }

  static #withSection(lines: string[], heading: string): string[] {
    if (MarkdownSections.headingIndex(lines, heading) != -1) return lines;

    const kept = [...lines];
    while (kept.length > 0 && kept[kept.length - 1].trim() == "") kept.pop();
    return [...kept, "", heading, ""];
  }
}
