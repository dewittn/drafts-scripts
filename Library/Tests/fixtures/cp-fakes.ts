if (typeof MockUI == "undefined") require("../Tests/fixtures/mocks.js");
if (typeof CloudFS == "undefined") require("modules/cp/filesystems/CloudFS.js");
if (typeof TextUtilities == "undefined") require("modules/cp/utils/TextUtilities.js");

type FakePipelineDoc = NewDraftDoc & ConvertedDoc;

type ManagerMembers = {
  ui?: ManagerUI;
  settings?: ManagerSettings;
  database?: ManagerDatabase | MockDatabase;
  statuses?: ManagerStatuses;
  destinations?: ManagerDestinations;
  recentRecords?: ManagerRecentRecords;
  documentFactory?: ManagerDocumentFactory;
  activeDoc?: ActiveDoc;
};

function cpUISettings(): ManagerSettings {
  return typeof loadRepoYAML != "undefined"
    ? loadRepoYAML("cp/ui.yaml")
    : FileManager.createCloud().readJSON("/Library/Data/cp/ui.json");
}

function pipelineDocWith(fields: Partial<FakePipelineDoc> = {}): FakePipelineDoc {
  const doc: FakePipelineDoc = {
    title: "",
    docID: "",
    docIDType: "DraftsID",
    recordID: null,
    scrubbedTitle: "",
    slug: "",
    destinationName: undefined,
    content: "",
    errorShown: false,
    stackTrace: undefined,
    workingDraft: undefined,
    status: "",
    destination: "",
    inPipeline: false,
    record: {},
    get statusIsNotSet() {
      return this.status == "";
    },
    get destinationIsNotSet() {
      return this.destination == "";
    },
    open() {},
    delete() {},
    save() {
      return true;
    },
  };
  return Object.defineProperties(doc, Object.getOwnPropertyDescriptors(fields));
}

function managerContextWith({
  ui = createMockUI(),
  settings = cpUISettings(),
  database = createMockDatabase(),
  statuses = { select: () => undefined, generateStatusMenuItems: () => [] },
  destinations = { select: () => undefined, lookupDocConversionData: () => ({ convertDoc: false, newDocType: undefined }) },
  recentRecords = { records: [], save: () => true, delete: () => true, selectByIndex: () => undefined },
  documentFactory = { load: () => undefined, create: () => pipelineDocWith() },
  activeDoc,
}: ManagerMembers = {}): ManagerContext {
  let current = activeDoc;
  return {
    dependencyProvider: { ui, settings, fileSystem: new CloudFS("/Library/Data/cp/"), textUtilities: new TextUtilities() },
    get activeDoc() {
      return current;
    },
    setActiveDoc(doc: ActiveDoc) {
      current = doc;
    },
    database: database as ManagerDatabase,
    statuses,
    destinations,
    recentRecords,
    documentFactory,
  };
}
