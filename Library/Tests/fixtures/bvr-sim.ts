const bvrSimFixtureDir = "Library/Tests/fixtures/bvr/sim";
const bvrSimNow = new Date(2026, 9, 14, 15, 0);

function bvrSimFixture(name: string): string | undefined {
  return FileManager.createCloud().readString(`${bvrSimFixtureDir}/${name}`);
}

function bvrSimTemplate(name: string): string | undefined {
  return FileManager.createCloud().readString(`Library/Templates/bvr/${name}`);
}

function bvrSimFiles(): Record<string, unknown> {
  const json = (name: string) => JSON.parse(bvrSimFixture(name) as string);
  return {
    "/Library/Data/bvr/settings.json": json("settings.json"),
    "/Library/Data/bvr/teams.json": json("teams.json"),
    "/Library/Data/bvr/staff.json": json("staff.json"),
    "/Library/Data/bvr/teams/fixture-us.json": json("fixture-us.json"),
    "/Library/Data/bvr/formLinks.json": json("form-links.json"),
    "/Library/Data/bvr/ui.json": loadRepoYAML("bvr/ui.yaml"),
    "/Library/Data/bvr/forms.json": loadRepoYAML("bvr/forms.yaml"),
    "/Library/Data/bvr/levels/us.json": loadRepoYAML("bvr/levels/us.yaml"),
    "/Library/Data/bvr/sports.json": loadRepoYAML("bvr/sports.yaml"),
    "/Library/Data/error-draft.json": loadRepoYAML("error-draft.yaml"),
    "/Library/Templates/bvr/fixture-us-practice-plan.md": bvrSimFixture("practice-plan-template.md"),
    "/Library/Templates/bvr/fixture-us-game-day-project.mustache": bvrSimFixture("game-day-project.mustache"),
    "/Library/Templates/bvr/team-email.mustache": bvrSimTemplate("team-email.mustache"),
    "/Library/Templates/bvr/game-report.md": bvrSimTemplate("game-report.md"),
    "/Library/Templates/bvr/game-record-row.md": bvrSimTemplate("game-record-row.md"),
    "/Library/Templates/bvr/game-season-record.md": bvrSimTemplate("game-season-record.md"),
    "/Library/Templates/bvr/attendance.md": bvrSimTemplate("attendance.md"),
    "/Library/Templates/bvr/team-emails.mustache": bvrSimTemplate("team-emails.mustache"),
    "/Library/Templates/bvr/weekly-schedule.mustache": bvrSimTemplate("weekly-schedule.mustache"),
    "/Library/Templates/bvr/weekly-summary-prompt.mustache": bvrSimTemplate("weekly-summary-prompt.mustache"),
    "/Library/Templates/bvr/welcome-letter.mustache": bvrSimTemplate("welcome-letter.mustache"),
  };
}

function bvrSimTeamFileWith(seasonFields: Record<string, unknown>): Record<string, unknown> {
  const teamFile = JSON.parse(bvrSimFixture("fixture-us.json") as string);
  Object.assign(teamFile.seasons[teamFile.currentSeason], seasonFields);
  return { "/Library/Data/bvr/teams/fixture-us.json": teamFile };
}

function bvrSimDrafts(): SimDraftSeed[] {
  return [
    { uuid: "SIM-ATTENDANCE-FU", content: bvrSimFixture("attendance.md"), tags: ["bvr/fixture/us"] },
    { uuid: "SIM-PLAN-FU-W6", content: bvrSimFixture("practice-plan.md"), tags: ["bvr/fixture/us"], isFlagged: true, flagType: 3 },
    { uuid: "SIM-COACHING", content: bvrSimFixture("coaching.md") },
    { uuid: "SIM-SEASON-RECORD", content: bvrSimFixture("season-record.md"), tags: ["bvr/fixture/us"], isArchived: true },
    { uuid: "SIM-TEAM-EMAILS", content: bvrSimFixture("team-emails.md"), tags: ["bvr/fixture/us"], isArchived: true },
  ];
}

type BVRSimulationExtras = {
  now?: Date;
  files?: Record<string, unknown>;
  withoutFiles?: string[];
  drafts?: SimDraftSeed[];
  replies?: SimReplies;
  actions?: Record<string, { file: string } | { callbackApp: string } | null>;
  calendarEvents?: SimCalendarEvent[];
};

function bvrSimCalendars(calendarEvents: SimCalendarEvent[]): Record<string, SimCalendarEvent[]> {
  const calendars = JSON.parse(bvrSimFixture("calendar.json") as string);
  calendars["Fixture US"].push(...calendarEvents);
  return calendars;
}

function bvrSimulation(answers: Record<string, any> = {}, { now = bvrSimNow, files = {}, withoutFiles = [], drafts = [], replies, actions, calendarEvents = [] }: BVRSimulationExtras = {}): DraftsSimulator {
  const simFiles = { ...bvrSimFiles(), ...files };
  withoutFiles.forEach((path) => delete simFiles[path]);
  return new DraftsSimulator({
    actions,
    now,
    files: simFiles,
    drafts: [...bvrSimDrafts(), ...drafts],
    workspaces: ["BVR"],
    calendars: bvrSimCalendars(calendarEvents),
    answers,
    replies,
  });
}
