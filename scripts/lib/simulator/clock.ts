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
