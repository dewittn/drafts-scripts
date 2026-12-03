import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Simulation, type SimulationOptions } from "./simulation";

export function scratchActions() {
  const dir = mkdtempSync(join(tmpdir(), "drafts-sim-"));

  const action = (name: string, source: string) => {
    const file = join(dir, `${name.replace(/\W+/g, "-")}.js`);
    writeFileSync(file, source);
    return { [name]: { file } };
  };

  const simulate = (actions: SimulationOptions["actions"], options: SimulationOptions = {}) =>
    new Simulation({ now: new Date(2026, 9, 14, 15, 0), ...options, actions });

  const cleanUp = () => rmSync(dir, { recursive: true, force: true });

  return { dir, action, simulate, cleanUp };
}
