require("modules/cp/documents/UlyssesDocument.js");
require("modules/cp/documents/DraftsDocument.js");
require("modules/cp/documents/BearDocument.js");
require("modules/cp/documents/TestDocument.js");
if (typeof DraftsRuntime == "undefined") require("shared/libraries/DraftsRuntime.js");

class DocumentFactory {
  #ui: UIService;
  #settings: DocumentFactorySettings;
  #dependencyProvider: DependencyProvider;

  constructor(dependencyProvider: DependencyProvider) {
    this.#dependencyProvider = dependencyProvider;
    this.#ui = dependencyProvider.ui;
    this.#settings = dependencyProvider.settings.documentFactory;
  }

  load(record: DocRecord): PipelineDoc | undefined {
    const errorMessage = "Record is missing docIDType!!";
    const errorMessage2 = "Document could not be loaded!";
    if (DocumentFactory.#namesNoDocument(record)) return this.#reportMissingDocID(record);
    if (record.docIDType == undefined) {
      return this.#ui.displayAppMessage("error", errorMessage, {
        errorMessage: errorMessage,
        class: "DocumentFactory",
        function: "load()",
        record: record,
        docIDType: record.docIDType,
      });
    }
    if (record?.docID == undefined) {
      const docID = this.#promptForDocID(record.docIDType);
      if (docID == undefined) return undefined;
      record.docID = docID;
    }

    let doc: PipelineDoc | undefined = undefined;
    switch (record.docIDType) {
      case "DraftsID":
        doc = new DraftsDoc(this.#dependencyProvider, this.#settings.draftsDoc, record);
        break;
      case "UlyssesID":
        doc = new UlyssesDoc(this.#dependencyProvider, this.#settings.ulyssesDoc, record);
        break;
      case "BearID":
        doc = new BearDoc(this.#dependencyProvider, record);
        break;
      case "TestID":
        doc = new TestDoc(record);
    }

    if (doc == undefined || DocumentFactory.#draftNotFound(doc)) {
      return this.#ui.displayAppMessage("error", errorMessage2, {
        errorMessage: errorMessage2,
        class: "DocumentFactory",
        function: "load()",
        record: record,
        docIDType: record?.docIDType,
        doc: doc,
      });
    }

    return doc;
  }

  create(type: "draft"): DraftsDoc;
  create(type: "sheet"): UlyssesDoc;
  create(type: "note"): BearDoc;
  create(type: ConversionTarget): UlyssesDoc | BearDoc;
  create(type: string): PipelineDoc | false;
  create(type: string): PipelineDoc | false {
    switch (type.toLowerCase()) {
      case "draft":
        return new DraftsDoc(this.#dependencyProvider, this.#settings.draftsDoc);
        break;
      case "sheet":
        return new UlyssesDoc(this.#dependencyProvider, this.#settings.ulyssesDoc);
        break;
      case "note":
        return new BearDoc(this.#dependencyProvider);
        break;
      default:
        return this.#ui.displayErrorMessage(`Could not create doc with type: ${type}`, {
          class: "DocumentFactory",
          function: "create()",
          type: type,
        });
    }
  }

  static #namesNoDocument(record: DocRecord): boolean {
    return record.Title != undefined && !record.docID;
  }

  #reportMissingDocID(record: DocRecord): undefined {
    const message = `"${record.Title}" has no document ID in NocoDB. Add it there, then try again.`;
    this.#ui.displayAppMessage("error", message, {
      errorMessage: message,
      class: "DocumentFactory",
      function: "load()",
      docIDType: record.docIDType,
    });
    return undefined;
  }

  static #draftNotFound(doc: PipelineDoc): boolean {
    return doc instanceof DraftsDoc && doc.workingDraft == undefined;
  }

  #promptForDocID(docIDType: DocIDType): string | void {
    const { menuSettings } = this.#settings.promptForDocID;

    menuSettings.menuTitle = `${menuSettings.menuTitle} ${docIDType}`;
    menuSettings.menuItems.forEach((item) => {
      if (item.type == "textField") {
        item.data["label"] = docIDType;
        item.data["initialText"] = app.getClipboard();
      }
    });

    const menu = this.#ui.buildMenu(menuSettings);
    if (menu.show() == false) return DraftsRuntime.cancel();

    return this.#ui.utilities.getTextFieldValueFromMenu(menu);
  }
}
