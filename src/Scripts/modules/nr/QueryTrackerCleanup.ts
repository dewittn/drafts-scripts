if (typeof LanguageModel == "undefined") require("shared/libraries/LanguageModel.js");

class QueryTrackerCleanup {
  #settings: QueryTrackerSettings;
  #ui: UIService;

  constructor(settings: QueryTrackerSettings, ui: UIService) {
    this.#settings = settings;
    this.#ui = ui;
  }

  clean(email: Draft): boolean {
    const { languageModel, messages } = this.#settings;
    if (email.content.trim() == "") return this.#ui.displayErrorMessage(messages.emptyDraft);

    const model = LanguageModel.create(languageModel);
    const cleaned = model.respond(email.content);
    if (cleaned == undefined) {
      return this.#ui.displayErrorMessage(messages.failed.replace("[[error]]", model.lastError ?? ""), {
        class: "QueryTrackerCleanup",
        function: "clean()",
        model: languageModel.model,
        lastError: model.lastError,
      });
    }

    email.content = cleaned;
    email.update();
    this.#ui.displaySuccessMessage(messages.cleaned);
    return true;
  }
}
