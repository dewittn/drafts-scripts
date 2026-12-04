if (typeof BaseManager == "undefined") require("modules/cp/managers/BaseManager.js");

class PipelineManager extends BaseManager {
  constructor(context: ManagerContext) {
    super(context);
  }

  addDocument(docIDType?: DocIDType, docID: string | undefined = undefined): boolean | void {
    const {
      successMessage,
      errorMessage,
      docExistsMessage,
      infoMessage,
      menuSettings,
    } = this.settings.addDocToPipeline;

    if (this.activeDoc == undefined) {
      this.activeDoc = this.documentFactory.load({
        docID: docID,
        docIDType: docIDType,
      });
    }

    if (this.#docIsInPipeline()) return this.#restorePipelineTags(docExistsMessage);

    if (this.db.databaseError) {
      return this.throwDBError("PipelineManager.addDocument()");
    }

    if (this.ui.yesNoPrompt(menuSettings) === "no") {
      this.displayAppMessage("info", infoMessage);
      return false;
    }

    if (this.activeDoc.statusIsNotSet) {
      this.activeDoc.status = this.statuses.select(this.activeDoc.title);
    }

    if (this.activeDoc.destinationIsNotSet) {
      this.activeDoc.destination = this.destinations.select(
        this.activeDoc.title
      );
    }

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

  addDefaultNotes(targetId: string): void {
    const {
      infoMessage,
      errorMessage1,
      errorMessage2,
      successMessage,
      menuSettings,
    } = this.settings.addSheetToPipeline;

    if (this.activeDoc == undefined) {
      this.activeDoc = this.documentFactory.load({
        docID: targetId,
        docIDType: "UlyssesID",
      });
    }

    this.activeDoc.attachDefaultNotes();
  }

  convertDraft(uuid: string = draft.uuid): void {
    const { recentDocsNotSaved } = this.settings.convertDraft;

    if (this.activeDoc == undefined) {
      this.activeDoc = this.documentFactory.load({
        docID: uuid,
        docIDType: "DraftsID",
      });
    }

    const record = this.db.retrieveRecordByDocID(this.activeDoc);
    if (record == undefined) {
      this.addDocument("DraftsID", uuid);
    }

    this.activeDoc.record = record;

    const { newDocType } = this.destinations.lookupDocConvertionData(
      this.activeDoc.destination
    );

    this.#convertActiveDoc(newDocType);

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

  #restorePipelineTags(docExistsMessage: string): boolean {
    if (this.activeDoc.inPipeline) {
      this.displayAppMessage("info", docExistsMessage);
      return true;
    }

    const record = this.db.currentRecord;
    this.activeDoc.record = record;
    if (this.activeDoc.statusIsNotSet) this.activeDoc.status = record.Status;
    this.activeDoc.inPipeline = true;
    return true;
  }

  #docIsInPipeline(): boolean {
    return this.db.docIsInPipeline(this.activeDoc);
  }

  #updateDatabase(): ContentRecord | false {
    return this.db.updateUsingDoc(this.activeDoc);
  }

  #updateRecentRecords(): boolean {
    return this.recent.save(this.activeDoc);
  }

  #convertActiveDoc(newDocType: string | undefined): boolean | void {
    if (this.activeDoc == undefined || newDocType == undefined) {
      return false;
    }

    const errorMessage = "Document could not be created!";

    const newDoc = this.documentFactory.create(newDocType);
    if (newDoc == undefined || newDoc == false) {
      return false;
    }

    newDoc.status = this.activeDoc.status;
    newDoc.destination = this.activeDoc.destination;
    newDoc.content = this.activeDoc.content;

    if (newDoc.save() == false) {
      return this.displayAppMessage("error", errorMessage, {
        errorMessage: errorMessage,
        class: "PipelineManager",
        function: "#convertActiveDoc()",
        docType: newDoc.docIDType,
        stackTrace: newDoc?.stackTrace,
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
