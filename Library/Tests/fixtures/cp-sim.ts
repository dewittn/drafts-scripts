const cpSimFixtureDir = "Library/Tests/fixtures/cp/sim";
const cpSimNow = new Date(2026, 9, 14, 9, 0);
const cpSimLogUUID = "SIM-CP-LOG";

function cpSimFixture(name: string): string | undefined {
  return FileManager.createCloud().readString(`${cpSimFixtureDir}/${name}`);
}

function cpSimTemplate(name: string): string | undefined {
  return FileManager.createCloud().readString(`Library/Templates/cp/${name}`);
}

function cpSimFiles(): Record<string, unknown> {
  const json = (name: string) => JSON.parse(cpSimFixture(name) as string);
  return {
    "/Library/Data/cp/settings.json": json("settings.json"),
    "/Library/Data/cp/tables.json": json("tables.json"),
    "/Library/Data/cp/recentRecords.json": json("recent-records.json"),
    "/Library/Data/cp/ui.json": { ...loadRepoYAML("cp/ui.yaml"), draftLogUUID: cpSimLogUUID },
    "/Library/Data/cp/destinations.json": loadRepoYAML("cp/destinations.yaml"),
    "/Library/Data/cp/templates.json": loadRepoYAML("cp/templates.yaml"),
    "/Library/Data/error-draft.json": loadRepoYAML("error-draft.yaml"),
    "/Library/Templates/cp/author-update.md": cpSimTemplate("author-update.md"),
    "/Library/Templates/cp/beyond-the-book.md": cpSimTemplate("beyond-the-book.md"),
  };
}

const cpSimCredentials = {
  NocoDB: { api_token: "SIM-NOCODB-TOKEN", baseID: "SIM-BASE", endpoint_domain: "nocodb.example.com" },
};

type CPSimulationOptions = {
  now?: Date;
  answers?: Record<string, any>;
  drafts?: SimDraftSeed[];
  replies?: SimReplies;
  actions?: Record<string, { file: string } | { callbackApp: string } | null>;
  clipboard?: string;
  files?: Record<string, unknown>;
};

function cpSimulation({ now = cpSimNow, answers = {}, drafts = [], replies, actions, clipboard, files = {} }: CPSimulationOptions = {}): DraftsSimulator {
  return new DraftsSimulator({
    now,
    files: { ...cpSimFiles(), ...files },
    drafts: [{ uuid: cpSimLogUUID, content: "# Content Pipeline Log" }, ...drafts],
    workspaces: ["Content Pipeline"],
    credentials: cpSimCredentials,
    answers,
    replies,
    actions,
    clipboard,
  });
}
