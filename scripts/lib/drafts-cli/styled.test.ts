import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { repoRoot } from "../drafts-paths";
import type { SimEvent } from "../simulator/event-log";
import { stripAnsi } from "./ansi";
import { chooseRenderer } from "./render";
import { runDrafts } from "./run";
import { styledRenderer } from "./styled";

const scratch = mkdtempSync(join(tmpdir(), "drafts-styled-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const answersFile = join(scratch, "attendance.json");
writeFileSync(
  answersFile,
  JSON.stringify({
    "Unexcused Absences": { button: "fill", fields: { unexcused: ["Jordan Lee"] } },
    "Attendance Form Submitted?": "yes",
    "Outstanding Todos": "ok",
  }),
);

const isFile = (path: string) => existsSync(path) && statSync(path).isFile();

function attendance(extra: string[], screen?: { columns?: number }, env: Record<string, string> = {}) {
  return drafts(["Record Attendance", "--draft", "SIM-ATTENDANCE-FU", "--answers", answersFile, ...extra], screen, env);
}

function drafts(args: string[], screen?: { columns?: number }, env: Record<string, string> = {}) {
  const out: string[] = [];
  const io = {
    cwd: repoRoot,
    write: (text: string) => out.push(text),
    writeError: (text: string) => out.push(text),
    exists: (path: string) => isFile(resolve(repoRoot, path)),
    readFile: (path: string) => readFileSync(resolve(repoRoot, path), "utf8"),
    screen,
    env,
  };
  const code = runDrafts(args, io);
  return { code, out: out.join("") };
}

const recording = readFileSync(join(repoRoot, "Library/Tests/flows/bvr/attendance.events"), "utf8").trimEnd();
const eventsBeforeSummary = (out: string) => out.slice(0, out.indexOf("\nDrafts created or changed:")).trimEnd();
const escape = "\x1b[";

describe("the styled view, colors off", () => {
  const { code, out } = attendance([], { columns: 120 }, { NO_COLOR: "1" });
  const lines = out.split("\n");

  test("runs are sections under a rule as wide as the screen allows, and queued runs say who queued them", () => {
    expect(code).toBe(0);
    expect(out).not.toContain(escape);
    const rules = lines.filter((line) => line.startsWith("── "));
    expect(rules.map((line) => line.replace(/ ─+$/, ""))).toEqual([
      "── Record Attendance",
      "── Shortcut: Attendance Taken · queued by Record Attendance",
      "── Load Practice Plan · queued by Record Attendance",
    ]);
    expect(rules.every((line) => line.length == 80)).toBe(true);
    expect(out).not.toContain("script end");
  });

  test("events sit in a label column, with details and long values under the text column", () => {
    expect(lines).toContain("  editor          load Attendance: FU 2026 Fall");
    expect(lines).toContain("  success banner  Attendance has been submitted!");
    expect(lines).toContain("  back to Drafts");
    expect(out).toContain("  queue           Shortcut: Attendance Taken\n                  draft: FU\n");
    const url = lines.findIndex((line) => line.startsWith("  url "));
    expect(lines[url]).toHaveLength(80);
    expect(lines[url + 1].startsWith(" ".repeat(18))).toBe(true);
  });

  test("a prompt is a block: a gap, its title, its message as written, the answer from the file, a gap", () => {
    expect(out).toContain(
      [
        "  info banner     Attendance draft loaded.",
        "",
        "  prompt          Outstanding Todos",
        "                  - Order pinnies",
        "",
        "                  Equipment",
        "                  - Pump the discs",
        "                  ↳ OK",
        "",
        `══ Summary ${"═".repeat(69)}`,
        "",
      ].join("\n"),
    );
    expect(out).toContain("                  ↳ Fill In Form · unexcused: Jordan Lee\n\n  url ");
  });

  test("the summary has titled sections, the draft's content in a gutter, and none for empty ones", () => {
    expect(out).toContain("\nDrafts created or changed\n  changed SIM-ATTENDANCE-FU  Attendance: FU 2026 Fall  [tags: bvr/fixture/us]\n    │ # Attendance: FU 2026 Fall\n");
    expect(out).toContain("\nAction log\n  none\n");
  });
});

describe("the starting draft, styled view only", () => {
  const noColor = { NO_COLOR: "1" };
  const startOf = (out: string) => out.slice(0, out.indexOf("\n── "));

  test("a seeded draft is shown as it stands before the run, under a rule like the Summary's", () => {
    const { out } = attendance([], { columns: 80 }, noColor);
    expect(startOf(out).split("\n")).toEqual([
      `══ Starting draft ${"═".repeat(62)}`,
      "  SIM-ATTENDANCE-FU  Attendance: FU 2026 Fall  [tags: bvr/fixture/us]",
      "    │ # Attendance: FU 2026 Fall",
      "    │ [[BVR Coaching]]",
      "    │ _For: 2026-10-14_",
      "    │ - [x] Recorded",
      "    │ - [ ] Submitted",
      "    │ ---",
      "    │",
      "    │ - [x] Here Player (11)",
      "    │ - [ ] Alex Smith (10)",
      "    │ - [ ] Jordan Lee (12)",
      "    │",
      "",
    ]);
  });

  test("a Markdown file is shown as the draft CLI-DRAFT", () => {
    const { out } = drafts(["Add Draft to Pipeline", "--draft", "Library/Tests/fixtures/cp/sim/essay.md"], { columns: 80 }, noColor);
    expect(startOf(out)).toStartWith(`══ Starting draft ${"═".repeat(62)}\n  CLI-DRAFT  Sample Essay Title\n    │ # Sample Essay Title\n`);
  });

  test("with no --draft, one dim line says the action runs on a new blank draft", () => {
    const { out } = drafts(["Record Attendance"], { columns: 80 }, noColor);
    expect(startOf(out)).toBe(`══ Starting draft ${"═".repeat(62)}\n  a new blank draft (no --draft given)\n`);
    expect(drafts(["Record Attendance"], { columns: 80 }).out).toContain("\x1b[2ma new blank draft (no --draft given)\x1b[22m");
  });

  test("plain output has no starting draft", () => {
    expect(attendance([]).out).toStartWith("run: Record Attendance\n");
    expect(attendance(["--plain"], { columns: 80 }).out).toStartWith("run: Record Attendance\n");
  });
});

describe("the styled view, colors on", () => {
  const render = styledRenderer({ color: true, width: 80 });
  const event = (type: string, text: string, unverified = false): SimEvent => ({ type, text, unverified });
  const closed = (output: string) =>
    output.split("\n").every((line) => (line.match(/\x1b\[(1|2|3[1-6])m/g) ?? []).length == (line.match(/\x1b\[(22|39)m/g) ?? []).length);

  test("each kind of event gets the style for what it means", () => {
    expect(render.event(event("message(success)", "Saved"))).toBe("  \x1b[32msuccess banner\x1b[39m  \x1b[32mSaved\x1b[39m\n");
    expect(render.event(event("message(error)", "Broken"))).toContain("\x1b[31mBroken\x1b[39m");
    expect(render.event(event("queue", "Load Practice Plan"))).toContain("\x1b[36mLoad Practice Plan\x1b[39m");
    expect(render.event(event("editor", "pinning on"))).toBe("  \x1b[2meditor        \x1b[22m  \x1b[2mpinning on\x1b[22m\n");
    expect(render.event(event("warning", "cancel after queueing Next"))).toContain("\x1b[33mcancel after queueing Next\x1b[39m");
    expect(render.event(event("write back", "Plan", true))).toContain("\x1b[33mPlan [not verified in Drafts]\x1b[39m");
    const prompt = render.event({ type: "prompt", text: "Pick", detail: { message: "Choose one" } });
    expect(prompt).toContain("\x1b[1m\x1b[35mprompt        \x1b[39m\x1b[22m  \x1b[1mPick\x1b[22m");
    expect(stripAnsi(prompt)).toBe("\n  prompt          Pick\n                  Choose one\n");
  });

  test("every code is closed on the line it opens", () => {
    const { out } = attendance([], { columns: 80 });
    expect(out).toContain(escape);
    expect(closed(out)).toBe(true);
  });
});

describe("choosing the output", () => {
  test("plain output whenever stdout is not a terminal, or with --plain, matches the recording", () => {
    expect(eventsBeforeSummary(attendance([]).out)).toBe(recording);
    expect(eventsBeforeSummary(attendance(["--plain"], { columns: 80 }).out)).toBe(recording);
  });

  test("a terminal gets the styled view, in color unless NO_COLOR is set", () => {
    const sample: SimEvent = { type: "editor", text: "load Plan" };
    expect(chooseRenderer({ plain: false, screen: { columns: 80 }, env: {} }).event(sample)).toContain(escape);
    expect(chooseRenderer({ plain: false, screen: { columns: 80 }, env: { NO_COLOR: "1" } }).event(sample)).toBe("  editor          load Plan\n");
    expect(chooseRenderer({ plain: true, screen: { columns: 80 }, env: {} }).event(sample)).toBe("editor: load Plan\n");
    expect(chooseRenderer({ plain: false, env: {} }).event(sample)).toBe("editor: load Plan\n");
  });
});
