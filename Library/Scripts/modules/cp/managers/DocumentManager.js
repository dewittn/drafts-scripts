if (typeof BaseManager == "undefined") require("modules/cp/managers/BaseManager.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class DocumentManager extends BaseManager {
  constructor(context) {
    super(context);
  }

  /**
   * @param {string} docID
   * @param {string} docIDType
   */
  open(docID, docIDType) {
    const { docNotFound, recentDocsNotSaved } = this.settings.openDoc;

    if (this.activeDoc == undefined) {
      this.activeDoc = this.documentFactory.load({
        docID: docID,
        docIDType: docIDType,
      });
    }

    if (this.activeDoc == undefined) {
      return this.displayAppMessage("error", docNotFound, {
        errorMessage: docNotFound,
        activeDoc: this.activeDoc,
      });
    }

    if (!this.#updateRecentRecords()) {
      this.displayAppMessage("info", recentDocsNotSaved, {
        recentRecordsUpdated: false,
        activeDoc: this.activeDoc,
      });
    }

    this.activeDoc.open();
  }

  create() {
    this.activeDoc = this.documentFactory.create("draft");
    this.activeDoc.save();
    return this.activeDoc;
  }

  /**
   * @returns {boolean | void}
   */
  delete() {
    const { menuSettings, confirmSettings, successMessages } = this.settings.delContent;
    if (this.activeDoc == undefined) return false;

    const menu = this.ui.buildMenu({
      ...menuSettings,
      menuMessage: menuSettings.menuMessage.concat(this.activeDoc.title),
    });
    if (menu.show() == false) return DraftsRuntime.cancel();

    const level = menu.buttonPressed;
    if (level != "recent" && this.#confirmDelete(confirmSettings, level) == false) return false;

    if (level != "recent" && this.#removeFromPipeline() == false) return false;
    if (level == "document") this.activeDoc.delete();
    this.recent.delete(this.activeDoc);

    this.displayAppMessage("success", successMessages[level]);
    return true;
  }

  /**
   * @param {string} docIDType
   * @param {string} docID
   */
  modify(docIDType, docID) {
    const { errorMessage, menuSettings } = this.settings.modifyActiveDoc;

    if (this.activeDoc == undefined) {
      this.activeDoc = this.documentFactory.load({
        docID: docID,
        docIDType: docIDType,
      });
    }

    if (this.activeDoc == undefined) {
      return this.displayAppMessage("error", errorMessage, {
        errorMessage: errorMessage,
        class: "DocumentManager",
        function: "modify()",
        docIDType: docIDType,
        docID: docID,
      });
    }

    if (this.activeDoc.docIDType == "DraftsID") {
      menuSettings.menuItems.push({
        type: "button",
        data: {
          name: "Convert Draft to Other Document",
          value: "convertDraft",
        },
      });
    }

    menuSettings.menuMessage = menuSettings.menuMessage.concat(
      this.activeDoc.title
    );

    const menu = this.ui.buildMenu(menuSettings);
    if (menu.show() == false) return DraftsRuntime.cancel();

    return menu.buttonPressed;
  }

  #confirmDelete(confirmSettings, level) {
    const answer = this.ui.yesNoPrompt({
      menuTitle: confirmSettings.menuTitle,
      menuMessage: confirmSettings.messages[level],
    });
    return answer == "yes";
  }

  #removeFromPipeline() {
    if (this.db.deleteUsingDoc(this.activeDoc) == false) {
      this.throwDBError("DocumentManager.delete()");
      return false;
    }

    this.activeDoc.inPipeline = false;
    return true;
  }

  #updateRecentRecords() {
    return this.recent.save(this.activeDoc);
  }
}
