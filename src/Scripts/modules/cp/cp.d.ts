interface ServiceMap {
  cpSettings: CPSettingsFile;
  cpFileSystem: PipelineFileSystem;
  cpUI: UIService;
  textUtilities: TextService;
  ulysses: UlyssesService;
  cpDatabase: PipelineDatabase;
}

type ConversionTarget = "sheet" | "note";

type DocIDType = "DraftsID" | "UlyssesID" | "BearID";

type PipelineDoc = DraftsDoc | UlyssesDoc | BearDoc;

interface DocLocator {
  docID?: string;
  docIDType?: DocIDType;
}

interface DocRecord extends DocLocator {
  id?: RecordID | null;
  Title?: string;
  Destination?: string;
  Status?: string;
  Slug?: string;
}

interface DocumentText {
  scrubbedTitle?: string;
  slug?: string;
}

interface ExternalDocData extends DocumentText {
  record: DocRecord;
  docID?: string;
  content?: string;
}

interface DraftsDocSettings {
  createNewDraft: { menuSettings: MenuSettings };
}

interface UlyssesDocSettings {
  excerptText?: string;
  draftsCallbackData: { baseURL: string; runActionParams: string; uuidParams: string };
  pipelineLinks?: { linkText: string; actionName: string }[];
}

interface DocumentFactorySettings {
  promptForDocID: { menuSettings: MenuSettings };
  draftsDoc: DraftsDocSettings;
  ulyssesDoc: UlyssesDocSettings;
}

interface ContentRecordFields {
  Title: string;
  Status?: string;
  Destination?: string;
  Slug?: string;
  Link?: string;
  docID?: string;
  docIDType?: DocIDType;
  DraftsID?: string;
  UlyssesID?: string;
  BearID?: string;
  "Publish Date"?: string;
}

type RecordID = number | string;

interface ContentRecord extends TitledRecord {
  id: RecordID | null;
  readonly fields: ContentRecordFields;
  readonly docID: string | undefined;
  readonly docIDType: DocIDType | undefined;
  Title: string;
  Status?: string;
  Destination?: string;
  Slug?: string;
  Link?: string;
}

type NocoRecordFields = ContentRecordFields & Record<string, unknown>;

interface NocoRecordData {
  id: RecordID | null;
  fields: NocoRecordFields;
}

type NocoParams = Record<string, string>;

type RecordRef = { id: RecordID | null };

interface NocoPayload {
  method: string;
  parameters?: NocoParams;
  data?: { id?: RecordID | null; fields?: NocoRecordFields };
}

interface NocoRecord {
  readonly docID: string | undefined;
  readonly docIDType: DocIDType | undefined;
}

interface PipelineRecord extends ContentRecord {
  Status: string;
  Destination: string;
}

interface RecordSort {
  field: string;
  direction: "asc" | "desc";
}

interface PipelineDatabase {
  debug: boolean;
  readonly databaseError: boolean;
  readonly errorShown?: boolean;
  readonly stackTrace: ErrorDetails | undefined;
  readonly currentRecord: ContentRecord | undefined;
  docIsInPipeline(doc: DocLocator | null | undefined): boolean;
  updateUsingDoc(doc: ActiveDoc): ContentRecord | false;
  deleteUsingDoc(doc: DocLocator | null | undefined): boolean;
  retrieveRecordById(recordId: RecordID): PipelineRecord | undefined;
  retrieveRecordByField(field: string, value: string): PipelineRecord | undefined;
  retrieveRecordsByField(field: string, value: string, sort?: RecordSort): ContentRecord[] | undefined;
  retrieveRecordByDocID(doc: DocLocator | null | undefined): PipelineRecord | undefined;
}

interface PipelineFileSystem {
  readonly basePath: string;
  readonly lastError: string | undefined;
  read(fileName: string | undefined): unknown;
  write(fileName: string, data: unknown): boolean;
  exists(fileName: string | undefined): boolean;
  ensureDirectory(dirPath: string): void;
}

interface RecentRecordFields {
  Title: string;
  docID?: string;
  docIDType?: DocIDType;
  DraftsID?: string;
  UlyssesID?: string;
  Destination?: string;
  Status?: string;
  Updated?: string;
}

interface RecentRecordData {
  id?: RecordID | null;
  fields: RecentRecordFields;
}

type RecentRecordsFile = Record<string, (RecentRecordData | null)[]>;

interface DestinationInfo {
  groupID?: string;
  destinationName?: string;
  template?: string;
  scrubText?: string;
  keepPrefixInTitle?: boolean;
  statusWhenToConvert?: string;
  convertTo?: ConversionTarget;
}

type DestinationsFile = Record<string, Record<string, DestinationInfo>>;

interface DestinationSettings {
  destinationsFile: string;
  errorMessage2: string;
  menuPicker: MenuPicker;
  menuSettings: MenuSettings;
}

interface DestinationChoice {
  message?: string;
  selected?: string;
}

interface StatusSettings {
  selectStatus: { menuSettings: MenuSettings };
  statusList: string[];
}

interface DeleteSettings {
  menuSettings: MenuSettings;
  confirmSettings: { menuTitle: string; messages: Record<string, string> };
  successMessages: Record<string, string>;
}

type PipelineStep =
  | "welcome"
  | "openDoc"
  | "modifyActiveDoc"
  | "deleteContent"
  | "useCurrentDraft"
  | "addContent"
  | "selectDocByStatus"
  | "createNewDoc"
  | "addDocToPipeline"
  | "updateStatusOfDoc"
  | "convertDraft"
  | "addSheetToPipeline";

interface StepButton {
  type: "button";
  data: MenuItemData & { value: PipelineStep };
}

interface StepMenuSettings extends PromptText {
  menuItems: (StepButton | (MenuItem & { type: "picker" }))[];
}

interface StepPickerMenuSettings {
  menuSettings: StepMenuSettings;
  menuPicker: MenuPicker;
}

interface PickerMenuSettings {
  menuSettings: MenuSettings;
  menuPicker: MenuPicker;
}

interface CPSettings {
  dirPrefix: string;
  uiSettingsFile: string;
  draftLogUUID: string;
  defaultTable: string;
  defaultWorkspace: string;
  recentDocsFile: string;
  defaultTag?: string | Record<string, string>;
  destinations: DestinationSettings;
  statuses: StatusSettings;
  nocodb: { defaultPriority: string; defaultFields: string[] };
  documentFactory: DocumentFactorySettings;
  welcome: StepPickerMenuSettings & { errorMessage: string };
  openDoc: { docNotFound: string; recentDocsNotSaved: string };
  useCurrentDraft: { menuSettings: StepMenuSettings };
  delContent: DeleteSettings;
  addContent: { menuSettings: StepMenuSettings };
  addDocToPipeline: {
    successMessage: string;
    errorMessage: string;
    docExistsMessage: string;
    missingDestination: string;
    infoMessage: string;
    menuSettings: YesNoSettings;
  };
  convertDraft: { recentDocsNotSaved: string; missingDestination: string };
  modifyActiveDoc: { errorMessage: string; errorMessage2: string; menuSettings: StepMenuSettings };
  updateStatusOfDoc: { missingDocument: string; errorMessage2: string; successMessage: string; missingDestination: string; menuSettings: MenuSettings };
  getPublishedPostURL: PickerMenuSettings;
  selectDocByStatus: StepPickerMenuSettings;
  selectYear: { infoMessage: string; menuSettings: YearMenuSettings };
}

type YearMenuSettings = PromptText & {
  menuItems: [{ type: "picker"; data: MenuItemData & { columns: string[][] } }, ...MenuItem[]];
};

type CPSettingsFile = Settings & CPSettings;

interface ManagedDoc {
  readonly title: string | undefined;
  readonly docID: string | undefined;
  readonly docIDType: DocIDType;
  readonly recordID: RecordID | null | undefined;
  readonly scrubbedTitle: string;
  readonly slug: string;
  readonly destinationName: string | undefined;
  readonly content: string | undefined;
  readonly statusIsNotSet: boolean;
  readonly destinationIsNotSet: boolean;
  readonly errorShown?: boolean;
  status: string;
  destination: string;
  inPipeline: boolean;
  get record(): DocRecord;
  set record(record: DocRecord | undefined);
  open(): void;
  delete(): void;
}

interface NewDraftDoc extends ManagedDoc {
  readonly workingDraft: Draft | undefined;
  save(): void;
}

interface ConvertedDoc extends ManagedDoc {
  get content(): string | undefined;
  set content(content: string);
  readonly stackTrace: ErrorDetails | undefined;
  save(): boolean;
}

interface ManagerUI extends Pick<UIService, "buildMenu" | "yesNoPrompt" | "debugLog" | "displayAppMessage"> {
  readonly utilities: Pick<UIUtilitiesService, "addRecordColumnsToMenuPicker" | "getIndexFromPromptPicker" | "createPickerFromRecords">;
}

type ManagerSettings = Pick<
  CPSettings,
  | "welcome"
  | "openDoc"
  | "useCurrentDraft"
  | "delContent"
  | "addContent"
  | "addDocToPipeline"
  | "convertDraft"
  | "modifyActiveDoc"
  | "updateStatusOfDoc"
  | "getPublishedPostURL"
  | "selectDocByStatus"
  | "selectYear"
>;

interface ManagerDependencies {
  readonly ui: ManagerUI;
  readonly settings: ManagerSettings;
  readonly fileSystem: PipelineFileSystem;
  readonly textUtilities: TextService;
}

type ManagerDatabase = Pick<
  PipelineDatabase,
  | "databaseError"
  | "errorShown"
  | "stackTrace"
  | "currentRecord"
  | "retrieveRecordByDocID"
  | "retrieveRecordsByField"
  | "deleteUsingDoc"
  | "updateUsingDoc"
>;

type ManagerStatuses = Pick<Statuses, "select" | "generateStatusMenuItems">;

type ManagerDestinations = Pick<Destinations, "select" | "lookupDocConversionData">;

type ManagerRecentRecords = Pick<RecentRecords, "records" | "save" | "delete" | "selectByIndex">;

interface ManagerDocumentFactory {
  load(record: DocRecord): ManagedDoc | undefined;
  create(type: "draft"): NewDraftDoc;
  create(type: ConversionTarget): ConvertedDoc;
}

interface ManagerContext {
  dependencyProvider: ManagerDependencies;
  readonly activeDoc: ActiveDoc;
  setActiveDoc(doc: ActiveDoc): void;
  database: ManagerDatabase;
  statuses: ManagerStatuses;
  destinations: ManagerDestinations;
  recentRecords: ManagerRecentRecords;
  documentFactory: ManagerDocumentFactory;
}

type StatusUpdateResult =
  | true
  | { action: "addToPipeline"; docID: string | undefined; docIDType: DocIDType | undefined }
  | { action: "convertDoc"; newDocType: ConversionTarget | undefined }
  | { action: "back" }
  | void;

type YearChange = { action: "changeYear"; year: string };

type Route = { action: string };

type ActiveDoc = ManagedDoc | null | undefined;

type RecentDocSource = Pick<PipelineDoc, "title" | "recordID" | "scrubbedTitle" | "docID" | "docIDType" | "destination" | "status">;

type CPSettingsSource = Omit<CPSettings, "statuses" | "updateStatusOfDoc"> & {
  statuses: Omit<StatusSettings, "selectStatus"> & { selectStatus: { menuSettings: PromptText } };
  updateStatusOfDoc: Omit<CPSettings["updateStatusOfDoc"], "menuSettings"> & { menuSettings: PromptText };
};

type CPUISettings = { draftLogUUID: string } & Pick<
  CPSettingsSource,
  | "welcome"
  | "openDoc"
  | "useCurrentDraft"
  | "delContent"
  | "addContent"
  | "addDocToPipeline"
  | "convertDraft"
  | "modifyActiveDoc"
  | "updateStatusOfDoc"
  | "getPublishedPostURL"
  | "selectDocByStatus"
  | "selectYear"
>;

type CPTableName = "Content" | "Test Table";

type CPTablesFile = Record<string, Record<CPTableName, string>>;

interface CPTemplateSettings {
  draftTags?: string[];
  templateFile?: string;
  templateText?: string;
  templateTags?: Record<string, unknown>;
  templateTag?: string;
  workspaceName?: string;
  nextAction?: string;
}

interface CPTemplateEntry {
  dateFormat?: string;
  templateSettings: CPTemplateSettings & { templateTag: string };
  uiSettings: Record<string, { menuSettings: MenuPrompt }>;
}

interface TemplateRequest {
  destination: string;
  templateName: string | undefined;
  uiSettings: { menuSettings: MenuSettings };
}

type CPTemplatesFile = Record<"authorUpdate" | "beyondTheBook", CPTemplateEntry>;
