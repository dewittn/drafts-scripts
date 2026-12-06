require("shared/libraries/DraftsUI.js");
require("modules/cp/templates/Template.js");
require("shared/libraries/Dates.js");

const ui = new DraftsUI();
ui.debug = true;
const templateFile = "cp/application.md";
/** @type {MenuPrompt} */
const menuSettings = {
  menuTitle: "Select Due Date",
  menuMessage: "Please select the due date for this application:",
  menuItems: [
    {
      type: "datePicker",
      data: {
        name: "dueDate",
        label: "date:",
        initialDate: new Date(),
        options: { mode: "date" },
      },
    },
    {
      type: "button",
      data: { name: "Select", value: "select", isDefault: true },
    },
  ],
};

function createTemplate() {
  const dueDate = datePrompt.fieldValues["dueDate"];

  const application = new Template({
    templateFile: templateFile,
    templateTags: {
      due_date: Dates.formatYMD(dueDate),
    },
    draftTags: ["application"],
  });

  application.save().activate();
}

const datePrompt = ui.buildMenu(menuSettings);
if (datePrompt.show()) createTemplate();
