if (typeof BaseManager == "undefined") require("modules/cp/managers/BaseManager.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class DocumentManager extends BaseManager {
  static #convertDraftButton: StepButton = {
    type: "button",
    data: { name: "Convert Draft to Other Document", value: "convertDraft" },
  };

  constructor(context: ManagerContext) {
    super(context);
  }

  open(docID?: string, docIDType?: DocIDType): void {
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

  create(): NewDraftDoc | undefined {
    const newDraft = this.documentFactory.create("draft");
    if (newDraft?.workingDraft == undefined) return undefined;
    this.activeDoc = newDraft;
    newDraft.save();
    return newDraft;
  }

  delete(): boolean | void {
    const { menuSettings, confirmSettings, successMessages } = this.settings.delContent;
    if (this.activeDoc == undefined) return false;

    const menu = this.ui.buildMenu({
      ...menuSettings,
      menuMessage: menuSettings.menuMessage.concat(this.activeDoc.title ?? ""),
    });
    if (menu.show() == false) return DraftsRuntime.cancel();

    const level = menu.buttonPressed;
    if (level != "recent" && this.#confirmDelete(confirmSettings, level) == false) return false;

    if (level != "recent" && this.#removeFromPipeline(this.activeDoc) == false) return false;
    if (level == "document") this.activeDoc.delete();
    this.recent.delete(this.activeDoc);

    this.displayAppMessage("success", successMessages[level]);
    return true;
  }

  modify(docIDType: DocIDType | undefined, docID: string | undefined): string | void {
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

    const menuItems = this.activeDoc.docIDType == "DraftsID"
      ? [...menuSettings.menuItems, DocumentManager.#convertDraftButton]
      : menuSettings.menuItems;

    const menu = this.ui.buildMenu({
      ...menuSettings,
      menuMessage: `${menuSettings.menuMessage}${this.activeDoc.title ?? ""}`,
      menuItems,
    });
    if (menu.show() == false) return DraftsRuntime.cancel();

    return menu.buttonPressed;
  }

  #confirmDelete(confirmSettings: DeleteSettings["confirmSettings"], level: string): boolean {
    const answer = this.ui.yesNoPrompt({
      menuTitle: confirmSettings.menuTitle,
      menuMessage: confirmSettings.messages[level],
    });
    return answer == "yes";
  }

  #removeFromPipeline(doc: ManagedDoc): boolean {
    if (this.db.deleteUsingDoc(doc) == false) {
      this.throwDBError("DocumentManager.delete()");
      return false;
    }

    doc.inPipeline = false;
    return true;
  }

  #updateRecentRecords(): boolean {
    return this.recent.save(this.activeDoc);
  }
}
