if (typeof BaseManager == "undefined") require("modules/cp/managers/BaseManager.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class StatusManager extends BaseManager {
  constructor(context) {
    super(context);
  }

  /**
   * @param {string} docID
   * @param {string} docIDType
   * @returns {true | {action: "addToPipeline", docID: string, docIDType: string} | {action: "convertDoc", newDocType: string} | {action: "back"} | void}
   */
  updateStatus(docID, docIDType) {
    const { errorMessage, errorMessage2, successMessage, menuSettings } =
      this.settings.updateStatusOfDoc;

    if (this.activeDoc == undefined) {
      this.activeDoc = this.documentFactory.load({
        docID: docID,
        docIDType: docIDType,
      });
    }

    if (this.activeDoc == undefined) {
      return this.displayAppMessage("error", errorMessage, {
        errorMessage: errorMessage,
        class: "StatusManager",
        function: "updateStatus()",
        docID: docID,
        docIDType: docIDType,
      });
    }

    if (this.activeDoc.title == undefined) {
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

    this.activeDoc.record = this.db.retrieveRecordByDocID(this.activeDoc);
    if (this.db.databaseError) {
      return this.throwDBError("StatusManager.updateStatus()");
    }

    menuSettings["menuItems"] = this.statuses.generateStatusMenuItems(
      this.activeDoc.status
    );
    menuSettings.menuMessage += `${this.activeDoc.title} is '${this.activeDoc.status}.'`;

    const menu = this.ui.buildMenu(menuSettings);
    if (menu.show() == false) return DraftsRuntime.cancel();

    const newStatus = menu.buttonPressed;
    if (newStatus == "back") {
      return { action: "back" };
    }

    this.activeDoc.status = newStatus;

    const { covertDoc, newDocType } = this.destinations.lookupDocConvertionData(
      this.activeDoc.destination,
      newStatus
    );

    if (covertDoc) {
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

  /**
   * @param {string} targetId
   */
  syncStatusFromDatabase(targetId) {
    const docData = { docID: targetId, docIDType: "UlyssesID" };
    const record = this.db.retrieveRecordByDocID(docData);
    const errorMessage = "No record found with that Target ID!";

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
    this.activeDoc.status = record.Status;

    return true;
  }

  #updateDatabase() {
    return this.db.updateUsingDoc(this.activeDoc);
  }

  #updateRecentRecords() {
    return this.recent.save(this.activeDoc);
  }
}
