import type { DraftSeed } from "../simulator/draft-store";
import { eventsSoFarHeading, type Simulation } from "../simulator/simulation";
import { chooseRenderer, type Renderer, type Screen } from "./render";
import { renderList, usage } from "./report";
import { type TerminalIO, terminalAnswerer } from "./terminal";
import { chooseWorld, DraftsCLIError, loadWorld, resolveAction, type WorldOverrides } from "./worlds";

export type CLIIO = {
  cwd: string;
  write: (text: string) => void;
  writeError: (text: string) => void;
  exists: (path: string) => boolean;
  readFile: (path: string) => string;
  terminal?: TerminalIO;
  screen?: Screen;
  env?: Record<string, string | undefined>;
};

type ValueOption = "draft" | "answers" | "replies" | "world";
type CLIOptions = Partial<Record<ValueOption, string>> & { action?: string; list: boolean; help: boolean; plain: boolean };

const valueOptions: ValueOption[] = ["draft", "answers", "replies", "world"];
const switches = ["--list", "--help", "--plain"];

function valueOption(arg: string): ValueOption | undefined {
  const option = valueOptions.find((name) => arg == `--${name}`);
  if (option != undefined || !arg.startsWith("--") || switches.includes(arg)) return option;
  throw new DraftsCLIError(`Unknown option ${arg}.\n\n${usage}`);
}

export function parseArgs(args: string[]): CLIOptions {
  const options: CLIOptions = { list: args.includes("--list"), help: args.includes("--help"), plain: args.includes("--plain") };
  const positional: string[] = [];
  for (let index = 0; index < args.length; index++) {
    const option = valueOption(args[index]);
    if (option == undefined) {
      if (!args[index].startsWith("--")) positional.push(args[index]);
      continue;
    }
    const value = args[++index];
    if (value == undefined || value.startsWith("--")) throw new DraftsCLIError(`--${option} needs a value.\n\n${usage}`);
    options[option] = value;
  }
  if (positional.length > 1) throw new DraftsCLIError(`Give one action, not ${positional.length}. Quote a name with spaces.\n\n${usage}`);
  return { ...options, action: positional[0] };
}

function readJSON<T>(io: CLIIO, path: string | undefined, flag: string): T | undefined {
  if (path == undefined) return undefined;
  if (!io.exists(path)) throw new DraftsCLIError(`${flag} ${path}: no such file.`);
  try {
    return JSON.parse(io.readFile(path)) as T;
  } catch (error) {
    throw new DraftsCLIError(`${flag} ${path} is not valid JSON: ${(error as Error).message}`);
  }
}

export const seededDraftUUID = "CLI-DRAFT";

function draftSeeds(io: CLIIO, draft?: string): DraftSeed[] {
  if (draft == undefined || !io.exists(draft)) return [];
  return [{ uuid: seededDraftUUID, content: io.readFile(draft) }];
}

function targetUUID(io: CLIIO, sim: Simulation, draft?: string): string | undefined {
  if (draft == undefined) return undefined;
  if (io.exists(draft)) return seededDraftUUID;
  if (sim.findDraft(draft) != undefined) return draft;
  const seeded = sim.drafts.map((each) => each.uuid).join(", ");
  throw new DraftsCLIError(`--draft ${draft} is neither a file nor a draft this world seeds (${seeded}). See bun run drafts --list.`);
}

const failureMessage = (error: Error) => error.message.split(eventsSoFarHeading)[0];

function runAction(io: CLIIO, options: CLIOptions & { action: string }): number {
  const action = resolveAction(options.action, io.cwd, io.exists);
  const renderer: Renderer = chooseRenderer({ plain: options.plain, screen: io.screen, env: io.env ?? {} });
  const overrides: WorldOverrides = {
    answers: readJSON(io, options.answers, "--answers"),
    replies: readJSON(io, options.replies, "--replies"),
    drafts: draftSeeds(io, options.draft),
    actions: action.actions,
    terminal: io.terminal == undefined ? undefined : terminalAnswerer(io.terminal, renderer.look),
    onEvent: (event) => io.write(renderer.event(event)),
    onAnswer: (prompt, answer, typed) => io.write(renderer.answer(prompt, answer, typed)),
  };
  const sim = loadWorld(chooseWorld(action, options.world), overrides);
  const target = targetUUID(io, sim, options.draft);
  const before = sim.drafts;
  io.write(renderer.start(target == undefined ? undefined : sim.findDraft(target)));

  try {
    sim.run(action.name, target);
  } catch (error) {
    io.writeError(renderer.failure(failureMessage(error as Error)));
    io.write(renderer.summary(before, sim));
    return 1;
  }
  io.write(renderer.summary(before, sim));
  return 0;
}

function print(io: CLIIO, text: string): number {
  io.write(`${text}\n`);
  return 0;
}

export function runDrafts(args: string[], io: CLIIO): number {
  try {
    const options = parseArgs(args);
    if (options.help) return print(io, usage);
    if (options.list) return print(io, renderList());
    if (options.action == undefined) throw new DraftsCLIError(usage);
    return runAction(io, { ...options, action: options.action });
  } catch (error) {
    if (!(error instanceof DraftsCLIError)) throw error;
    io.writeError(`${error.message}\n`);
    return 1;
  }
}
