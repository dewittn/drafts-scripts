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

interface MessageConfig extends MessageSettings {
  templateTags?: TemplateTags;
  msgTemplateTag?: string;
  attendanceDraft?: Draft;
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
}

interface TeamsFile {
  teamsData: TeamData[];
}

type TeamsSettingsFile = Settings & TeamsFile;

type NoteNotReadByCode = string;

interface FormField {
  key: string;
  title: string;
  entryID: number;
  options?: string[];
  message?: NoteNotReadByCode;
}

interface FormSettings {
  title: string;
  postData?: boolean;
  fields: FormField[];
}

type FormsFile = Record<string, FormSettings>;

interface NamedFormSettings extends FormSettings {
  name: string;
}

interface GoogleFormSubmission extends NamedFormSettings {
  url: string;
}

type GoogleFormAnswers = Record<string, string | undefined>;

interface AbsenceAnswers {
  allPresent: string | undefined;
  excused: string | undefined;
  unexcused: string | undefined;
}

interface AttendanceSettings {
  absencesMsgConfig?: MessageSettings;
  noAbsencesMsgConfig?: MessageSettings;
  formSettings?: NamedFormSettings;
  formTeam?: string;
}

interface GameReportSettings {
  messageSettings: MessageSettings[];
  googleFormSettings: NamedFormSettings[];
}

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

interface PracticePlanMark {
  flag: string;
  tags?: string[];
  message?: string;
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
  practicePlanMarks: { plan: PracticePlanMark; test: PracticePlanMark & { message: string } };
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

type GameResult = "Win" | "Loss" | "Draw";

interface GameRecord {
  calOpponent?: string;
  calLocation?: string;
  opponent?: string;
  location?: string;
  date?: string | Date;
  score?: string[];
  result?: GameResult;
  formattedDate?: string;
  draftID?: string;
  highlights?: string;
  comments?: string;
  recorded?: boolean;
  appended?: boolean;
  submitted?: boolean;
}

interface GameData extends Omit<GameRecord, "date"> {
  date?: Date;
}

interface CalendarGameTitle {
  location: string;
  opponent: string | undefined;
}

interface CalendarGame {
  date: Date;
  opponent: string;
  location: string;
}

type ScheduleTags = Record<string, string>;

type ScheduleEvent = Pick<Event, "title" | "notes" | "startDate" | "endDate">;

type RecordRebuildOutcome ="missing" | "noTable" | "declined" | "rebuilt";

type FormURLs = Record<string, string>;

type PracticePlanIDs = Record<string, string>;

interface SeasonRecipients {
  attendance?: string[];
  gameReport?: string[];
}

interface SeasonCoaches {
  head?: string;
  assistants?: string[];
}

interface SeasonData {
  label: string;
  startDate: string | null;
  endDate: string | null;
  formURLs?: FormURLs;
  formURL?: null;
  recipients: SeasonRecipients | null;
  coaches?: SeasonCoaches | null;
  ccStaff?: string[] | null;
  attendanceDraftID: string | null;
  teamEmailsDraftID: string | null;
  seasonRecordDraftID: string | null;
  games: GameRecord[];
  practicePlans?: PracticePlanIDs;
}

interface LegacySeasonData {
  seasonRecordData?: GameRecord[];
  seasonRecordDraftID?: string;
  formURLs?: FormURLs;
}

type SeasonStore = TeamFileStore | LegacySeasonStore;
