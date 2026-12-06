if (typeof MockUI == "undefined") require("../Tests/fixtures/mocks.js");
if (typeof setDraftsGlobals == "undefined") require("../Tests/fixtures/drafts-globals.js");
if (typeof Staff == "undefined") require("modules/bvr/utils/Staff.js");
if (typeof TeamConfig == "undefined") require("modules/bvr/utils/TeamConfig.js");
if (typeof Team == "undefined") require("modules/bvr/core/Team.js");
if (typeof TeamFileStore == "undefined") require("modules/bvr/storage/TeamFileStore.js");
if (typeof FormLinkStore == "undefined") require("modules/bvr/storage/FormLinkStore.js");

const bvrUISettings = typeof loadRepoYAML != "undefined"
  ? loadRepoYAML("bvr/ui.yaml")
  : FileManager.createCloud().readJSON("/Library/Data/bvr/ui.json");

function mockBVRUI(answersByTitle: Record<string, MockPromptAnswer> = {}, yesNo: Record<string, string> = {}): MockUI {
  const yesNoAnswers = Object.fromEntries(Object.entries(yesNo).map(([title, button]) => [title, { button }]));
  return new MockUI({ settings: bvrUISettings, answersByTitle: { ...answersByTitle, ...yesNoAnswers } });
}

function savable(data: unknown): any {
  const file = JSON.parse(JSON.stringify(data));
  Object.defineProperty(file, "saves", { value: 0, writable: true, enumerable: false });
  Object.defineProperty(file, "save", {
    value() {
      this.saves++;
      return true;
    },
    enumerable: false,
  });
  return file;
}

type SavedFile = { saves: number };

type FakeDraft = Draft & { updates: number };

function fakeDraft(uuid: string, content: string, tags: string[] = []): FakeDraft {
  const fake = {
    uuid,
    content,
    tags,
    updates: 0,
    get lines() {
      return this.content.split("\n");
    },
    hasTag(tag: string) {
      return this.tags.includes(tag);
    },
    append(text: string) {
      this.content = `${this.content}\n${text}`;
    },
    update() {
      this.updates++;
    },
  };
  return fake as FakeDraft;
}

function teamFileWith(teamID: string, season: Partial<SeasonData> | null = {}): TeamFile & SavedFile {
  const seasonID = "2026-fall";
  const seasons = season == null ? {} : { [seasonID]: { ...TeamFileStore.emptySeason(seasonID), ...season } };
  return savable({ schemaVersion: 1, teamID, currentSeason: season == null ? null : seasonID, seasons });
}

type BVRTeamOptions = {
  ui?: MockUI;
  bvr?: Record<string, unknown>;
  season?: Partial<SeasonData> | null;
  file?: TeamFile;
  openDraft?: Draft;
};

function bvrTeam(teamID: string, { ui = mockBVRUI(), bvr = {}, season = {}, file = teamFileWith(teamID, season), openDraft = fakeDraft("OPEN-DRAFT", "") }: BVRTeamOptions = {}): Team {
  const fakeBVR = {
    ui,
    teamSettingsFile: "../Tests/fixtures/bvr/teams-levels.json",
    settings: {},
    globalTags: {},
    staff: new Staff({}),
    attendanceOffice: "ATT",
    forms: {},
    levelSettings: () => ({}),
    ...bvr,
  };
  ServiceContainer.getInstance().register("bvr", () => fakeBVR);
  (globalThis as typeof globalThis & { draft: Draft }).draft = openDraft;
  const team = new Team(teamID);
  team.season.store = new TeamFileStore(file);
  team.season.formLinks = new FormLinkStore(savable({ schemaVersion: 1, terms: {} }));
  return team;
}

const oneHour = 60 * 60 * 1000;

type CalendarEventOptions = {
  endDate?: Date;
  notes?: string;
  location?: string;
  isAllDay?: boolean;
};

class FakeCalendarEvent implements Event {
  calendar!: Calendar;
  identifier = "";
  url: string | undefined;
  creationDate = new Date(0);
  lastModifiedDate = new Date(0);
  attendees = [];
  availability: Event["availability"] = "busy";
  hasAlarms = false;
  alarms: Alarm[] = [];
  lastError: string | undefined;
  declare title: string;
  declare startDate: Date;
  declare endDate: Date;
  declare notes: string;
  declare location: string;
  declare isAllDay: boolean;

  constructor(title: string, startDate: Date, { endDate = new Date(startDate.getTime() + oneHour), notes = "", location = "", isAllDay = false }: CalendarEventOptions = {}) {
    this.title = title;
    this.startDate = startDate;
    this.endDate = endDate;
    this.notes = notes;
    this.location = location;
    this.isAllDay = isAllDay;
  }

  update(): boolean {
    return false;
  }

  edit(): boolean {
    return false;
  }

  addAlarm(): void {}

  removeAlarms(): void {}
}

function calendarEvent(title: string, startDate: Date, options?: CalendarEventOptions): FakeCalendarEvent {
  return new FakeCalendarEvent(title, startDate, options);
}

class FakeCalendar implements Calendar {
  #events: FakeCalendarEvent[];
  declare title: string;
  declare allowsContentModificationx: boolean;
  declare isImmutable: boolean;
  declare requests: [Date, Date][];

  constructor(title: string, events: FakeCalendarEvent[] = []) {
    this.title = title;
    this.allowsContentModificationx = false;
    this.isImmutable = true;
    this.requests = [];
    this.#events = events;
    for (const event of events) event.calendar = this;
  }

  update(): boolean {
    return false;
  }

  createEvent(): Event {
    throw new Error(`FakeCalendar "${this.title}" cannot create events`);
  }

  events(startDate: Date, endDate: Date): FakeCalendarEvent[] {
    this.requests.push([startDate, endDate]);
    return this.#events.filter((event) => event.startDate < endDate && event.endDate > startDate);
  }
}

function useCalendars(eventsByCalendar: Record<string, FakeCalendarEvent[]> = {}): Record<string, FakeCalendar> {
  const calendars = Object.fromEntries(Object.entries(eventsByCalendar).map(([title, events]) => [title, new FakeCalendar(title, events)]));
  setDraftsGlobals({ Calendar: { find: (title: string) => calendars[title] } });
  return calendars;
}
