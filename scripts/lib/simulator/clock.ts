import type vm from "node:vm";
import { evaluateIn } from "./script-loader";

export const callbackSeconds = 2;

export class Clock {
  #now: number;

  constructor(start: unknown = Date.now()) {
    this.#now = new Date(start as number).getTime();
    if (Number.isNaN(this.#now)) throw new Error(`The simulation clock cannot start at ${start}`);
  }

  get now(): number {
    return this.#now;
  }

  date(): Date {
    return new Date(this.#now);
  }

  advance(seconds: number): void {
    this.#now += seconds * 1000;
  }
}

const clockDateSource = `(readClock) => {
  const SystemDate = Date;
  globalThis.Date = class Date extends SystemDate {
    constructor(...args) {
      if (args.length == 0) super(readClock());
      else super(...args);
    }

    static now() {
      return readClock();
    }
  };
}`;

export function installClock(context: vm.Context, clock: Clock): void {
  const install = evaluateIn<(readClock: () => number) => void>(context, clockDateSource);
  install(() => clock.now);
}

const dateParts: Record<string, (date: Date, amount: number) => void> = {
  year: (date, amount) => date.setFullYear(date.getFullYear() + amount),
  month: (date, amount) => date.setMonth(date.getMonth() + amount),
  day: (date, amount) => date.setDate(date.getDate() + amount),
  hour: (date, amount) => date.setHours(date.getHours() + amount),
  minute: (date, amount) => date.setMinutes(date.getMinutes() + amount),
  second: (date, amount) => date.setSeconds(date.getSeconds() + amount),
};

const adjustmentPattern = /([+-]\d+)\s*(year|month|day|hour|minute|second)s?/g;

export function adjustDate(date: Date, expression: string, fail: (message: string) => Error): Date {
  const adjusted = new Date(date.getTime());
  const adjustments = [...`${expression}`.matchAll(adjustmentPattern)];
  if (adjustments.length == 0) throw fail(`adjustDate() cannot read "${expression}". Use "(+|-)(integer) (unit)", such as "-12 hours".`);
  adjustments.forEach(([, amount, unit]) => dateParts[unit](adjusted, Number(amount)));
  return adjusted;
}
