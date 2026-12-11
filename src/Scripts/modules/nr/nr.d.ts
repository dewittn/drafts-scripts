interface MissingFieldMessages {
  subject: string;
  recipient: string;
  both: string;
}

interface EmailSenderSettings {
  signature: string;
  signaturePrompt: YesNoSettings;
  missingFields: {
    messages: MissingFieldMessages;
    invalidAddress: string;
    menuSettings: MenuPrompt;
  };
}

interface GmailSenderSettings extends EmailSenderSettings {
  openPrompt: YesNoSettings;
  draftsURL: string;
  draftsAppURL: string;
}

interface NewEmailSettings {
  templateFile: string;
  draftTags: string[];
  messages: { missingName: string; invalidAddress: string };
  menuSettings: MenuSettings;
}

type NewEmailPerson = { name: string; email: string };

interface QueryLetterSettings {
  sourceDraftUUID: string;
  sourceTag: string;
  templateFile: string;
  draftTags: string[];
  flag?: string;
  workspaceName?: string;
  tagFields: string[];
  pickerData: MenuPicker;
  menuSettings: MenuPrompt;
}

interface QueryTrackerSettings {
  languageModel: LanguageModelSettings;
  messages: {
    emptyDraft: string;
    failed: string;
    cleaned: string;
  };
}

interface AgentName {
  name: string;
  note: string;
}

interface QueryAgent extends AgentName {
  task: Task;
}

type QueryTemplateTags = Record<string, string | boolean>;

interface AgentSelection {
  agent: QueryAgent;
  templateTags: QueryTemplateTags;
  choiceTags: string[];
}

interface KuttMessages {
  invalidURL: string;
  alreadyShort: string;
  shortened: string;
  synced: string;
  noLinks: string;
  updated: string;
  noChanges: string;
  deleted: string;
}

interface KuttSettings {
  syncAfterDays: number;
  shortenPrompt: MenuSettings;
  findLink: { template: string };
  editPrompt: MenuSettings;
  deleteConfirm: PromptText;
  messages: KuttMessages;
}

interface ShortLinkRequest {
  target: string;
  domain: string;
  description: string;
  address: string;
}

interface ShortLinkChanges {
  button: string;
  changes: Record<string, string>;
}

interface ThingsProject {
  title: string;
  id: string;
}

type ThingsItem = TJSProject | TJSTodo;

interface ThingsSettings {
  todoHeading: string;
  areas: string[];
  areaMenu: PromptText;
  tags: string[];
  tagMenu: PromptText;
  projectsShortcut: string;
  projectMenu: PromptText;
  dateMenu: ThingsDateMenu;
  help: PromptText[];
}

type ThingsDateButton = "when" | "due";

interface ThingsDateMenu extends PromptText {
  menuItems: [
    { type: "datePicker"; data: MenuItemData & { name: "date"; options: { mode: "dateAndTime" } } },
    { type: "switch"; data: MenuItemData & { name: "reminder" } },
    ...{ type: "button"; data: MenuItemData & { value: ThingsDateButton } }[],
  ];
}

interface LunchMenuSettings {
  menuTag: string;
  menuDraftUUID: string;
}

interface LunchRemindersSettings extends LunchMenuSettings {
  taskTitle: string;
  area: string;
  reminderTime: string;
  dayMenu: PromptText;
  messages: { noMenu: string; noDays: string; thingsFailed: string; added: string };
}

interface WhatsForLunchSettings extends LunchMenuSettings {
  dialog: { isCancellable?: boolean; menuItems: MenuItem[] };
  messages: { noMenu: string; noLunch: string };
}

interface LunchWeek {
  startMonth: number;
  startYear: number;
}

interface LunchBlock {
  heading: string;
  items: string[];
}

interface LunchDay {
  date: Date;
  weekday: string;
  items: string[];
  notes: string;
}

interface BoldListOptions {
  separators: string;
  periodNamesOnly: boolean;
  maxWords: number | null;
}

interface BoldRule {
  pattern: RegExp;
  accepts: (label: string) => boolean;
}

interface NRSettings {
  queryLetter: QueryLetterSettings;
  queryTracker: QueryTrackerSettings;
  fastmail: EmailSenderSettings;
  gmail: GmailSenderSettings;
  newEmail: NewEmailSettings;
  things: ThingsSettings;
  kutt: KuttSettings;
  lunchMenu: LunchMenuSettings;
  lunchReminders: LunchRemindersSettings;
  whatsForLunch: WhatsForLunchSettings;
}
