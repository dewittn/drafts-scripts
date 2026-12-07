import type { Clock } from "./clock";
import { type EventLog, type Failures, strict } from "./event-log";
import { processTemplate } from "./template-tags";

export type DraftState = {
  uuid: string;
  content: string;
  tags: string[];
  createdAt: number;
  modifiedAt: number;
  isFlagged: boolean;
  flagType: number;
  isArchived: boolean;
  isTrashed: boolean;
  templateTags: Record<string, string>;
};

export type DraftSeed = Partial<Omit<DraftState, "createdAt" | "modifiedAt">> & { createdAt?: unknown };

export const seededDraftAge = 24 * 60 * 60 * 1000;

export const copyState = (state: DraftState): DraftState => ({
  ...state,
  tags: [...state.tags],
  templateTags: { ...state.templateTags },
});

const persistedFields = ({ content, tags, isFlagged, flagType, isArchived, isTrashed }: DraftState) =>
  JSON.stringify({ content, tags, isFlagged, flagType, isArchived, isTrashed });

export const sameDraft = (a: DraftState, b: DraftState): boolean => persistedFields(a) == persistedFields(b);

export const sameExceptContent = (a: DraftState, b: DraftState): boolean => sameDraft({ ...a, content: b.content }, b);

export const titleOf = (content: string): string => content.split("\n")[0].replace(/^#+\s*/, "").trim();

export class DraftStore {
  #records = new Map<string, DraftState>();
  #created = 0;
  #clock: Clock;

  constructor(clock: Clock) {
    this.#clock = clock;
  }

  blank(): DraftState {
    this.#created++;
    return {
      uuid: `SIM-DRAFT-${this.#created}`,
      content: "",
      tags: [],
      createdAt: this.#clock.now,
      modifiedAt: this.#clock.now,
      isFlagged: false,
      flagType: 0,
      isArchived: false,
      isTrashed: false,
      templateTags: {},
    };
  }

  seed(seed: DraftSeed): string {
    const createdAt = seed.createdAt == undefined ? this.#clock.now - seededDraftAge : new Date(seed.createdAt as number).getTime();
    const state = { ...this.blank(), ...seed, createdAt, modifiedAt: createdAt } as DraftState;
    if (state.isTrashed) state.isArchived = false;
    this.save(state);
    return state.uuid;
  }

  all(): DraftState[] {
    return [...this.#records.values()].map(copyState);
  }

  has(uuid: string): boolean {
    return this.#records.has(uuid);
  }

  get(uuid: string): DraftState | undefined {
    const record = this.#records.get(uuid);
    return record == undefined ? undefined : copyState(record);
  }

  save(state: DraftState): void {
    this.#records.set(state.uuid, copyState(state));
  }
}

export const stateKey: unique symbol = Symbol("draft state");
export const savedKey: unique symbol = Symbol("draft state at the last update()");

export type DraftDeps = { store: DraftStore; log: EventLog; actionLog: string[]; clock: Clock; failures: Failures };

export type DraftObject = { [stateKey]: DraftState; [savedKey]: DraftState; uuid: string; displayTitle: string };

export const hasUnsavedChanges = (target: DraftObject): boolean => !sameDraft(target[stateKey], target[savedKey]);

export function makeDraftClass({ store, log, actionLog, clock, failures }: DraftDeps) {
  class Draft {
    [stateKey]: DraftState;
    [savedKey]: DraftState;

    constructor(state?: DraftState) {
      this[stateKey] = state == undefined ? store.blank() : copyState(state);
      this[savedKey] = copyState(this[stateKey]);
      return strict("draft", this, failures);
    }

    static create(): Draft {
      return new Draft();
    }

    static find(uuid: string): Draft | undefined {
      const state = store.get(uuid);
      return state == undefined ? undefined : new Draft(state);
    }

    get uuid(): string {
      return this[stateKey].uuid;
    }

    get permalink(): string {
      return `drafts://open?uuid=${this.uuid}`;
    }

    get content(): string {
      return this[stateKey].content;
    }

    set content(text: string) {
      this[stateKey].content = `${text}`;
    }

    get title(): string {
      return titleOf(this.content);
    }

    get displayTitle(): string {
      return this.title;
    }

    append(text: string, separator = "\n"): void {
      this.content = `${this.content}${separator}${text}`;
    }

    get selectionStart(): number {
      return 0;
    }

    get selectionLength(): number {
      return 0;
    }

    get lines(): string[] {
      return this.content.split("\n");
    }

    get tags(): string[] {
      return [...this[stateKey].tags];
    }

    addTag(tag: string): void {
      if (!this.hasTag(tag)) this[stateKey].tags.push(tag);
    }

    removeTag(tag: string): void {
      this[stateKey].tags = this[stateKey].tags.filter((existing) => existing != tag);
    }

    hasTag(tag: string): boolean {
      return this[stateKey].tags.includes(tag);
    }

    get createdAt(): Date {
      return new Date(this[stateKey].createdAt);
    }

    get modifiedAt(): Date {
      return new Date(this[stateKey].modifiedAt);
    }

    get isFlagged(): boolean {
      return this[stateKey].isFlagged;
    }

    set isFlagged(value: boolean) {
      this[stateKey].isFlagged = value;
    }

    get flagType(): number {
      return this[stateKey].flagType;
    }

    set flagType(value: number) {
      this[stateKey].flagType = value;
      this[stateKey].isFlagged = true;
    }

    get isArchived(): boolean {
      return this[stateKey].isArchived;
    }

    set isArchived(value: boolean) {
      this[stateKey].isArchived = value;
      if (value) this[stateKey].isTrashed = false;
    }

    get isTrashed(): boolean {
      return this[stateKey].isTrashed;
    }

    set isTrashed(value: boolean) {
      this[stateKey].isTrashed = value;
      if (value || this[savedKey].isTrashed) this[stateKey].isArchived = false;
    }

    setTemplateTag(name: unknown, value: unknown): void {
      if (typeof name != "string" || typeof value != "string") {
        actionLog.push("Invalid tag name and value strings");
        return;
      }
      this[stateKey].templateTags[name] = value;
    }

    getTemplateTag(name: string): string | undefined {
      return this[stateKey].templateTags[name];
    }

    processTemplate(template: string): string {
      return processTemplate(template, this[stateKey].templateTags, { log, failures, now: () => clock.date() });
    }

    update(): void {
      this[stateKey].modifiedAt = clock.now;
      store.save(this[stateKey]);
      this[savedKey] = copyState(this[stateKey]);
      log.add("draft", `update ${this.displayTitle}`);
    }
  }

  return Draft;
}
