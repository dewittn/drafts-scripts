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
  teamFilesDir?: string;
  formLinksFile?: string;
  gameReportTestFile: string;
  staffFile: string;
  formsFile: string;
  levelsDir: string;
  defaultTemplateFile: string;
  weekIDTemplateTag: string;
  rosterLinkTemplateTag: string;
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

interface MessageBaseSettings {
  recipients: string[];
  ccRecipients?: string[];
  bodyText: string;
}

interface TextMessageSettings extends MessageBaseSettings {
  type: "text";
  subjectLine?: string;
}

interface EmailMessageSettings extends MessageBaseSettings {
  type: "email";
  subjectLine: string;
}

type MessageSettings = TextMessageSettings | EmailMessageSettings;

interface MessageContext {
  templateTags?: TemplateTags;
  msgTemplateTag?: string;
  attendanceDraft?: Draft;
}

type MessageConfig = MessageSettings & MessageContext;

type EmailMessageConfig = EmailMessageSettings & MessageContext;

type BVRMessage = TextMessage | EmailMessage;

type BuiltMessage = { message: BVRMessage } | { problem: string };

type MessageContactField = Extract<StaffContactField, "cell" | "email">;

interface TeamData {
  id: string;
  level?: TeamLevel;
  name: string;
  abbr: string;
  sport: string;
  season: SeasonOfYear;
  startDate?: string;
  calendar: string;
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
  gameReport?: GameReportConfig;
  weeklySchedule?: WeeklyScheduleSettings;
  practicePlan?: { draftTags?: string[] };
  templates?: TeamTemplateFiles;
  templateTags?: TemplateTags;
}

interface LevelTemplateFiles {
  gameReport?: string;
  recordRow?: string;
  seasonRecord?: string;
  attendance?: string;
  endOfSeasonProject?: string;
  weeklySchedule?: string;
  weeklySummaryPrompt?: string;
  teamEmail?: string;
  teamEmailList?: string;
  thingsProject?: string;
  welcomeLetter?: string;
}

interface TeamTemplateFiles extends Omit<LevelTemplateFiles, "thingsProject" | "welcomeLetter"> {
  thingsProject?: string | false;
  welcomeLetter?: string | false;
  practicePlan?: false;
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

interface GoogleFormDependencies {
  settings: GoogleFormSubmission;
  formData: GoogleFormAnswers;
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

interface LevelAttendanceSettings {
  absences?: MessageSettings;
  noAbsences?: MessageSettings;
  form?: string;
  formTeam?: string;
}

interface GameReportConfig {
  messages?: MessageSettings[];
  forms?: string[];
}

interface WeeklyScheduleSettings {
  practiceTime?: string;
}

interface LevelSettings {
  attendance?: LevelAttendanceSettings;
  gameReport?: GameReportConfig;
  weeklySchedule?: WeeklyScheduleSettings;
  templates?: LevelTemplateFiles;
}

interface TeamConfigOptions {
  team: TeamData;
  level?: LevelSettings;
  forms?: FormsFile;
  staff: Staff;
  attendanceOffice: string;
  templateExists?: (file: string) => boolean;
  seasonRecipients?: SeasonRecipients | null;
  seasonCoaches?: SeasonCoaches | null;
  headCoach?: string;
}

type RecipientLists = { attendance: string[]; gameReport: string[] };

type CoachLists = { head: string | undefined; assistants: string[] };

type InitialsLists = Record<string, string | string[] | undefined>;

interface RecipientFields {
  attendance?: string;
  gameReport?: string;
}

interface CoachFields {
  headCoach?: string;
  assistantCoaches?: string;
}

interface CoachTags {
  [tag: string]: unknown;
  hc_name?: string;
  hc_email?: string;
  hc_coach_name?: string;
  hc_years_coaching?: string;
  hc_year?: string;
  ac_name?: string;
  ac_email?: string;
  ac_names?: string;
  assistants?: { name: string; email: string }[];
  ac_many?: boolean;
}

interface TemplateFileSettings {
  templateFile: string;
  draftTags?: string[];
}

interface TmplSettingsSource {
  templateFile?: string;
  draftTags?: string[];
  templateTags?: TemplateTags;
}

type TemplateGame = Partial<
  Pick<
    Game,
    | "formattedDate"
    | "reportDueDate"
    | "location"
    | "isHome"
    | "opponent"
    | "result"
    | "fullScore"
    | "scoreUs"
    | "scoreThem"
    | "description"
    | "summary"
    | "highlights"
    | "comments"
  >
>;

interface TeamTemplateSettings {
  teamTemplateTags: TemplateTags;
  gameReport: TemplateFileSettings & { draftTags: string[] };
  recordRow: TemplateFileSettings;
  seasonRecord: TemplateFileSettings;
  practicePlan?: { draftTags: string[]; templateFile?: string; templateTags?: TemplateTags };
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

interface DraftMark {
  flag: string;
  tags?: string[];
}

interface PracticePlanMark extends DraftMark {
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
  startNewSeason: {
    seasonIDField: MenuItem;
    noRosterText: string;
    menuSettings: MenuPrompt;
    messages: Record<"alreadyCurrent" | "madeCurrent" | "completed" | "shownLinksSkipped", string>;
    dryRun: PromptText & Record<"roster" | "keepRoster" | "newRoster" | "existingSeason", string>;
  };
  seasonForm: {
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
    wording: SeasonFormWording;
  };
  editSeason: {
    noRosterText: string;
    menuSettings: MenuPrompt;
    startDateWarning: PromptText;
    clearLinksPrompt: PromptText;
  };
  formURLPrompt: { urlField: MenuItem; menuSettings: MenuSettings };
  recordOpponent: { textField: MenuItem; menuSettings: MenuPrompt };
  getLocationFromPrompt: { menuSettings: MenuPrompt };
  notePrompt: { tempMessage: string; menuSettings: MenuPrompt };
  insertPlayerName: { pickerData: PickerData; menuSettings: MenuPrompt };
  copyPlayerNames: PlayerPicker;
  attendanceForm: PlayerPicker & { submittedPrompt: PromptText };
  submitGoogleForm: { menuSettings: MenuPrompt };
  resubmitGameReport: { stepLabels: Record<GameReportStep, string>; stepsField: MenuItem; menuSettings: MenuPrompt };
  updateRoster: { menuSettings: MenuPrompt };
  deletePracticePlan: { pickPlan: PromptText; confirmPrompt: PromptText };
  practicePlanWeek: WeekPrompts;
  practicePlanTodos: { dialog: MenuPrompt };
  practicePlanMarks: { plan: PracticePlanMark; test: PracticePlanMark & { message: string } };
  gameReportTest: {
    game: Required<Pick<GameRecord, "opponent" | "location" | "score">>;
    mark: DraftMark;
    summary: GameReportTestSummary;
    messages: Record<"noHeadCoach" | "noContact", string>;
  };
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

interface SportSettings {
  maxScore?: number;
  selectedValue?: number;
}

type SportsFile = Record<string, SportSettings>;

type FillValues = Record<string, string | number | undefined>;

interface TodoGroup {
  label: string;
  items: string[];
}

interface PlanLink {
  teamName: string;
  link: string;
}

interface PlanLinkPlacement {
  content: string;
  moved: string[];
  ambiguous: string[];
}

interface TeamEmailMessage {
  subject: string;
  body: string;
}

interface TeamEmailAddresses {
  to: string[];
  cc: string[];
}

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

type StaffContactField = "name" | "email" | "cell" | "coachName" | "coachingSince";

type GameResult = "Win" | "Loss" | "Draw";

interface GameRecord {
  calOpponent?: string;
  calLocation?: string;
  opponent?: string;
  location?: string;
  date: string | Date;
  score?: string[];
  result?: GameResult;
  formattedDate?: string;
  draftID?: string;
  highlights?: string;
  comments?: string;
  recorded?: boolean;
  appended?: boolean;
  submitted?: boolean;
  submittedSteps?: Partial<GameReportSteps>;
}

type GameReportStep = "message" | "form" | "shortcut";

type GameReportSteps = Record<GameReportStep, boolean>;

interface GameReportTarget {
  messages(game: Game): BVRMessage[] | undefined;
  forms(game: Game): GoogleFormSubmission[];
  save(game: Game): void;
}

type GameReportOptions = { test?: boolean };

type GameReportTestSummary = Record<"menuTitle" | "newGame" | "continuedGame" | "doneBefore" | "stopped" | "repeated" | "next", string> & {
  steps: Record<GameReportStep, Record<"name" | "done" | "notDone", string>>;
};

interface GameReportTestRun {
  isNew: boolean;
  before: GameReportSteps;
  after: GameReportSteps;
  stepRan: boolean;
}

interface TestGameFileData {
  schemaVersion: number;
  games: Record<string, GameRecord>;
}

type TestGameFile = DataFile & TestGameFileData;

interface GameData extends Omit<GameRecord, "date"> {
  date: Date;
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

interface GamePickMenu {
  menuSettings: MenuPrompt;
  button: string;
}

interface GamePick {
  game?: CalendarGame;
  choice?: string;
}

interface GameEdits {
  opponent: string | undefined;
  location: string | undefined;
  score: string[];
}

type TalliedGame = Pick<GameRecord, "recorded" | "result">;

interface RebuiltRecord {
  lines: string[];
  vanished: string[];
}

type ScheduleTags = Record<string, string>;

type ScheduleEvent = Pick<Event, "title" | "notes" | "startDate" | "endDate"> & Partial<Pick<Event, "isAllDay">>;

type ScheduleWording = BVRUISections["weeklySchedule"]["wording"];

interface ScheduleDay {
  day: string;
  description: string;
}

interface LastWeekSummary {
  games: { line: string }[];
  record: string;
  record_words: string;
}

interface WeekTags {
  team_name: string;
  schedule_days: ScheduleDay[];
  last_week: LastWeekSummary | undefined;
  season_progress: string | undefined;
}

type RecordRebuildOutcome ="missing" | "noTable" | "declined" | "rebuilt";

type FormURLs = Record<string, string>;

interface FormLinksData {
  schemaVersion: number;
  terms: Record<string, FormURLs>;
}

type FormLinksFile = DataFile & FormLinksData;

interface EffectiveFormLink {
  url: string | undefined;
  source: "season" | "term" | undefined;
}

interface PlacedFormLinks {
  season: FormURLs;
  shared: string[];
}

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

interface TeamFileData {
  schemaVersion: number;
  teamID: string;
  currentSeason: string | null;
  seasons: Record<string, SeasonData>;
}

type TeamFile = DataFile & TeamFileData;

interface ActiveTeam {
  team: TeamData;
  store: TeamFileStore;
}

type SeasonFormWording = Record<
  "teamDefault" | "sharedLink" | "rosterDraft" | "rosterDraftGone" | "none" | "notALink" | "unknownInitials",
  string
>;

type SeasonFormEntry = Pick<SeasonData, "startDate" | "endDate" | "formURLs" | "recipients" | "coaches" | "ccStaff" | "attendanceDraftID">;

interface SeasonFormSeed {
  entry: SeasonFormEntry;
  label: string;
  term: string | undefined;
  noRosterText: string;
}

type FormFieldName = `form:${string}`;

interface SeasonFormAnswers extends RecipientFields, CoachFields {
  [formField: FormFieldName]: string | undefined;
  label?: string;
  startDate: Date;
  hasEndDate: boolean;
  endDate: Date;
  ccStaff?: string;
  newRoster: boolean;
}

interface NewSeasonAnswers extends SeasonFormAnswers {
  seasonID?: string;
}

interface SeasonFormValues {
  label: string;
  startDate: string;
  endDate: string | null;
  recipients: SeasonRecipients | null;
  coaches: SeasonCoaches | null;
  ccStaff: string[] | null;
  links: FormURLs;
  blankForms: string[];
  newRoster: boolean;
}

interface SeasonEdits {
  links: FormURLs;
  clearedForms: string[];
  label?: string;
  startDate?: string;
  endDate?: string | null;
  recipients?: SeasonRecipients | null;
  coaches?: SeasonCoaches | null;
  ccStaff?: string[] | null;
}

interface AppliedSeasonEdits {
  changed: string[];
  seasonChanged: boolean;
  sharedChanged: boolean;
}
