require("shared/libraries/nocodb.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class NocoController implements PipelineDatabase {
  static requiredFields: ("Status" | "Destination")[] = ["Status", "Destination"];
  #ui: UIService;
  #text: TextService;
  #settings: CPSettings["nocodb"];
  #database: NocoTable;
  #tableName: string;
  #stackTrace: ErrorDetails | undefined;
  #defaultFields: string[];
  #databaseError = false;
  #incompleteRecord = false;

  constructor(dependencyProvider: DependencyProvider) {
    this.#ui = dependencyProvider.ui;
    this.#tableName = dependencyProvider.tableName;
    this.#settings = dependencyProvider.settings.nocodb;
    this.#defaultFields = this.#settings.defaultFields;
    this.#text = dependencyProvider.textUtilities;
    this.#database = new NocoDB().base().table(this.#tableName);
  }

  get debug(): boolean {
    return this.#database.debug;
  }

  set debug(value: boolean) {
    this.#database.debug = value;
  }

  get databaseError(): boolean {
    return this.#database.error || this.#incompleteRecord;
  }

  get errorShown(): boolean {
    return this.#incompleteRecord;
  }

  get stackTrace(): ErrorDetails | undefined {
    return this.#stackTrace;
  }

  get currentRecord(): ContentRecord | undefined {
    return this.#database.firstRecord;
  }

  docIsInPipeline(doc: DocLocator | null | undefined): boolean {
    return this.retrieveRecordByDocID(doc) != undefined;
  }

  updateUsingDoc(doc: ActiveDoc): ContentRecord | false {
    if (doc?.docID == undefined || doc?.docIDType == undefined) {
      return this.#throwError({
        errorMessage: "doc is missing docID or docIDType!",
        errorType: "execution",
        class: "NocoDBClass",
        function: "updateUsingDoc()",
        doc: doc,
      });
    }

    const fields = {
      docID: doc.docID,
      docIDType: doc.docIDType,
      Destination: doc.destinationName,
      Title: doc.scrubedTitle,
      Slug: doc.slug,
      Status: doc.status,
      Priority: this.#settings.defaultPriority,
    };
    const recordToSave = this.#createRecord(fields);
    if (doc.record?.id != undefined) recordToSave.id = doc.record.id;

    Object.keys(recordToSave.fields).forEach((key) => {
      if (this.#defaultFields.includes(key) == false) {
        recordToSave.removeField(key);
      }
    });

    const success = this.#database.saveRecords(recordToSave);
    const savedRecord = this.#database.firstRecord;

    if (success == false || savedRecord == undefined) {
      return this.#throwError({
        errorMessage: "Record could not be saved!",
        errorType: "connection",
        NocoDBError: this.#database.error,
        NocoDBMessage: this.#database.errorMessage,
        class: "NocoDBClass",
        function: "updateUsingDoc()",
        doc: doc,
        record: doc.record,
        savedRecord: savedRecord,
      });
    }

    return savedRecord;
  }

  deleteUsingDoc(doc: DocLocator | null | undefined): boolean {
    const record = this.retrieveRecordByDocID(doc);
    if (this.databaseError) return false;
    if (record == undefined) return true;

    const success = this.#database.delete(record);
    if (success == false || this.databaseError) {
      return this.#throwError({
        errorMessage: "Record could not be deleted!",
        errorType: "connection",
        NocoDBError: this.#database.error,
        NocoDBMessage: this.#database.errorMessage,
        class: "NocoDBClass",
        function: "deleteUsingDoc()",
        doc: doc,
        record: record,
      });
    }

    return true;
  }

  retrieveRecordById(recordId: RecordID): PipelineRecord | undefined {
    const success = this.#database.findById(recordId);
    if (this.databaseError) {
      this.#throwError({
        errorMessage: "NocoDB Error",
        errorType: "connection",
        NocoDBError: this.#database.error,
        NocoDBMessage: this.#database.errorMessage,
        class: "NocoDBClass",
        function: "retrieveRecordById()",
        recordId: recordId,
      });
      return undefined;
    }

    return this.#pipelineRecord(this.currentRecord);
  }

  retrieveRecordByField(field: string, value: string): PipelineRecord | undefined {
    this.retrieveRecordsByField(field, value);
    return this.#pipelineRecord(this.currentRecord);
  }

  retrieveRecordsByField(field: string, value: string, sort?: RecordSort): ContentRecord[] | undefined {
    if (sort != undefined) this.#database.sort(sort);
    this.#database.fields(this.#settings.defaultFields);

    const success = this.#database.findByField(field, value);
    if (this.databaseError) {
      this.#throwError({
        errorMessage: "NocoDB Error",
        errorType: "connection",
        NocoDBError: this.#database.error,
        NocoDBMessage: this.#database.errorMessage,
        class: "NocoDBClass",
        function: "retrieveRecordsByField()",
        field: field,
        value: value,
        sort: sort,
      });
      return undefined;
    }

    return this.#database.records;
  }

  retrieveRecordByDocID(doc: DocLocator | null | undefined): PipelineRecord | undefined {
    if (doc?.docID == undefined) {
      this.#databaseError = true;
      this.#stackTrace = {
        message: "docID is missing!",
        class: "NocoDBClass",
        function: "docIsInPipeline()",
        doc: doc,
      };
      return undefined;
    }

    this.#database.fields(this.#settings.defaultFields);

    const findByDocID = this.#database.findFirstByField("docID", doc.docID);
    if (this.databaseError) {
      this.#throwError({
        errorMessage: "NocoDB Error",
        errorType: "connection",
        NocoDBError: this.#database.error,
        NocoDBMessage: this.#database.errorMessage,
        class: "NocoDBClass",
        function: "retrieveRecordByDocID()",
        doc: doc,
      });
      return undefined;
    }

    if (this.currentRecord != undefined) {
      return this.#pipelineRecord(this.currentRecord);
    }

    if (doc?.docIDType == undefined) {
      this.#throwError({
        errorMessage: "docIDType is missing!",
        errorType: "execution",
        class: "NocoDBClass",
        function: "docIsInPipeline()",
        doc: doc,
      });

      return undefined;
    }
    const findByDocIDType = this.#database.findFirstByField(
      doc.docIDType,
      doc.docID,
    );
    if (this.databaseError) {
      this.#throwError({
        errorMessage: "NocoDB Error",
        errorType: "connection",
        NocoDBError: this.#database.error,
        NocoDBMessage: this.#database.errorMessage,
        class: "NocoDBClass",
        function: "retrieveRecordByDocID()",
        doc: doc,
      });
      return undefined;
    }

    return this.#pipelineRecord(this.currentRecord);
  }

  #pipelineRecord(record: ContentRecord | undefined): PipelineRecord | undefined {
    if (record == undefined) return undefined;
    if (NocoController.#isComplete(record)) return record;

    this.#reportIncompleteRecord(record, NocoController.requiredFields.filter((field) => !record[field]));
    return undefined;
  }

  static #isComplete(record: ContentRecord): record is PipelineRecord {
    return NocoController.requiredFields.every((field) => Boolean(record[field]));
  }

  #reportIncompleteRecord(record: ContentRecord, missing: string[]): void {
    if (this.#incompleteRecord) return;
    const name = record.Title ? `"${record.Title}"` : `The record for ${record.docID}`;
    const message = `${name} has no ${missing.join(" or ").toLowerCase()} in NocoDB. Add it there, then try again.`;
    this.#incompleteRecord = true;
    this.#stackTrace = { errorMessage: message, class: "NocoDBClass", function: "#pipelineRecord()", fields: record.fields };
    this.#ui.displayAppMessage("error", message, this.#stackTrace);
    DraftsRuntime.cancel();
  }

  #createRecord(fields: Record<string, unknown>): NocoRecord {
    return NocoRecord.create({ id: null, fields: fields });
  }

  #throwError(errorData: ErrorDetails): false {
    this.#stackTrace = errorData;
    return false;
  }
}

Object.defineProperty(NocoRecord.prototype, "docID", {
  get: function docID(this: NocoRecord) {
    if (this.fields?.docID != undefined) return this.fields.docID;
    if (this.fields?.DraftsID != undefined) return this.fields.DraftsID;
    if (this.fields?.UlyssesID != undefined) return this.fields.UlyssesID;

    return undefined;
  },
});
Object.defineProperty(NocoRecord.prototype, "docIDType", {
  get: function docIDType(this: NocoRecord) {
    if (this.fields?.docID != undefined) return this.fields.docIDType;
    if (this.fields?.DraftsID != undefined) return "DraftsID";
    if (this.fields?.UlyssesID != undefined) return "UlyssesID";

    return undefined;
  },
});
