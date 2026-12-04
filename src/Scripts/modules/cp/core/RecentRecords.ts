type RecentRecordsDependencies = Pick<DependencyProvider, "ui" | "database" | "fileSystem" | "tableName" | "settings">;

class RecentRecords {
  #ui: UIService;
  #db: PipelineDatabase;
  #fs: PipelineFileSystem;
  #table: string;
  #recentDocsFile: string;
  #recentDocuments: RecentRecordsFile;
  #stackTrace: ErrorDetails | undefined;

  constructor(dependencyProvider: RecentRecordsDependencies) {
    this.#ui = dependencyProvider.ui;
    this.#db = dependencyProvider.database;
    this.#fs = dependencyProvider.fileSystem;
    this.#table = dependencyProvider.tableName;
    this.#recentDocsFile = dependencyProvider.settings.recentDocsFile;
    this.#recentDocuments = this.loadRecent();
  }

  get records(): (RecentRecordData | null)[] {
    return this.#recentDocuments[this.#table];
  }

  set records(data: (RecentRecordData | null)[]) {
    this.#recentDocuments[this.#table] = data;
  }

  get allRecords(): RecentRecordsFile {
    return this.#recentDocuments;
  }

  get stackTrace(): ErrorDetails | undefined {
    return this.#stackTrace;
  }

  save(activeDoc: RecentDocSource | null | undefined): boolean {
    if (activeDoc?.title == undefined) {
      this.#stackTrace = {
        errorMessage: "activeDoc?.title == undefined",
        class: "RecentRecord",
        function: "save()",
        activeDoc: activeDoc,
        title: activeDoc?.title,
      };
      return false;
    }

    const updated = new Date();
    const currentRecord = {
      id: activeDoc.recordID,
      fields: {
        Title: activeDoc.scrubedTitle,
        docID: activeDoc.docID,
        docIDType: activeDoc.docIDType,
        Destination: activeDoc.destination.toLowerCase(),
        Status: activeDoc.status,
        Updated: updated.toISOString(),
      },
    };

    this.records = this.records.filter((record) =>
      record != null && this.#docIDOf(record) != activeDoc.docID
    );
    this.records.unshift(currentRecord);
    this.records = this.records.slice(0, 15);
    return this.#fs.write(this.#recentDocsFile, this.allRecords);
  }

  delete(activeDoc: Pick<PipelineDoc, "docID"> | null | undefined): boolean {
    if (activeDoc == undefined) {
      this.#stackTrace = {
        errorMessage: "activeDoc == undefined",
        class: "RecentRecord",
        function: "delete()",
        activeDoc: activeDoc,
      };
      return false;
    }

    const before = this.records.length;
    this.records = this.records.filter((record) =>
      this.#docIDOf(record) != activeDoc.docID
    );
    this.#ui.debugLog(
      `[RecentRecords] Removed ${before - this.records.length} of ${before} entries for ${activeDoc.docID}`
    );

    return this.#fs.write(this.#recentDocsFile, this.allRecords);
  }

  #docIDOf(record: RecentRecordData | null): string | undefined {
    return new RecentRecord(record).docID;
  }

  loadRecent(): RecentRecordsFile {
    const documents = this.#fs.read(this.#recentDocsFile) as RecentRecordsFile | undefined;
    if (documents != undefined) {
      return documents;
    }

    const emptyStructure: RecentRecordsFile = {};
    emptyStructure[this.#table] = [];
    return emptyStructure;
  }

  retrieveRecentFromDatabase(): Record<string, ContentRecord[] | undefined> {
    const records = this.#db
      .fields(["Title", "Updated", "DraftsID", "UlyssesID"])
      .maxRecords("10")
      .sort("Updated", "desc")
      .select();

    const result: Record<string, ContentRecord[] | undefined> = {};
    result[this.#table] = records;
    return result;
  }

  selectByIndex(index: number): RecentRecord | undefined {
    const recordData = this.records[index];
    if (recordData == undefined) return undefined;

    return new RecentRecord(recordData);
  }
}

class RecentRecord {
  declare recordData: RecentRecordData | null;
  declare docData: { docID: string | undefined; docIDType: DocIDType | undefined } | undefined;

  constructor(data: RecentRecordData | null) {
    this.recordData = data;
    this.docData = this.getDocData();
  }

  get docID(): string | undefined {
    return this.docData?.docID;
  }

  get docIDType(): DocIDType | undefined {
    return this.docData?.docIDType;
  }

  get title(): string {
    return this.recordData.fields.Title;
  }

  get Title(): string {
    return this.title;
  }

  get id(): RecordID | null | undefined {
    return this.recordData.id;
  }

  get fields(): RecentRecordData | null {
    return this.recordData;
  }

  getDocData(): { docID: string | undefined; docIDType: DocIDType | undefined } | undefined {
    if (this.recordData?.fields?.docIDType != undefined) {
      return {
        docID: this.recordData.fields.docID,
        docIDType: this.recordData.fields.docIDType,
      };
    }

    if (this.recordData?.fields?.DraftsID != undefined) {
      return { docID: this.recordData.fields.DraftsID, docIDType: "DraftsID" };
    }

    if (this.recordData?.fields?.UlyssesID != undefined) {
      return {
        docID: this.recordData.fields.UlyssesID,
        docIDType: "UlyssesID",
      };
    }

    return undefined;
  }
}
