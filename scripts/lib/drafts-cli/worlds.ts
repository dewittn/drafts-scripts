import { readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { repoRoot } from "../drafts-paths";
import { actionRegistry, isCallbackAction, type ActionRegistry } from "../simulator/action-registry";
import type { DraftSeed } from "../simulator/draft-store";
import { createFixtureContext } from "../simulator/fixture-context";
import type { AnswerListener, Answers, Terminal } from "../simulator/prompt";
import { evaluateIn, actionsDir } from "../simulator/script-loader";
import { outputNameFor } from "../source-tree";
import type { Replies } from "../simulator/services";
import { Simulation, type SimulationOptions } from "../simulator/simulation";
import type { EventListener } from "../simulator/event-log";

export class DraftsCLIError extends Error {}

export const fixturesDir = join(repoRoot, "Library", "Tests", "fixtures");
const builderFile = /^(\w+)-sim\.ts$/;

export type WorldOverrides = {
  answers?: Answers;
  replies?: Replies;
  drafts?: DraftSeed[];
  actions?: ActionRegistry;
  terminal?: Terminal;
  onEvent?: EventListener;
  onAnswer?: AnswerListener;
};

export const worldNames = (): string[] =>
  readdirSync(fixturesDir)
    .map((file) => builderFile.exec(file)?.[1])
    .filter((name): name is string => name != undefined)
    .sort();

export const builderPath = (world: string) => join(fixturesDir, `${world}-sim.ts`);

function worldSimulation(overrides: WorldOverrides) {
  return class extends Simulation {
    constructor(options: SimulationOptions = {}) {
      super({
        ...options,
        answers: overrides.answers ?? {},
        replies: overrides.replies ?? options.replies,
        drafts: [...(options.drafts ?? []), ...(overrides.drafts ?? [])],
        actions: { ...options.actions, ...overrides.actions },
        terminal: overrides.terminal,
        onEvent: overrides.onEvent,
        onAnswer: overrides.onAnswer,
      });
    }
  };
}

export function loadWorld(world: string, overrides: WorldOverrides = {}): Simulation {
  if (!worldNames().includes(world)) {
    throw new DraftsCLIError(`There is no world "${world}". Worlds: ${worldNames().join(", ")}.`);
  }
  const { context, runFile } = createFixtureContext({ DraftsSimulator: worldSimulation(overrides) });
  runFile(builderPath(world));
  return evaluateIn<() => Simulation>(context, `${world}Simulation`)();
}

export type ResolvedAction = { name: string; area?: string; actions: ActionRegistry };

const areaOf = (file: string) => (file.includes("/") ? file.split("/")[0] : undefined);

export function resolveAction(action: string, cwd: string, exists: (path: string) => boolean): ResolvedAction {
  const registered = actionRegistry[action];
  if (registered != undefined) {
    return { name: action, area: isCallbackAction(registered) ? undefined : areaOf(registered.file), actions: {} };
  }
  const path = resolve(cwd, action);
  if (!exists(path)) {
    throw new DraftsCLIError(`"${action}" is neither a Drafts action in the simulator's registry nor an action file. See bun run drafts --list.`);
  }
  const file = relative(actionsDir, path);
  if (file.startsWith("..")) throw new DraftsCLIError(`${action} is not under src/Actions/.`);
  const name = outputNameFor(file.split(sep).join("/"));
  return { name, area: areaOf(name), actions: { [name]: { file: name } } };
}

export function chooseWorld({ name, area }: ResolvedAction, requested?: string): string {
  if (requested != undefined) return requested;
  if (area != undefined && worldNames().includes(area)) return area;
  const why = area == undefined ? `"${name}" has no area folder` : `there is no world for the area "${area}"`;
  throw new DraftsCLIError(`Pick a world with --world, since ${why}. Worlds: ${worldNames().join(", ")}.`);
}
