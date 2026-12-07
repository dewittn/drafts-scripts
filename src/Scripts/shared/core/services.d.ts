interface ServiceMap {}

type ServiceName = keyof ServiceMap;
type ServiceFactory<T> = (container: ServiceContainer) => T;

type AppMessageType = "info" | "warning" | "error" | "success";
type ErrorDetails = Record<string, unknown>;

type MenuItemType = "button" | "datePicker" | "label" | "password" | "picker" | "select" | "switch" | "textField" | "textView";

interface MenuItemData {
  name: string;
  value?: string | number;
  label?: string;
  isDefault?: boolean;
  allowMultiple?: boolean;
  options?: object;
  values?: string[];
  selectedValues?: string[];
  selectedRows?: number[];
  columns?: string[][];
  initialText?: string;
  initialDate?: Date;
  initialValue?: string | boolean;
}

interface MenuItem {
  type: MenuItemType;
  data: MenuItemData;
}

interface PromptText {
  menuTitle: string;
  menuMessage: string;
  isCancellable?: boolean;
}

interface MenuSettings extends PromptText {
  menuItems: MenuItem[];
}

interface MenuPrompt {
  menuTitle?: string;
  menuMessage?: string;
  isCancellable?: boolean;
  menuItems: MenuItem[];
}

type YesNoSettings = PromptText & { menuItems?: MenuItem[] };

type YesNoAnswer = string | false;

interface MenuPicker {
  name: string;
  label: string;
  columns?: string[][];
}

interface TitledRecord {
  fields: { Title: string };
}

interface UIUtilitiesService {
  createPickerFromRecords(records: (TitledRecord | null)[] | undefined): string[][];
  getRecordFromPromptPicker<T>(prompt: Prompt, menuPicker: MenuPicker, records: T[]): T | undefined;
  getIndexFromPromptPicker(prompt: Prompt, menuPicker: MenuPicker): number;
  menuWithRecordPicker(menuSettings: MenuPrompt, menuPicker: MenuPicker, records: (TitledRecord | null)[] | undefined): MenuPrompt;
  getTextFieldValueFromMenu(menu: Prompt): string;
  getFieldValuesFromPrompt(menu: Prompt, field: string): unknown;
}

type DraftsUISettings<Sections> = Sections & { draftLogUUID?: string };

type ErrorDraftSettings = {
  tag: string;
  heading: string;
  unknownAction: string;
  timeFormat: string;
  labels: { when: string; ranOn: string; untitled: string };
};

interface UIService<Sections = Record<string, unknown>> {
  debug: boolean;
  readonly draftLogUUID: string | undefined;
  utilities: UIUtilitiesService;
  settings<K extends keyof Sections & string>(fnName: K): Sections[K];
  settingsCopy<K extends keyof Sections & string>(fnName: K): Sections[K];
  buildMenu(menuSettings: MenuPrompt): Prompt;
  yesNoPrompt(menuSettings: YesNoSettings | undefined): YesNoAnswer;
  showPages(pages: PromptText[]): void;
  insertAtCursor(text: string): void;
  currentLine(): string;
  insertAtLineEnd(text: string): void;
  displayErrorMessage(errorMessage: string, stackTrace?: ErrorDetails): false;
  displayWarningMessage(warningMessage: string, stackTrace?: ErrorDetails): void;
  displayInfoMessage(infoMessage: string, stackTrace?: ErrorDetails): void;
  displaySuccessMessage(successMessage: string, stackTrace?: ErrorDetails): void;
  debugLog(message: string): void;
  logError(message: string, details?: ErrorDetails): void;
  displayDebugMessage(value: unknown, label?: string): void;
  displayAppMessage(type: AppMessageType, message: string, stackTrace?: ErrorDetails): undefined;
}

interface TextService {
  titleCase(text: string | undefined): string | undefined;
  convertTitleToSlug(title: string | undefined): string;
  scrubTitle(title: string, scrubText: string | undefined): string;
  capitalize(text: string): string;
  convertMarkdown(content: string): string;
}

type CallbackParams = Record<string, string | number | boolean | undefined>;

type UlyssesReply = Record<string, string>;

interface UlyssesSheetData {
  identifier: string;
  title: string;
  notes: string[];
  keywords: string[];
  isMaterial: boolean;
  groupName?: string;
  groupID?: string;
  changeToken?: string;
}

interface UlyssesService {
  debug: boolean;
  readonly error: boolean;
  readonly errorCode: string | undefined;
  readonly errorMessage: string | undefined;
  newSheet(text: string, group: string, textFormat?: string, index?: number): UlyssesSheet | UlyssesReply | undefined;
  attachNote(id: string, text: string, textFormat?: string): UlyssesReply | undefined;
  removeNote(id: string, index?: number): UlyssesReply | undefined;
  attachKeywords(id: string, keywords: string): UlyssesReply | undefined;
  removeKeywords(id: string, keywords: string): UlyssesReply | undefined;
  readSheet(id: string, text?: string): UlyssesSheet | UlyssesReply | undefined;
  open(id: string): boolean;
  trash(id: string): UlyssesReply | undefined;
}

type BearReply = Record<string, string>;

interface BearNoteData {
  identifier?: string;
  title?: string;
  tags?: string | string[];
  modificationDate?: string;
  creationDate?: string;
  pin?: string;
  isArchived?: string | boolean;
  is_trashed?: string;
  isTrashed?: string | boolean;
  text?: string;
  note?: string;
  raw?: string;
}

interface BearCreateOptions {
  openNote?: string;
  showWindow?: string;
  returnToDrafts?: boolean;
}

type DataFileCheck = (file: DataFile) => string | undefined;

type EditorSelection = [number, number];

interface TextEdit {
  location: number;
  length: number;
  replacement: string;
  selection: EditorSelection;
}

type CriticMark =
  | { label: string; open: string; close: string; leaves: "text" | "nothing"; middle?: undefined }
  | { label: string; open: string; close: string; leaves: "newText"; middle: string };

interface CriticMarkFound {
  location: number;
  length: number;
  textStart: number;
  inner: string;
}

type EmphasisStyle = "bold" | "italic";

interface EmphasisFound {
  location: number;
  length: number;
  run: string;
  textStart: number;
  inner: string;
}

type LineDirection = "up" | "down";

interface SentenceSpan {
  start: number;
  end: number;
  next: number;
}

interface MustacheTag {
  tag: string;
  type: string | undefined;
  offset: string | undefined;
}

interface MustacheVariable {
  name: string;
  type?: string;
  isSection?: boolean;
  tags: MustacheTag[];
}

interface MustachePromptOptions {
  dateFormat?: string;
  title?: string;
}

interface LanguageModelSettings {
  provider?: string;
  mode?: modelSessionMode;
  model?: string;
  maxTokens?: number;
  instructions?: string[];
  temperature?: number;
  thinking?: boolean;
}

interface AnthropicOptions {
  model: string | undefined;
  max_tokens: number;
  thinking?: { type: string };
  system?: string;
  temperature?: number;
}

interface AnthropicBlock {
  type: string;
  text?: string;
}

interface AnthropicReply {
  stop_reason?: string;
  content?: AnthropicBlock[];
}

interface EmailRecipient {
  name: string | null;
  email: string;
}

interface EmailFields {
  to?: EmailRecipient[];
  cc?: EmailRecipient[];
  subject?: string;
  text?: string;
  html?: string;
}

interface EmailFailure {
  success: false;
  error: string;
}

type EmailDraftResult = EmailFailure | { success: true; error?: undefined; id?: string; email?: JmapCreated };

interface EmailClient {
  createDraft(fields: EmailFields): EmailDraftResult;
}

interface GmailReply {
  success?: true;
  id?: string;
  cc?: string;
  error?: string;
}

interface FastmailSession {
  apiUrl: string;
  accountId: string;
  success?: undefined;
}

interface JmapSessionReply {
  apiUrl: string;
  primaryAccounts: Record<string, string>;
}

type JmapCall = [string, Record<string, unknown>, string];

interface JmapCreated {
  id: string;
  blobId?: string;
  threadId?: string;
  size?: number;
}

interface JmapSetError {
  type: string;
  description?: string;
}

interface JmapArgs {
  type?: string;
  description?: string;
  ids?: string[];
  created?: Record<string, JmapCreated>;
  notCreated?: Record<string, JmapSetError>;
}

type JmapResults = { success?: undefined } & Record<string, JmapArgs | undefined>;

interface JmapReply {
  methodResponses: [string, JmapArgs, string][];
}

interface JmapEmailPart {
  partId: string;
  type: string;
}

interface JmapEmail {
  mailboxIds: Record<string, boolean>;
  keywords: Record<string, boolean>;
  from: { email: string }[];
  to: EmailRecipient[];
  cc?: EmailRecipient[];
  subject: string;
  bodyValues: Record<string, { value: string }>;
  textBody: JmapEmailPart[];
  htmlBody?: JmapEmailPart[];
}

interface KuttFailure {
  success: false;
  error: string;
  statusCode?: number;
  link?: undefined;
  data?: undefined;
}

interface KuttLink {
  success?: undefined;
  error?: undefined;
  id: string;
  link: string;
  target: string;
  address?: string;
  description?: string | null;
  created_at?: string;
  updated_at?: string;
}

interface KuttLinkPage {
  success?: undefined;
  data: KuttLink[];
  total: number;
}

interface KuttDomain {
  address: string;
  banned?: boolean;
}

interface KuttUser {
  success?: undefined;
  domains?: KuttDomain[];
}

interface KuttDeleted {
  success?: undefined;
  message?: string;
}

type KuttCreateOptions = { domain?: string; description?: string; customurl?: string; reuse?: boolean };

type ShortenOptions = { domain?: string; description?: string; address?: string };

type KuttLinkChanges = { target?: string; address?: string; description?: string };

type KuttRequestData = Record<string, unknown>;

interface KuttLinkCache {
  syncedAt?: string;
  domains?: string[];
  links?: KuttLink[];
}

type KuttSyncResult = KuttFailure | { success: true; count: number };
