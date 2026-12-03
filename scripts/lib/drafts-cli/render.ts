import type { DraftState } from "../simulator/draft-store";
import type { SimEvent } from "../simulator/event-log";
import type { AnswerDetail, ShownPrompt } from "../simulator/prompt";
import type { Simulation } from "../simulator/simulation";
import { transcript } from "../simulator/transcript";
import { renderSummary } from "./report";
import { styledRenderer } from "./styled";
import { plainLook, type QuestionLook } from "./terminal";

export type Renderer = {
  start: (draft?: DraftState) => string;
  event: (event: SimEvent) => string;
  answer: (prompt: ShownPrompt, answer: AnswerDetail, typed: boolean) => string;
  summary: (before: DraftState[], sim: Simulation) => string;
  failure: (message: string) => string;
  look: QuestionLook;
};

export const plainRenderer = (): Renderer => ({
  start: () => "",
  event: (event) => `${transcript([event]).join("\n")}\n`,
  answer: () => "",
  summary: (before, sim) => `${renderSummary(before, sim)}\n`,
  failure: (message) => `\nThe run failed: ${message}\n`,
  look: plainLook,
});

export type Screen = { columns?: number };

const maxWidth = 80;

export function chooseRenderer({ plain, screen, env }: { plain: boolean; screen?: Screen; env: Record<string, string | undefined> }): Renderer {
  if (plain || screen == undefined) return plainRenderer();
  const width = Math.min(screen.columns || maxWidth, maxWidth);
  return styledRenderer({ color: !env.NO_COLOR, width });
}
