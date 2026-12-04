interface ServiceMap {
  bvr: BVR;
  bvrSettings: BVRSettingsFile;
  bvrUI: UIService<BVRUISections>;
}

type TeamLevel = "ms" | "us";
type SeasonOfYear = "fall" | "winter" | "spring";

interface BVRSettings {
  dirPrefix?: string;
  uiSettingsFile: string;
  teamSettingsFile: string;
  ppSettingsFile: string;
  recordsFile: string;
  ppDataFile?: string;
  ppData?: DataFile;
  teamFilesDir?: string;
  formLinksFile?: string;
  staffFile: string;
  formsFile: string;
  levelsDir: string;
  defaultTemplateFile: string;
  weekIDTemplateTag: string;
  workspace: string;
  coachingDraftID: string;
  msgTeamNameTag: string;
  headCoach?: string;
  attendanceOffice: string;
  globalTemplateTags?: TemplateTags;
  languageModel: { provider: string; model: string; thinking: boolean };
}

type BVRSettingsFile = Settings & BVRSettings;

type TemplateTags = Record<string, unknown>;

interface MessageSettings {
  type: string;
  recipients?: string[];
  ccRecipients?: string[];
  bodyText?: string;
  subjectLine?: string;
}

interface TeamData {
  id: string;
  level?: TeamLevel;
  name: string;
  abbr: string;
  sport: string;
  season: SeasonOfYear;
  startDate?: string;
  calendar?: string;
  attendanceDraftID?: string;
  recordDraft?: string;
  defaultTag: string;
  recapTag?: string;
  headCoach?: string;
  assistantCoaches?: string[];
  forms?: string[];
  attendance?: {
    formTeam?: string;
    absences?: Partial<MessageSettings>;
    noAbsences?: Partial<MessageSettings>;
  };
  gameReport?: { messages?: MessageSettings[]; forms?: string[] };
  practicePlan?: { draftTags?: string[] };
  templates?: Record<string, string>;
  templateTags?: TemplateTags;
  msgConfig?: unknown;
  defualtTags?: string[];
}

interface TeamsFile {
  teamsData: TeamData[];
}

type TeamsSettingsFile = Settings & TeamsFile;

interface FormField {
  key: string;
  title: string;
  entryID: number;
  options?: string[];
}

interface FormSettings {
  title: string;
  postData?: boolean;
  fields: FormField[];
}

type FormsFile = Record<string, FormSettings>;

interface LevelSettings {
  attendance?: { absences?: MessageSettings; noAbsences?: MessageSettings; form?: string; formTeam?: string };
  gameReport?: { messages?: MessageSettings[]; forms?: string[] };
  weeklySchedule?: Record<string, unknown>;
  templates?: Record<string, string>;
}

interface TemplateFileSettings {
  templateFile: string;
  draftTags?: string[];
}

interface TeamTemplateSettings {
  teamTemplateTags: TemplateTags;
  gameReport: TemplateFileSettings & { draftTags: string[] };
  recordRow: TemplateFileSettings;
  seasonRecord: TemplateFileSettings;
  practicePlan: { draftTags: string[]; templateFile?: string; templateTags?: TemplateTags };
  attendance: TemplateFileSettings;
  endOfSeasonProject: TemplateFileSettings;
  weeklySchedule: TemplateFileSettings & { draftTags: string[]; summaryPrompt: string };
  teamEmail: TemplateFileSettings & { draftTags: string[] };
  teamEmailList: TemplateFileSettings;
  thingsProject?: TemplateFileSettings;
  welcomeLetter?: TemplateFileSettings;
}

interface BVRDependencies {
  bvr: BVR;
  team: Team;
  tmplSettings: TeamTemplateSettings;
}

type TeamPickerOptions = { allTeams?: boolean; alwaysAsk?: boolean };

interface GlobalTemplateSettings {
  teamName: string;
  teamAbbr: string;
  teamLevel: TeamLevel | undefined;
  defaultDraftTags: string[];
  globalTemplateTags: TemplateTags;
  teamTemplateTags: TeamConfig["teamTemplateTags"];
  currentSeasonID: Season["currentSeasonID"];
  currentSeasonLabel: Season["currentSeasonLabel"];
}

interface PickerData {
  name: string;
  label: string;
  columns?: string[][];
  selectedRows?: number[];
}

interface WeekPrompts {
  weekMenu: MenuPrompt;
  datePrompt: MenuPrompt;
}

interface PlayerPicker {
  playerSelect: MenuItem;
  menuSettings: MenuPrompt;
}

interface BVRUISections {
  displayMsgs: {
    messageSuccess: string | null;
    submitSuccess: string;
    submitFailure: string;
    alreadySubmitted: string;
    noOneAbsent: string;
    busListNotReady: string;
    busListOn: string;
    busListOff: string;
    noPlayersPicked: string;
    attendanceCleared: string;
    formNotSubmitted: string;
  };
  getTeamIDFromPrompt: { noneActiveMessage: string; menuSettings: MenuPrompt };
  attendanceIsReady: { menuSettings: MenuPrompt };
  recordScore: { pickerData: PickerData; menuSettings: MenuPrompt };
  editGame: {
    notFoundMessage: string;
    reportSections: string[];
    opponentField: MenuItem;
    locationField: MenuItem;
    scorePicker: MenuItem;
    menuSettings: MenuPrompt;
    removeRowsPrompt: PromptText;
    resendTextsPrompt: PromptText;
    reviewFormsPrompt: PromptText;
  };
  recordDate: { count: number; daysBack: number; button: string; menuSettings: MenuPrompt };
  getDateFromPrompt: { menuSettings: MenuPrompt };
  startNewSeason: { seasonIDField: MenuItem; startDateField: MenuItem; menuSettings: MenuPrompt };
  editSeason: {
    labelField: MenuItem;
    startDateField: MenuItem;
    hasEndDateField: MenuItem;
    endDateField: MenuItem;
    formField: { type: MenuItemType; data: Partial<MenuItemData> };
    attendanceField: MenuItem;
    gameReportField: MenuItem;
    headCoachField: MenuItem;
    assistantCoachesField: MenuItem;
    ccStaffField: MenuItem;
    rosterLabel: MenuItem;
    newRosterField: MenuItem;
    menuSettings: MenuPrompt;
    startDateWarning: PromptText;
    clearLinksPrompt: PromptText;
  };
  recipientsPrompt: { attendanceField: MenuItem; gameReportField: MenuItem; menuSettings: MenuPrompt };
  attendanceDraftPrompt: { menuSettings: MenuPrompt };
  formURLPrompt: { urlField: MenuItem; menuSettings: MenuPrompt };
  recordOpponent: { textField: MenuItem; menuSettings: MenuPrompt };
  getLocationFromPrompt: { menuSettings: MenuPrompt };
  notePrompt: { tempMessage: string; menuSettings: MenuPrompt };
  insertPlayerName: { pickerData: PickerData; menuSettings: MenuPrompt };
  copyPlayerNames: PlayerPicker;
  attendanceForm: PlayerPicker & { submittedPrompt: PromptText };
  submitGoogleForm: { menuSettings: MenuPrompt };
  updateRoster: { menuSettings: MenuPrompt };
  deletePracticePlan: { pickPlan: PromptText; confirmPrompt: PromptText };
  practicePlanWeek: WeekPrompts;
  practicePlanTodos: { dialog: MenuPrompt };
  practicePlanMarks: Record<"plan" | "test", { flag: string; tags?: string[]; message?: string }>;
  weeklySchedule: WeekPrompts & {
    lastWeekPage: { menuTitle: string };
    wording: Record<string, string>;
  };
  teamEmail: { subjectPrompt: MenuPrompt; messages: Record<string, string> };
  cancelGame: {
    count: number;
    daysAhead: number;
    pickGame: MenuPrompt;
    datePrompt: MenuPrompt;
    wording: Record<string, string>;
    messages: Record<string, string>;
  };
}

type SportsFile = Record<string, { maxScore?: number; selectedValue?: number }>;

interface StaffMember {
  name?: string;
  email?: string;
  cell?: string;
  coachName?: string;
  coachingSince?: string;
  headCoachSince?: Record<string, string>;
}

interface StaffFile {
  people: Record<string, StaffMember>;
}
