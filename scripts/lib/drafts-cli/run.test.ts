import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { repoRoot } from "../drafts-paths";
import { runDrafts } from "./run";
import { chooseWorld, resolveAction } from "./worlds";

const scratch = mkdtempSync(join(tmpdir(), "drafts-cli-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
const writeJSON = (name: string, value: unknown) => {
  const path = join(scratch, name);
  writeFileSync(path, JSON.stringify(value));
  return path;
};

const isFile = (path: string) => existsSync(path) && statSync(path).isFile();

function cli(args: string[], typed?: string[]) {
  const out: string[] = [];
  const errors: string[] = [];
  const asked: string[] = [];
  const terminal = typed == undefined ? undefined : { readLine: () => typed.shift(), write: (text: string) => asked.push(text) };
  const io = {
    terminal,
    cwd: repoRoot,
    write: (text: string) => out.push(text),
    writeError: (text: string) => errors.push(text),
    exists: (path: string) => isFile(resolve(repoRoot, path)),
    readFile: (path: string) => readFileSync(resolve(repoRoot, path), "utf8"),
  };
  const code = runDrafts(args, io);
  return { code, out: out.join(""), errors: errors.join(""), asked: asked.join("") };
}

const attendanceAnswers = {
  "Unexcused Absences": { button: "fill", fields: { unexcused: ["Jordan Lee"] } },
  "Attendance Form Submitted?": "yes",
  "Outstanding Todos": "ok",
};

const eventsBeforeSummary = (out: string) => out.slice(0, out.indexOf("\nDrafts created or changed:")).trimEnd();

describe("bun run drafts", () => {
  test("Record Attendance with an answers file prints the attendance flow's recorded events, then a summary", () => {
    const run = cli(["Record Attendance", "--draft", "SIM-ATTENDANCE-FU", "--answers", writeJSON("attendance.json", attendanceAnswers)]);
    const recording = readFileSync(join(repoRoot, "Library/Tests/flows/bvr/attendance.events"), "utf8").trimEnd();
    expect(run.code).toBe(0);
    expect(eventsBeforeSummary(run.out)).toBe(recording);
    expect(run.out).toContain("changed SIM-ATTENDANCE-FU  Attendance: FU 2026 Fall");
    expect(run.out).toContain("- [x] Submitted");
  });

  test("with a terminal, unanswered prompts are asked there, and the run matches the recording", () => {
    const run = cli(["Record Attendance", "--draft", "SIM-ATTENDANCE-FU"], ["Jordan Lee", "", "yes", ""]);
    const recording = readFileSync(join(repoRoot, "Library/Tests/flows/bvr/attendance.events"), "utf8").trimEnd();
    expect(run.code).toBe(0);
    expect(eventsBeforeSummary(run.out)).toBe(recording);
    expect(run.asked).toContain("  values: 0 Alex Smith, 1 Jordan Lee (pick any)\n  Unexcused (select, Enter keeps []): ");
    expect(run.asked).not.toContain("message:");
    expect(run.out).toContain("prompt: Unexcused Absences\n    message: Check the players whose absence is unexcused.");
  });

  test("a missing answer with no terminal fails with the prompt and the entry to add", () => {
    const { "Unexcused Absences": _, ...rest } = attendanceAnswers;
    const run = cli(["Record Attendance", "--draft", "SIM-ATTENDANCE-FU", "--answers", writeJSON("missing.json", rest)]);
    expect(run.code).toBe(1);
    expect(run.errors).toContain('The run failed: No answer for the prompt "Unexcused Absences".');
    expect(run.errors).toContain("values (pick any): Alex Smith, Jordan Lee");
    expect(run.errors).toContain(`Add to the answers file: "Unexcused Absences": {"button":"fill","fields":{"unexcused":[]}}`);
    expect(run.errors).not.toContain("Events so far");
  });

  test("a Content Pipeline action runs on a Markdown file with replies from a fixture", () => {
    const run = cli([
      "Add Draft to Pipeline",
      "--draft",
      "Library/Tests/fixtures/cp/sim/essay.md",
      "--replies",
      "Library/Tests/fixtures/cp/sim/replies/add-draft.json",
      "--answers",
      writeJSON("add-draft.json", {
        "Add to Pipeline": "yes",
        "Choose Status:": "Drafting",
        "Choose destination:": { button: "ok", fields: { destination: [0] } },
      }),
    ]);
    expect(run.code).toBe(0);
    expect(run.out).toContain("http: POST https://nocodb.example.com/api/v3/data/SIM-BASE/SIM-TABLE-CONTENT/records");
    expect(run.out).toContain("message(success): Document was added to the Content Pipeline.");
    expect(run.out).toContain("changed CLI-DRAFT  Sample Essay Title  [tags: inbox, Pipeline::Drafting; archived]");
  });

  test("a request with no reply says how to supply one", () => {
    const run = cli(["Add Draft to Pipeline", "--draft", "Library/Tests/fixtures/cp/sim/essay.md"]);
    expect(run.code).toBe(1);
    expect(run.errors).toContain("No reply for GET https://nocodb.example.com/");
    expect(run.errors).toContain("the --replies file of bun run drafts");
  });

  test("--list names the actions and what each world seeds", () => {
    const run = cli(["--list"]);
    expect(run.code).toBe(0);
    expect(run.out).toContain("Record Attendance (bvr/record-attendance.js)");
    expect(run.out).toContain("  bvr (Library/Tests/fixtures/bvr-sim.ts)");
    expect(run.out).toContain("SIM-ATTENDANCE-FU  Attendance: FU 2026 Fall  [tags: bvr/fixture/us]");
    expect(run.out).toContain("Library/Tests/fixtures/cp/sim/replies/add-draft.json");
  });

  test("mistakes in the command are explained, not thrown", () => {
    expect(cli(["Record Attendance", "--draft", "NOPE"]).errors).toContain("--draft NOPE is neither a file nor a draft this world seeds (SIM-ATTENDANCE-FU");
    expect(cli(["Record Attendance", "--answer", "x"]).errors).toContain("Unknown option --answer.");
    expect(cli(["Record Attendance", "--answers"]).errors).toContain("--answers needs a value.");
    expect(cli(["No Such Action"]).errors).toContain('"No Such Action" is neither a Drafts action');
    expect(cli(["DayOne"]).errors).toContain('Pick a world with --world, since "DayOne" has no area folder.');
    expect(cli([]).code).toBe(1);
  });
});

describe("resolving actions and worlds", () => {
  test("an action file under src/Actions runs under its path, in the world of its folder", () => {
    const action = resolveAction("src/Actions/nr/things-insert-area.js", repoRoot, isFile);
    expect(action).toEqual({
      name: "nr/things-insert-area.js",
      area: "nr",
      actions: { "nr/things-insert-area.js": { file: "nr/things-insert-area.js" } },
    });
    expect(chooseWorld(action)).toBe("nr");
    expect(chooseWorld(action, "cp")).toBe("cp");
  });

  test("an area with no world asks for --world", () => {
    const action = resolveAction("src/Actions/cabin23/itj-generate-show-links.js", repoRoot, isFile);
    expect(() => chooseWorld(action)).toThrow('there is no world for the area "cabin23"');
  });
});
