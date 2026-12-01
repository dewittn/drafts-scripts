if (typeof EmailDraft == "undefined") require("modules/nr/EmailDraft.js");
if (typeof Template == "undefined") require("modules/cp/templates/Template.js");

class NewEmail {
  #settings;
  #ui;

  constructor(settings, ui) {
    this.#settings = settings;
    this.#ui = ui;
  }

  get settings() {
    return this.#settings;
  }

  create() {
    const { templateFile, draftTags } = this.settings;
    if (Template.load(templateFile) == undefined) {
      return this.#ui.displayErrorMessage(`Email template "${templateFile}" could not be read!`, {
        class: "NewEmail",
        function: "create()",
        templateFile,
      });
    }

    const person = this.#promptForPerson();
    if (person == undefined) return false;

    return new Template({ templateFile, templateTags: person, draftTags }).archive().save().activate();
  }

  #promptForPerson(entered = {}, problem = "") {
    const prompt = this.#ui.buildMenu(this.#personMenu(entered, problem));
    if (prompt.show() == false) return undefined;

    const { name = "", email = "" } = prompt.fieldValues;
    const person = { name: name.trim(), email: email.trim() };

    const newProblem = this.#problemWith(person);
    return newProblem ? this.#promptForPerson(person, newProblem) : person;
  }

  #personMenu(entered, problem) {
    const { menuSettings } = this.settings;
    const menuItems = menuSettings.menuItems.map((item) =>
      item.type == "textField" ? { ...item, data: { ...item.data, initialText: entered[item.data.name] ?? "" } } : item,
    );
    return { ...menuSettings, menuMessage: problem || menuSettings.menuMessage, menuItems };
  }

  #problemWith({ name, email }) {
    const { messages } = this.settings;
    if (name == "") return messages.missingName;
    if (email != "" && EmailDraft.parseAddress(email) == undefined) {
      return messages.invalidAddress.replace("[[address]]", () => email);
    }
    return "";
  }
}
