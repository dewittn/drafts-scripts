import { afterAll, describe, expect, test } from "bun:test";
import { Clock, readsBeforeWaiting } from "./clock";
import { scratchActions } from "./test-kit";

const { action, simulate, cleanUp } = scratchActions();
afterAll(cleanUp);

const start = new Date(2026, 9, 14, 15, 0).getTime();

const readTimes = (clock: Clock, count: number) => Array.from({ length: count }, () => clock.readByScript());

describe("Clock", () => {
  test("reads stand still until the script has read it many times in a row", () => {
    const clock = new Clock(start);
    expect(new Set(readTimes(clock, readsBeforeWaiting))).toEqual(new Set([start]));
    expect(readTimes(clock, 3)).toEqual([start + 1, start + 2, start + 3]);
    expect(clock.finishWait()).toBe(3);
  });

  test("finishing a wait starts the count again and reports nothing more", () => {
    const clock = new Clock(start);
    readTimes(clock, readsBeforeWaiting + 5);
    clock.finishWait();
    expect(clock.finishWait()).toBe(0);
    expect(new Set(readTimes(clock, readsBeforeWaiting))).toEqual(new Set([start + 5]));
  });

  test("advancing for a callback is not a wait", () => {
    const clock = new Clock(start);
    clock.advance(2);
    expect(clock.now).toBe(start + 2000);
    expect(clock.finishWait()).toBe(0);
  });
});

describe("a script that waits", () => {
  test("DraftsRuntime.sleep() returns, moves the clock by the time slept, and logs where it waited", () => {
    const sim = simulate(action("Wait", `
      require("shared/libraries/DraftsRuntime.js");
      const before = Date.now();
      app.displayInfoMessage("before");
      DraftsRuntime.sleep(1);
      app.displayInfoMessage("after");
      app.displayInfoMessage("waited " + (Date.now() - before));
      DraftsRuntime.sleep(2);
    `));
    sim.run("Wait");
    expect(sim.events).toEqual([
      "run: Wait",
      "message(info): before",
      "sleep: 1s",
      "message(info): after",
      "message(info): waited 1000",
      "sleep: 2s",
      "script end: Wait",
    ]);
    expect(sim.now.getTime() - start).toBe(3000);
  });

  test("ordinary date reads, even many between two events, do not move the clock", () => {
    const sim = simulate(action("Dates", `
      const reads = (count) => Array.from({ length: count }, () => new Date().getTime());
      const first = reads(${readsBeforeWaiting});
      app.displayInfoMessage(new Set(first).size + " " + (first[0] - ${start}));
      const second = reads(${readsBeforeWaiting - 1});
      app.displayInfoMessage(new Set(second).size + " " + (second[0] - ${start}) + " " + (Date.now() - ${start}));
    `));
    sim.run("Dates");
    expect(sim.events).toEqual(["run: Dates", "message(info): 1 0", "message(info): 1 0 0", "script end: Dates"]);
    expect(sim.now.getTime()).toBe(start);
  });
});
