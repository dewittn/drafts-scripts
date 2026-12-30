// Globals scripts/lib/simulator/library-test.ts gives the tests in Library/Tests. Nothing here exists in Drafts.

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

type SimReplies = {
  http?: { method?: string; url?: string; pattern?: string; status?: number; body?: unknown; error?: string; repeat?: boolean }[];
  callbacks?: {
    url?: string;
    pattern?: string;
    status?: "success" | "cancel" | "error";
    response?: Record<string, unknown>;
    repeat?: boolean;
  }[];
  mail?: { to?: string; status: "sent" | "savedAsDraft" | "mailUnavailable" | "userCancelled" | "invalid" | "serviceError" | "unknownError"; repeat?: boolean }[];
  messages?: { to?: string; status: "sent" | "messagesUnavailable" | "userCancelled" | "unknownError"; repeat?: boolean }[];
};

type SimCalendarEvent = { title: string; notes?: string; location?: string; startDate: string; endDate: string; isAllDay?: boolean };

declare class DraftsSimulator {
  constructor(options?: {
    now?: Date | number | string;
    platform?: "iOS";
    files?: Record<string, unknown>;
    drafts?: SimDraftSeed[];
    answers?: Record<string, SimAnswer | SimAnswer[]>;
    actions?: Record<string, { file: string } | { callbackApp: string } | null>;
    actionGroups?: Record<string, string[]>;
    clipboard?: string;
    maxRuns?: number;
    workspaces?: string[];
    replies?: SimReplies;
    credentials?: Record<string, Record<string, string>>;
    calendars?: Record<string, SimCalendarEvent[]>;
  });
  readonly events: string[];
  readonly transcript: string[];
  readonly entries: { type: string; text: string; detail?: any; unverified?: boolean }[];
  readonly unverified: string[];
  readonly actionLog: string[];
  readonly clipboard: string;
  readonly editor: { uuid?: string; title?: string; pinningEnabled: boolean };
  readonly workspace: string;
  readonly now: Date;
  addDraft(seed: SimDraftSeed): string;
  findDraft(uuid: string): (Required<SimDraftSeed> & { createdAt: number; modifiedAt: number }) | undefined;
  readFile(path: string): string | undefined;
  run(actionName: string, draftUUID?: string): string[];
}

/**
 * Compare a simulator run's transcript with Library/Tests/flows/<name>.events.
 * Under "bun run test:record" it writes the recording instead.
 */
declare function assertRecordedFlow(test: TestAssertions, name: string, sim: DraftsSimulator): void;
