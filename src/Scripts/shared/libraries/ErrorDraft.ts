if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class ErrorDraft {
  static settingsFile = "/Library/Data/error-draft.json";
  static openerActionName = "Open Error Draft";
  static entrySeparator = "\n\n---\n\n";
  static #draft: Draft | undefined;

  static record(message: string, detailLines: string[] = []): void {
    try {
      const isFirstError = ErrorDraft.#draft == undefined;
      const target = ErrorDraft.#write(message, detailLines);
      if (isFirstError) DraftsRuntime.queueEvenIfStopped(ErrorDraft.openerActionName, target);
    } catch (error) {
      console.log(`No error draft was made for "${message}": ${error}`);
    }
  }

  static #write(message: string, detailLines: string[]): Draft {
    const settings = ErrorDraft.#settings();
    const entry = ErrorDraft.#entry(settings, message, detailLines);
    const separator = ErrorDraft.#draft == undefined ? "\n\n" : ErrorDraft.entrySeparator;
    const target = ErrorDraft.#draft ?? ErrorDraft.#create(settings);

    target.append(entry, separator);
    target.update();
    ErrorDraft.#draft = target;
    return target;
  }

  static #settings(): ErrorDraftSettings {
    return FileManager.createCloud().readJSON(ErrorDraft.settingsFile) as ErrorDraftSettings;
  }

  static #create(settings: ErrorDraftSettings): Draft {
    const created = Draft.create();
    created.addTag(settings.tag);
    created.content = `# ${settings.heading} ${ErrorDraft.#actionName(settings)}`;
    return created;
  }

  static #actionName(settings: ErrorDraftSettings): string {
    return typeof action == "undefined" ? settings.unknownAction : action.name;
  }

  static #entry(settings: ErrorDraftSettings, message: string, detailLines: string[]): string {
    const when = `- ${settings.labels.when}: ${strftime(new Date(), settings.timeFormat)}`;
    return [message, "", when, ...ErrorDraft.#ranOn(settings), ...detailLines].join("\n");
  }

  static #ranOn(settings: ErrorDraftSettings): string[] {
    if (typeof draft == "undefined" || Draft.find(draft.uuid) == undefined) return [];
    const title = draft.displayTitle || settings.labels.untitled;
    return [`- ${settings.labels.ranOn}: [${title}](${draft.permalink})`];
  }
}
