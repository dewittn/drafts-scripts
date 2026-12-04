require("modules/cp/templates/Template.js");
require("modules/cp/templates/AuthorUpdate.js");
require("modules/cp/templates/BeyondTheBook.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class TemplateFactory {
  #ui;
  #settings;

  constructor(dependencyProvider) {
    this.#ui = dependencyProvider.ui;
    this.#settings = dependencyProvider.settings;
  }

  create(settings) {
    const { destination, templateName, uiSettings } = settings;

    switch (templateName) {
      case "authorUpdate":
        return new AuthorUpdate();
      case "beyondTheBook":
        return new BeyondTheBook();
      default:
        const { infoMessage, menuSettings } = uiSettings;
        const menu = this.#ui.buildMenu(menuSettings);
        if (menu.show() == false) return DraftsRuntime.cancel();

        const title = this.#ui.utilities.getTextFieldValueFromMenu(menu);
        const status = menu.buttonPressed;
        return new Template({
          templateFile: "cp/default.md",
          templateTags: {
            title: title,
          },
          draftTags: [status, destination],
        });
    }
  }
}
