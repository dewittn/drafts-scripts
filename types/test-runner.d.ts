// Globals scripts/test-runner.js gives unit tests. Nothing here exists in Drafts.

/**
 * Parse a plain committed YAML file under Library/Data/ (e.g. "bvr/ui.yaml")
 * the way the build's yaml2json does. Refuses a .yaml rendered from a .yaml.tpl.
 */
declare function loadRepoYAML(path: string): any;

type SimDraftSeed = {
  uuid?: string;
  content?: string;
  tags?: string[];
  createdAt?: Date | number | string;
  isFlagged?: boolean;
  flagType?: number;
  isArchived?: boolean;
  isTrashed?: boolean;
};

type SimAnswer = string | { button?: string; fields?: Record<string, unknown>; cancel?: boolean };

declare class DraftsSimulator {
  constructor(options?: {
    now?: Date | number | string;
    platform?: "iOS";
    files?: Record<string, unknown>;
    drafts?: SimDraftSeed[];
    answers?: Record<string, SimAnswer | SimAnswer[]>;
    actions?: Record<string, { file: string } | { callbackApp: string }>;
    maxRuns?: number;
    workspaces?: string[];
  });
  readonly events: string[];
  readonly entries: { type: string; text: string; detail?: any; unverified?: boolean }[];
  readonly unverified: string[];
  readonly actionLog: string[];
  readonly clipboard: string;
  readonly editor: { uuid?: string; title?: string; pinningEnabled: boolean };
  readonly now: Date;
  addDraft(seed: SimDraftSeed): string;
  findDraft(uuid: string): (Required<SimDraftSeed> & { createdAt: number; modifiedAt: number }) | undefined;
  readFile(path: string): string | undefined;
  run(actionName: string, draftUUID?: string): string[];
}
