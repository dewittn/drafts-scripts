export type SimEvent = { type: string; text: string; detail?: unknown; unverified?: boolean };

export const notVerifiedMarker = "[not verified in Drafts]";

const withMarker = ({ text, unverified }: SimEvent) => (unverified ? `${text} ${notVerifiedMarker}`.trim() : text);

export const readable = (event: SimEvent): string => {
  const text = withMarker(event);
  return text == "" ? event.type : `${event.type}: ${text}`;
};

export const oneLine = (text: unknown): string => `${text}`.split("\n").join(" | ");

export type EventListener = (event: SimEvent) => void;

export class EventLog {
  readonly entries: SimEvent[] = [];
  #listener: EventListener;
  #beforeEach: () => void = () => {};

  constructor(listener: EventListener = () => {}) {
    this.#listener = listener;
  }

  beforeEachEvent(hook: () => void): void {
    this.#beforeEach = hook;
  }

  add(type: string, text: unknown = "", detail?: unknown): void {
    this.#record({ type, text: oneLine(text), detail });
  }

  addUnverified(type: string, text: unknown = "", detail?: unknown): void {
    this.#record({ type, text: oneLine(text), detail, unverified: true });
  }

  #record(event: SimEvent): void {
    this.#beforeEach();
    this.entries.push(event);
    this.#listener(event);
  }

  get unverified(): string[] {
    return this.entries.filter((entry) => entry.unverified).map(readable);
  }

  get lines(): string[] {
    return this.entries.map(readable);
  }
}

export class Failures {
  readonly recorded: Error[] = [];

  record(message: string): Error {
    const error = new Error(message);
    this.recorded.push(error);
    return error;
  }

  get first(): Error | undefined {
    return this.recorded[0];
  }
}

const passThrough = new Set(["then", "toJSON", "constructor", "asymmetricMatch", "nodeType", "$$typeof"]);

export function strict<T extends object>(name: string, target: T, failures: Failures): T {
  return new Proxy(target, {
    get(object, property, receiver) {
      const known = typeof property == "symbol" || passThrough.has(property) || property in object;
      if (known) return Reflect.get(object, property, receiver);
      throw failures.record(
        `${name}.${property} is not simulated. Add it to the simulator (scripts/lib/simulator/) if the code needs it.`,
      );
    },
  });
}
