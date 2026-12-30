const nrSimFixtureDir = "Library/Tests/fixtures/nr/sim";
const nrSimNow = new Date(2026, 9, 14, 7, 0);

function nrSimFixture(name: string): string | undefined {
  return FileManager.createCloud().readString(`${nrSimFixtureDir}/${name}`);
}

const nrSimCredentials = {
  Fastmail: { username: "writer@example.com", token: "SIM-FASTMAIL-TOKEN" },
  "Gmail Drafts": { url: "https://script.example.com/macros/s/SIM-GMAIL/exec", secret: "SIM-GMAIL-SECRET" },
  "Morning Pages Webhook": { url: "https://example.com/hook", secret: "SIM-WEBHOOK-SECRET" },
};

type NRSimulationOptions = {
  answers?: Record<string, any>;
  drafts?: SimDraftSeed[];
  replies?: SimReplies;
  files?: Record<string, unknown>;
  credentials?: Record<string, Record<string, string>>;
  actions?: Record<string, { file: string } | { callbackApp: string } | null>;
};

function nrSimulation({ answers = {}, drafts = [], replies, files = {}, credentials = {}, actions }: NRSimulationOptions = {}): DraftsSimulator {
  return new DraftsSimulator({
    now: nrSimNow,
    files: {
      "/Library/Data/nr-settings.json": JSON.parse(nrSimFixture("nr-settings.json") as string),
      "/Library/Data/error-draft.json": loadRepoYAML("error-draft.yaml"),
      "/Library/Templates/morning-pages.md": FileManager.createCloud().readString("Library/Templates/morning-pages.md"),
      ...files,
    },
    drafts,
    credentials: { ...nrSimCredentials, ...credentials },
    answers,
    replies,
    actions,
  });
}
