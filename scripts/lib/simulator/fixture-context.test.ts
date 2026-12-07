import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import yaml from "js-yaml";
import { repoRoot } from "../drafts-paths";
import { createFixtureContext, settingsFromSources } from "./fixture-context";

describe("the test runner's FileManager", () => {
  const { context } = createFixtureContext({});
  const readJSON = (path: string) => vm.runInContext(`FileManager.createCloud().readJSON(${JSON.stringify(path)})`, context);

  test("serves the error draft settings from the tracked YAML, never from a rendered file", () => {
    const tracked = yaml.load(readFileSync(join(repoRoot, settingsFromSources["/Library/Data/error-draft.json"]), "utf8"));
    expect(JSON.stringify(readJSON("/Library/Data/error-draft.json"))).toBe(JSON.stringify(tracked));
  });

  test("reads any other path from the repo as before", () => {
    expect(readJSON("/Library/Tests/fixtures/nr/sim/nr-settings.json")).toBeDefined();
  });
});
