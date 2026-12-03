export type SimEvent = { type: string; text: string; detail?: unknown };

export const readable = ({ type, text }: SimEvent): string => (text == "" ? type : `${type}: ${text}`);

export const oneLine = (text: unknown): string => `${text}`.split("\n").join(" | ");

export class EventLog {
  readonly entries: SimEvent[] = [];

  add(type: string, text: unknown = "", detail?: unknown): void {
    this.entries.push({ type, text: oneLine(text), detail });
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
