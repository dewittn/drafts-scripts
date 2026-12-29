import { join } from "node:path";

export type CheckError = { file?: string; line: number; column: number; code: number; messageLines: string[] };
export type CheckResult = { errors: CheckError[]; stoppedEarly: boolean };

const errorLine = /^(?:(.+?)\((\d+),(\d+)\): )?error TS(\d+): (.*)$/;

export function parseCheckErrors(output: string): CheckError[] {
  const errors: CheckError[] = [];
  for (const text of output.split("\n").filter((line) => line.trim() != "")) {
    const match = text.match(errorLine);
    if (match) {
      const [, file, line, column, code, message] = match;
      errors.push({ file, line: Number(line ?? 0), column: Number(column ?? 0), code: Number(code), messageLines: [message] });
      continue;
    }
    const current = errors.at(-1);
    if (current == undefined || !text.startsWith("  ")) throw new Error(`bun check printed a line this script cannot read: ${text}`);
    current.messageLines.push(text);
  }
  return errors;
}

export const fullMessage = ({ messageLines }: CheckError) => messageLines.join(" ");

const depthOf = (line: string) => line.length - line.trimStart().length;

export function shortMessage({ messageLines }: CheckError): string {
  const [first, ...rest] = messageLines;
  const firstShallower = rest.findIndex((line, index) => index > 0 && depthOf(line) <= depthOf(rest[index - 1]));
  const cause = (firstShallower == -1 ? rest : rest.slice(0, firstShallower)).at(-1);
  return cause == undefined ? first : `${first} ${cause.trim()}`;
}

export async function runBunCheck(folder: string, project: string, threads?: number): Promise<CheckResult> {
  const threadFlags = threads == undefined ? [] : [`--threads=${threads}`];
  const check = Bun.spawn(
    [process.execPath, "check", "--no-script", "--no-pretty", "--all", ...threadFlags, "-p", project],
    { cwd: folder, stdout: "pipe", stderr: "pipe" },
  );
  const [output, notes, exitCode] = await Promise.all([
    new Response(check.stdout).text(),
    new Response(check.stderr).text(),
    check.exited,
  ]);

  const errors = parseCheckErrors(output).map((error) => ({ ...error, file: error.file && join(folder, error.file) }));
  if ((exitCode == 0) != (errors.length == 0)) {
    throw new Error(`bun check of ${project} exited with ${exitCode} and reported ${errors.length} errors:\n${output}${notes}`);
  }
  return { errors, stoppedEarly: notes.includes("Stopped before type checking") };
}
