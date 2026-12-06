if (typeof BaseManager == "undefined") require("modules/cp/managers/BaseManager.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class PipelineManager extends BaseManager {
  constructor(context: ManagerContext) {
    super(context);
  }

  addDocument(docIDType?: DocIDType, docID: string | undefined = undefined): boolean | void {
    const {
      successMessage,
      errorMessage,
      infoMessage,
      menuSettings,
    } = this.settings.addDocToPipeline;

    if (this.activeDoc == undefined) {
      this.activeDoc = this.documentFactory.load({
        docID: docID,
        docIDType: docIDType,
      });
    }
    if (this.activeDoc == undefined) return DraftsRuntime.cancel();

    const existing = this.db.retrieveRecordByDocID(this.activeDoc);
    if (existing != undefined) return this.#restorePipelineTags(this.activeDoc, existing);

    if (this.db.databaseError) {
      return this.throwDBError("PipelineManager.addDocument()");
    }

    if (this.ui.yesNoPrompt(menuSettings) === "no") {
      this.displayAppMessage("info", infoMessage);
      return false;
    }

    const pickStatus = this.activeDoc.statusIsNotSet;
    const pickDestination = this.activeDoc.destinationIsNotSet;
    const status = pickStatus ? this.statuses.select(this.activeDoc.title) : this.activeDoc.status;
    if (status == undefined) return DraftsRuntime.cancel();
    const destination = pickDestination ? this.destinations.select(this.activeDoc.title) : this.activeDoc.destination;
    if (destination == undefined) return DraftsRuntime.cancel();

    if (pickStatus) this.activeDoc.status = status;
    if (pickDestination) this.activeDoc.destination = destination;

    if (!this.#updateDatabase()) {
      return this.displayAppMessage("error", errorMessage, {
        errorMessage: errorMessage,
        class: "PipelineManager",
        function: "addDocument()",
        activeDoc: this.activeDoc,
      });
    }

    if (this.db.databaseError) {
      return this.throwDBError("PipelineManager.addDocument()");
    }

    this.activeDoc.record = this.db.currentRecord;
    this.activeDoc.inPipeline = true;

    const warningMessage = "Recent Records could not be saved!";
    if (!this.#updateRecentRecords()) {
      this.displayAppMessage("warning", warningMessage, {
        warningMessage: warningMessage,
        class: "PipelineManager",
        function: "addDocument()",
        activeDoc: this.activeDoc,
      });
    }

    this.displayAppMessage("success", successMessage);
    return true;
  }

  convertDraft(uuid: string = draft.uuid): void {
    const { recentDocsNotSaved, missingDestination } = this.settings.convertDraft;

    if (this.activeDoc == undefined) {
      this.activeDoc = this.documentFactory.load({
        docID: uuid,
        docIDType: "DraftsID",
      });
    }
    if (this.activeDoc == undefined) return DraftsRuntime.cancel();

    const record = this.db.retrieveRecordByDocID(this.activeDoc);
    if (this.db.databaseError) {
      return this.throwDBError("PipelineManager.convertDraft()");
    }
    if (record == undefined && this.addDocument("DraftsID", uuid) != true) return;
    if (record != undefined) this.activeDoc.record = record;
    if (record != undefined && !this.restoreMissingDestination(this.activeDoc, record, missingDestination)) {
      return DraftsRuntime.cancel();
    }
    if (record != undefined && this.activeDoc.statusIsNotSet) this.#restoreStatus(this.activeDoc, record);

    const { newDocType } = this.destinations.lookupDocConversionData(
      this.activeDoc.destination
    );
    if (newDocType == undefined) {
      return this.displayAppMessage("info", `${this.activeDoc.destination} drafts are not converted, so nothing was changed.`);
    }

    if (this.#convertActiveDoc(newDocType) != true) return;

    if (!this.#updateRecentRecords()) {
      this.displayAppMessage("info", recentDocsNotSaved, {
        activeDoc: this.activeDoc,
      });
    }

    this.displayAppMessage(
      "success",
      `Draft has been converted to a ${newDocType}.`
    );
  }

  #restorePipelineTags(doc: ManagedDoc, record: PipelineRecord): boolean | void {
    const { docExistsMessage, missingDestination } = this.settings.addDocToPipeline;
    const alreadyInPipeline = doc.inPipeline;
    if (!this.restoreMissingDestination(doc, record, missingDestination)) return DraftsRuntime.cancel();

    doc.record = record;
    if (!alreadyInPipeline) this.#restoreStatus(doc, record);
    if (PipelineManager.#destinationMoved(doc, record) && !this.#updateDatabase()) {
      return this.throwDBError("PipelineManager.addDocument()");
    }

    if (alreadyInPipeline) this.displayAppMessage("info", docExistsMessage);
    return true;
  }

  static #destinationMoved(doc: ManagedDoc, record: PipelineRecord): boolean {
    return doc.destination.toLowerCase() != record.Destination.toLowerCase();
  }

  #restoreStatus(doc: ManagedDoc, record: PipelineRecord): void {
    if (doc.statusIsNotSet) doc.status = record.Status;
    doc.inPipeline = true;
  }

  #updateDatabase(): ContentRecord | false {
    return this.db.updateUsingDoc(this.activeDoc);
  }

  #updateRecentRecords(): boolean {
    return this.recent.save(this.activeDoc);
  }

  #convertActiveDoc(newDocType: ConversionTarget | undefined): boolean | void {
    if (this.activeDoc == undefined || newDocType == undefined) {
      return false;
    }

    const errorMessage = "Document could not be created!";

    const newDoc = this.documentFactory.create(newDocType);

    newDoc.status = this.activeDoc.status;
    newDoc.destination = this.activeDoc.destination;
    newDoc.content = this.activeDoc.content ?? "";

    if (newDoc.save() == false) {
      if ("errorShown" in newDoc && newDoc.errorShown) return false;
      return this.displayAppMessage("error", errorMessage, {
        errorMessage: errorMessage,
        class: "PipelineManager",
        function: "#convertActiveDoc()",
        docType: newDoc.docIDType,
        stackTrace: "stackTrace" in newDoc ? newDoc.stackTrace : undefined,
      });
    }

    newDoc.record = this.activeDoc.record;
    const success = this.db.updateUsingDoc(newDoc);

    if (this.db.databaseError) {
      return this.throwDBError("PipelineManager.#convertActiveDoc()");
    }

    this.activeDoc.delete();
    this.activeDoc = newDoc;

    return true;
  }
}
