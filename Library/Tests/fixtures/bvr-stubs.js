if (typeof MockUI == "undefined") require("../Tests/fixtures/mocks.js");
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
