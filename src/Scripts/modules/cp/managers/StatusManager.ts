if (typeof BaseManager == "undefined") require("modules/cp/managers/BaseManager.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class StatusManager extends BaseManager {
  constructor(context: ManagerContext) {
    super(context);
  }

  updateStatus(docID?: string, docIDType?: DocIDType): StatusUpdateResult {
    const { missingDocument, errorMessage2, successMessage, missingDestination, menuSettings } =
      this.settings.updateStatusOfDoc;

    if (this.activeDoc == undefined) {
      this.activeDoc = this.documentFactory.load({
        docID: docID,
        docIDType: docIDType,
      });
    }

    if (this.activeDoc == undefined) {
      return this.displayAppMessage("error", missingDocument, {
        errorMessage: missingDocument,
        class: "StatusManager",
        function: "updateStatus()",
        docID: docID,
        docIDType: docIDType,
      });
    }

    if (this.activeDoc.title == undefined) {
      if ("errorShown" in this.activeDoc && this.activeDoc.errorShown) return;
      return this.displayAppMessage("error", errorMessage2, {
        errorMessage: errorMessage2,
        class: "StatusManager",
        function: "updateStatus()",
        activeDoc: this.activeDoc,
      });
    }

    if (this.activeDoc.inPipeline == false) {
      return { action: "addToPipeline", docID, docIDType };
    }

    const record = this.db.retrieveRecordByDocID(this.activeDoc);
    if (this.db.databaseError) {
      return this.throwDBError("StatusManager.updateStatus()");
    }
    this.activeDoc.record = record;

    const menu = this.ui.buildMenu({
      ...menuSettings,
      menuMessage: `${menuSettings.menuMessage}${this.activeDoc.title} is '${this.activeDoc.status}.'`,
      menuItems: this.statuses.generateStatusMenuItems(this.activeDoc.status),
    });
    if (menu.show() == false) return DraftsRuntime.cancel();

    const newStatus = menu.buttonPressed;
    if (newStatus == "back") {
      return { action: "back" };
    }
    if (record != undefined && !this.restoreMissingDestination(this.activeDoc, record, missingDestination)) {
      return DraftsRuntime.cancel();
    }

    this.activeDoc.status = newStatus;

    const { convertDoc, newDocType } = this.destinations.lookupDocConversionData(
      this.activeDoc.destination,
      newStatus
    );

    if (convertDoc && this.activeDoc.docIDType == "DraftsID") {
      return { action: "convertDoc", newDocType };
    }

    this.#updateRecentRecords();
    this.#updateDatabase();

    if (this.db.databaseError) {
      return this.throwDBError("StatusManager.updateStatus()");
    }

    this.displayAppMessage("success", successMessage + newStatus);
    return true;
  }

  syncStatusFromDatabase(targetId: string): true | void {
    const docData: DocLocator = { docID: targetId, docIDType: "UlyssesID" };
    const record = this.db.retrieveRecordByDocID(docData);
    const errorMessage = "No record found with that Target ID!";

    if (this.db.databaseError) {
      return this.throwDBError("StatusManager.syncStatusFromDatabase()");
    }
    if (record == undefined) {
      return this.displayAppMessage("error", errorMessage, {
        errorMessage: errorMessage,
        class: "StatusManager",
        function: "syncStatusFromDatabase()",
        targetId: targetId,
        docData: docData,
        record: record,
      });
    }

    this.activeDoc = this.documentFactory.load(docData);
    if (this.activeDoc == undefined) return DraftsRuntime.cancel();
    this.activeDoc.status = record.Status;

    return true;
  }

  #updateDatabase(): ContentRecord | false {
    return this.db.updateUsingDoc(this.activeDoc);
  }

  #updateRecentRecords(): boolean {
    return this.recent.save(this.activeDoc);
  }
}
