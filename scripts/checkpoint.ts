#!/usr/bin/env bun
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const DAY_MS = 24 * 60 * 60 * 1000;

const docsOnlyPaths = ["docs/", ".claude/", "types/"];
const isRuntimeFile = (file: string) =>
  !docsOnlyPaths.some((prefix) => file.startsWith(prefix)) && !(file.endsWith(".md") && !file.includes("/"));

const reachesDrafts = (file: string) =>
  file.startsWith("src/") || (file.startsWith("Library/") && !file.startsWith("Library/Tests/"));

const isFix = (commit: Commit) => /🐛|🚑/u.test(commit.subject);

type Commit = { sha: string; full: string; date: Date; subject: string; files: string[] };

const args = process.argv.slice(2);
const daysFlag = args.indexOf("--days");
const soakDays = daysFlag == -1 ? 3 : Number(args[daysFlag + 1]);
const soakMs = soakDays * DAY_MS;
const positional = args.filter((arg, i) => !arg.startsWith("--") && (daysFlag == -1 || i != daysFlag + 1));
const [task = "report", pickedSha] = positional;

async function git(...gitArgs: string[]): Promise<string> {
  const proc = Bun.spawn(["git", ...gitArgs], { cwd: root, stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code != 0) throw new Error(`git ${gitArgs[0]} exited with code ${code}\n${stderr.trim()}`);
  return stdout;
}

async function loadCommits(): Promise<Commit[]> {
  const log = await git(
    "log", "--first-parent", "--diff-merges=first-parent", "--reverse", "--name-only",
    "--format=%x1e%h%x1f%H%x1f%cI%x1f%s", "main..dev",
  );
  return log.split("\x1e").slice(1).map((record) => {
    const [header, ...files] = record.trim().split("\n");
    const [sha, full, date, subject] = header.split("\x1f");
    return { sha, full, date: new Date(date), subject, files: files.filter((file) => file.trim() != "") };
  });
}

function settledAsOf(commits: Commit[], now: number): boolean[] {
  const settled: boolean[] = [];
  for (let i = commits.length - 1; i >= 0; i--) settled[i] = holdUp(commits, settled, i, now) == undefined;
  return settled;
}

function holdUp(commits: Commit[], settled: boolean[], i: number, now: number) {
  const commit = commits[i];
  const files = commit.files.filter(isRuntimeFile);
  if (files.length == 0) return undefined;
  if (now - commit.date.getTime() < soakMs) return { tooNew: true } as const;

  const fixable = commit.files.filter(reachesDrafts);
  for (let j = i + 1; j < commits.length; j++) {
    const later = commits[j];
    if (later.date.getTime() - commit.date.getTime() >= soakMs) break;
    if (!isFix(later)) continue;
    const shared = fixable.find((file) => later.files.includes(file));
    if (shared && !settled[j]) return { tooNew: false, by: j, file: shared } as const;
  }
  return undefined;
}

const settledCount = (settled: boolean[]) => {
  const firstUnsettled = settled.indexOf(false);
  return firstUnsettled == -1 ? settled.length : firstUnsettled;
};

function nextSettle(commits: Commit[], now: number, current: number) {
  const times = commits.map((commit) => commit.date.getTime() + soakMs).filter((time) => time > now).sort();
  for (const time of times) {
    const count = settledCount(settledAsOf(commits, time));
    if (count > current) return { time, count };
  }
  return undefined;
}

async function nextTag(now: Date): Promise<string> {
  const month = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}`;
  const tags = (await git("tag", "--list", `${month}.*`)).split("\n").filter(Boolean);
  const last = Math.max(0, ...tags.map((tag) => Number(tag.split(".")[2]) || 0));
  return `${month}.${String(last + 1).padStart(3, "0")}`;
}

const describe = (commit: Commit) => `${commit.sha} ${commit.date.toISOString().slice(0, 10)} ${commit.subject}`;
const formatDate = (time: number) => new Date(time).toISOString().slice(0, 10);

function explainHold(commits: Commit[], settled: boolean[], start: number, now: number): string[] {
  const lines = [`Held back at ${describe(commits[start])}`];
  let i = start;
  for (let hold = holdUp(commits, settled, i, now); hold && !hold.tooNew; hold = holdUp(commits, settled, i, now)) {
    lines.push(`  waits on ${describe(commits[hold.by])}  (both change ${hold.file})`);
    i = hold.by;
  }
  lines.push(`  which is less than ${soakDays} days old`);
  return lines;
}

async function report() {
  const commits = await loadCommits();
  if (commits.length == 0) return console.log("main is up to date with dev.");

  const now = Date.now();
  const settled = settledAsOf(commits, now);
  const count = settledCount(settled);
  console.log(`main is ${commits.length} commits behind dev (${soakDays}-day settle rule).`);

  if (count == 0) {
    console.log("Nothing has settled yet.");
  } else {
    console.log(`\n${count} commit${count == 1 ? " has" : "s have"} settled and can move to main:`);
    commits.slice(0, count).forEach((commit) => console.log(`  ${describe(commit)}`));
    console.log(`\nCheckpoint: bun run checkpoint promote   (tag ${await nextTag(new Date(now))})`);
  }

  if (count < commits.length) {
    console.log("");
    explainHold(commits, settled, count, now).forEach((line) => console.log(line));
    const next = nextSettle(commits, now, count);
    if (next) console.log(`If nothing else changes, ${next.count} will have settled by ${formatDate(next.time)}.`);
  }
}

async function promote() {
  const commits = await loadCommits();
  const now = Date.now();
  const settled = settledAsOf(commits, now);
  const count = settledCount(settled);

  const target = pickedSha
    ? commits.findIndex((commit) => commit.full.startsWith(pickedSha) || commit.sha.startsWith(pickedSha))
    : count - 1;
  if (pickedSha && target == -1) throw new Error(`${pickedSha} is not on dev's line of history after main`);
  if (target < 0) throw new Error("Nothing has settled yet, so there is nothing to promote");
  if (target >= count) console.log(`Warning: ${commits[target].sha} has not settled; promoting it because it was picked by hand.`);

  const commit = commits[target];
  const tag = await nextTag(new Date(now));
  const included = commits.slice(0, target + 1);
  const message = [`Checkpoint ${tag}`, "", ...included.map((item) => `- ${item.subject}`)].join("\n");

  await git("push", "origin", `${commit.full}:refs/heads/main`);
  await git("fetch", "origin", "main:main");
  await git("tag", "-a", tag, commit.full, "-m", message);
  await git("push", "origin", tag);

  console.log(`main moved forward ${included.length} commits to ${describe(commit)}`);
  console.log(`Tagged ${tag}`);
}

const tasks: Record<string, () => Promise<unknown>> = { report, promote };
const run = tasks[task];
if (!run || Number.isNaN(soakDays)) {
  console.error(`Usage: bun scripts/checkpoint.ts [promote [<sha>]] [--days N]`);
  process.exit(1);
}

try {
  await run();
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
