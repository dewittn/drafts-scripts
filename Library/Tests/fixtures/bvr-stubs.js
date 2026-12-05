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

/**
 * @param {Record<string, MockPromptAnswer>} [answersByTitle]
 * @param {Record<string, string>} [yesNo]
 */
function mockBVRUI(answersByTitle = {}, yesNo = {}) {
  const yesNoAnswers = Object.fromEntries(Object.entries(yesNo).map(([title, button]) => [title, { button }]));
  return new MockUI({ settings: bvrUISettings, answersByTitle: { ...answersByTitle, ...yesNoAnswers } });
}

function savable(data) {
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

/** @typedef {Draft & { updates: number }} FakeDraft */

/**
 * @param {string} uuid
 * @param {string} content
 * @param {string[]} [tags]
 * @returns {FakeDraft}
 */
function fakeDraft(uuid, content, tags = []) {
  const fake = {
    uuid,
    content,
    tags,
    updates: 0,
    get lines() {
      return this.content.split("\n");
    },
    /** @param {string} tag */
    hasTag(tag) {
      return this.tags.includes(tag);
    },
    /** @param {string} text */
    append(text) {
      this.content = `${this.content}\n${text}`;
    },
    update() {
      this.updates++;
    },
  };
  return /** @type {FakeDraft} */ (fake);
}

/**
 * @param {string} teamID
 * @param {Partial<SeasonData> | null} [season]
 */
function teamFileWith(teamID, season = {}) {
  const seasonID = "2026-fall";
  const seasons = season == null ? {} : { [seasonID]: { ...TeamFileStore.emptySeason(seasonID), ...season } };
  return savable({ schemaVersion: 1, teamID, currentSeason: season == null ? null : seasonID, seasons });
}

/**
 * @typedef {object} BVRTeamOptions
 * @property {MockUI} [ui]
 * @property {Record<string, unknown>} [bvr]
 * @property {Partial<SeasonData> | null} [season]
 * @property {object} [file]
 * @property {Draft} [openDraft]
 */

/**
 * @param {string} teamID
 * @param {BVRTeamOptions} [options]
 * @returns {Team}
 */
function bvrTeam(teamID, { ui = mockBVRUI(), bvr = {}, season = {}, file = teamFileWith(teamID, season), openDraft = fakeDraft("OPEN-DRAFT", "") } = {}) {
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
  ServiceContainer.getInstance().register("bvr", () => fakeBVR, true);
  /** @type {any} */ (globalThis).draft = openDraft;
  const team = new Team(teamID);
  team.season.store = new TeamFileStore(file);
  team.season.formLinks = new FormLinkStore(savable({ schemaVersion: 1, terms: {} }));
  return team;
}

const oneHour = 60 * 60 * 1000;

/**
 * @typedef {object} CalendarEventOptions
 * @property {Date} [endDate]
 * @property {string} [notes]
 * @property {string} [location]
 * @property {boolean} [isAllDay]
 */

/** @implements {Event} */
class FakeCalendarEvent {
  /** @type {Calendar} */ calendar;
  identifier = "";
  /** @type {string | undefined} */ url;
  creationDate = new Date(0);
  lastModifiedDate = new Date(0);
  attendees = [];
  /** @type {Event["availability"]} */ availability = "busy";
  hasAlarms = false;
  /** @type {Alarm[]} */ alarms = [];
  /** @type {string | undefined} */ lastError;

  /**
   * @param {string} title
   * @param {Date} startDate
   * @param {CalendarEventOptions} [options]
   */
  constructor(title, startDate, { endDate = new Date(startDate.getTime() + oneHour), notes = "", location = "", isAllDay = false } = {}) {
    this.title = title;
    this.startDate = startDate;
    this.endDate = endDate;
    this.notes = notes;
    this.location = location;
    this.isAllDay = isAllDay;
  }

  update() {
    return false;
  }

  edit() {
    return false;
  }

  addAlarm() {}

  removeAlarms() {}
}

/**
 * @param {string} title
 * @param {Date} startDate
 * @param {CalendarEventOptions} [options]
 */
function calendarEvent(title, startDate, options) {
  return new FakeCalendarEvent(title, startDate, options);
}

/** @implements {Calendar} */
class FakeCalendar {
  #events;

  /**
   * @param {string} title
   * @param {FakeCalendarEvent[]} [events]
   */
  constructor(title, events = []) {
    this.title = title;
    this.allowsContentModificationx = false;
    this.isImmutable = true;
    /** @type {[Date, Date][]} */
    this.requests = [];
    this.#events = events;
    for (const event of events) event.calendar = this;
  }

  update() {
    return false;
  }

  /** @returns {Event} */
  createEvent() {
    throw new Error(`FakeCalendar "${this.title}" cannot create events`);
  }

  /**
   * @param {Date} startDate
   * @param {Date} endDate
   */
  events(startDate, endDate) {
    this.requests.push([startDate, endDate]);
    return this.#events.filter((event) => event.startDate < endDate && event.endDate > startDate);
  }
}

/** @param {Record<string, FakeCalendarEvent[]>} [eventsByCalendar] */
function useCalendars(eventsByCalendar = {}) {
  const calendars = Object.fromEntries(Object.entries(eventsByCalendar).map(([title, events]) => [title, new FakeCalendar(title, events)]));
  setDraftsGlobals({ Calendar: { find: (/** @type {string} */ title) => calendars[title] } });
  return calendars;
}
