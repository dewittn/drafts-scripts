const nrSimFixtureDir = "Library/Tests/fixtures/nr/sim";
const nrSimNow = new Date(2026, 9, 14, 7, 0);

function nrSimFixture(name) {
  return FileManager.createCloud().readString(`${nrSimFixtureDir}/${name}`);
}

const nrSimCredentials = {
  Fastmail: { username: "writer@example.com", token: "SIM-FASTMAIL-TOKEN" },
  "Gmail Drafts": { url: "https://script.example.com/macros/s/SIM-GMAIL/exec", secret: "SIM-GMAIL-SECRET" },
};

/**
 * @param {{ answers?: Record<string, any>, drafts?: SimDraftSeed[], replies?: SimReplies, files?: Record<string, unknown>, actions?: Record<string, { file: string } | { callbackApp: string }> }} [options]
 * @returns {DraftsSimulator}
 */
function nrSimulation({ answers = {}, drafts = [], replies, files = {}, actions } = {}) {
  return new DraftsSimulator({
    now: nrSimNow,
    files: {
      "/Library/Data/nr-settings.json": JSON.parse(nrSimFixture("nr-settings.json")),
      "/Library/Templates/morning-pages.md": FileManager.createCloud().readString("Library/Templates/morning-pages.md"),
      ...files,
    },
    drafts,
    credentials: nrSimCredentials,
    answers,
    replies,
    actions,
  });
}
