class TestDoc {
  static docIDType: DocIDType = "TestID";
  declare ["constructor"]: typeof TestDoc;
  #title: string | undefined;
  #docID: string | undefined;

  constructor(doc: DocRecord & { title?: string }) {
    this.#docID = doc.docID;
    this.#title = doc.title;
  }

  get docID(): string | undefined {
    return this.#docID;
  }

  get docIDType(): DocIDType {
    return this.constructor.docIDType;
  }

  get status(): string {
    return "draft";
  }

  set status(newStatus: string) {
    return newStatus;
  }

  get title(): string | undefined {
    return this.#title;
  }

  get Title(): string | undefined {
    return this.#title;
  }

  get destination(): string {
    return "nr.com";
  }

  set destination(newDest: string) {
    return newDest;
  }

  open(): boolean {
    return true;
  }
}
