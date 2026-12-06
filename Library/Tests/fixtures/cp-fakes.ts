if (typeof MockUI == "undefined") require("../Tests/fixtures/mocks.js");
if (typeof CloudFS == "undefined") require("modules/cp/filesystems/CloudFS.js");
if (typeof TextUtilities == "undefined") require("modules/cp/utils/TextUtilities.js");

/** @typedef {NewDraftDoc & ConvertedDoc} FakePipelineDoc */

/**
 * @typedef {object} ManagerMembers
 * @property {ManagerUI} [ui]
 * @property {ManagerSettings} [settings]
 * @property {ManagerDatabase} [database]
 * @property {ManagerStatuses} [statuses]
 * @property {ManagerDestinations} [destinations]
 * @property {ManagerRecentRecords} [recentRecords]
 * @property {ManagerDocumentFactory} [documentFactory]
 * @property {ActiveDoc} [activeDoc]
 */

/** @returns {ManagerSettings} */
function cpUISettings() {
  return typeof loadRepoYAML != "undefined"
    ? loadRepoYAML("cp/ui.yaml")
    : FileManager.createCloud().readJSON("/Library/Data/cp/ui.json");
}

/**
 * @param {Partial<FakePipelineDoc>} [fields]
 * @returns {FakePipelineDoc}
 */
function pipelineDocWith(fields = {}) {
  /** @type {FakePipelineDoc} */
  const doc = {
    title: "",
    docID: "",
    docIDType: "DraftsID",
    recordID: null,
    scrubedTitle: "",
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

/**
 * @param {ManagerMembers} [members]
 * @returns {ManagerContext}
 */
function managerContextWith({
  ui = createMockUI(),
  settings = cpUISettings(),
  database = createMockDatabase(),
  statuses = { select: () => undefined, generateStatusMenuItems: () => [] },
  destinations = { select: () => undefined, lookupDocConvertionData: () => ({ covertDoc: false, newDocType: undefined }) },
  recentRecords = { records: [], save: () => true, delete: () => true, selectByIndex: () => undefined },
  documentFactory = { load: () => undefined, create: () => pipelineDocWith() },
  activeDoc,
} = {}) {
  let current = activeDoc;
  return {
    dependencyProvider: { ui, settings, fileSystem: new CloudFS("/Library/Data/cp/"), textUtilities: new TextUtilities() },
    get activeDoc() {
      return current;
    },
    setActiveDoc(doc) {
      current = doc;
    },
    database,
    statuses,
    destinations,
    recentRecords,
    documentFactory,
  };
}
