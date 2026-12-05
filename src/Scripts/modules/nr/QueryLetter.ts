if (typeof Template == "undefined") require("modules/cp/templates/Template.js");
if (typeof TextUtilities == "undefined") require("modules/cp/utils/TextUtilities.js");

class QueryLetter {
  #settings: QueryLetterSettings;
  #ui: UIService;
  #sourceDraft: Draft | undefined;

  constructor(settings: QueryLetterSettings, ui: UIService, sourceDraft?: Draft) {
    this.#settings = settings;
    this.#ui = ui;
    this.#sourceDraft = sourceDraft;
  }

  static parseAgentLabel(label: string = ""): AgentName {
    const plain = label
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[*_`]/g, "")
      .trim();

    const match = plain.match(/^(.*?)(?:\s*\((.*?)\))?(?:\s+[-–—]\s+(.*))?$/);
    if (match == null) return { name: plain, note: "" };

    const note = [match[2], match[3]].filter(Boolean).join(" – ");
    return { name: match[1].trim(), note };
  }

  get settings(): QueryLetterSettings {
    return this.#settings;
  }

  get sourceDraft(): Draft | undefined {
    if (this.#sourceDraft != undefined) return this.#sourceDraft;

    const { sourceDraftUUID, sourceTag } = this.settings;
    const found = Draft.find(sourceDraftUUID) ?? Draft.query("", "all", [sourceTag])[0];

    const openDraft = typeof draft == "undefined" ? undefined : draft;
    this.#sourceDraft = openDraft?.uuid == found?.uuid ? openDraft : found;
    return this.#sourceDraft;
  }

  create(): Template | false | undefined {
    const sourceDraft = this.sourceDraft;
    if (sourceDraft == undefined) {
      return this.#ui.displayErrorMessage("Agent list draft could not be found!", {
        class: "QueryLetter",
        function: "create()",
        sourceDraftUUID: this.settings.sourceDraftUUID,
        sourceTag: this.settings.sourceTag,
      });
    }

    const agents = QueryLetter.#remainingAgents(sourceDraft);
    if (agents.length == 0) {
      return this.#ui.displayAppMessage("info", "Every agent on the list has been queried!");
    }

    const selection = this.#promptForAgent(agents);
    if (selection == undefined) return false;

    const { agent, templateTags, choiceTags } = selection;
    const letter = this.#createLetter(agent, templateTags, choiceTags);
    if (!letter) return false;

    QueryLetter.#markQueried(sourceDraft, agent);
    letter.activate();
    this.#ui.displayAppMessage("success", `Query letter created for ${agent.name}`);
    return letter;
  }

  static #remainingAgents(sourceDraft: Draft): QueryAgent[] {
    return sourceDraft.incompleteTasks.map((task) => ({
      task,
      ...QueryLetter.parseAgentLabel(task.label),
    }));
  }

  #promptForAgent(agents: QueryAgent[]): AgentSelection | undefined {
    const { menuSettings, pickerData } = this.settings;
    const names = agents.map((agent) => (agent.note ? `${agent.name} (${agent.note})` : agent.name));

    const menu = { ...menuSettings, menuItems: [...(menuSettings.menuItems ?? [])] };
    menu.menuItems.unshift({ type: "picker", data: { ...pickerData, columns: [names] } });

    const prompt = this.#ui.buildMenu(menu);
    if (prompt.show() == false) return undefined;

    const { [pickerData.name]: pickerValue, ...fieldValues } = prompt.fieldValues;
    const agent = agents[pickerValue[0]];
    const templateTags = { agent: agent.name, agentNote: agent.note, ...this.#templateTagsFrom(fieldValues) };

    return { agent, templateTags, choiceTags: this.#choiceTags(fieldValues) };
  }

  #templateTagsFrom(fieldValues: Record<string, unknown>): QueryTemplateTags {
    const templateTags: QueryTemplateTags = {};
    for (const [key, value] of Object.entries(fieldValues)) {
      if (typeof value == "string" || typeof value == "boolean") templateTags[key] = value;
      if (Array.isArray(value)) {
        const choices = value.map((choice) => choice.toLowerCase());
        templateTags[key] = choices.join(", ");
        choices.forEach((choice) => (templateTags[`${key}_${choice.replace(/\s+/g, "_")}`] = choice));
      }
    }
    return templateTags;
  }

  #choiceTags(fieldValues: Record<string, unknown>): string[] {
    const { tagFields = [] } = this.settings;
    const text = new TextUtilities();
    return tagFields
      .flatMap((field) => QueryLetter.#listValue(fieldValues[field]))
      .map((choice) => text.convertTitleToSlug(choice));
  }

  static #listValue(value: unknown): string[] {
    return Array.isArray(value) ? value : [];
  }

  #createLetter(agent: QueryAgent, templateTags: QueryTemplateTags, choiceTags: string[] = []): Template | false {
    const { templateFile, workspaceName, flag } = this.settings;
    const draftTags = [...(this.settings.draftTags ?? []), ...choiceTags];

    if (Template.load(templateFile) == undefined) {
      return this.#ui.displayErrorMessage(`Query letter template "${templateFile}" could not be read!`, {
        class: "QueryLetter",
        function: "#createLetter()",
        templateFile,
      });
    }

    const letter = new Template({ templateFile, templateTags, draftTags, workspaceName });
    if (flag != undefined) letter.flag(flag);
    return letter.archive().save();
  }

  static #markQueried(sourceDraft: Draft, agent: QueryAgent): void {
    sourceDraft.completeTask(agent.task);
    sourceDraft.update();
  }
}
