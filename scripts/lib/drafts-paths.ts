import { homedir } from "node:os";
import { join, resolve } from "node:path";

export const repoRoot = resolve(import.meta.dir, "..", "..");

export const defaultDraftsDest = join(
  homedir(), "Library", "Mobile Documents", "iCloud~com~agiletortoise~Drafts5", "Documents",
);

export const draftsDest = (): string => process.env.DRAFTS_DEST ?? defaultDraftsDest;

export const bvrDataDir = (dest: string = draftsDest()): string => join(dest, "Library", "Data", "bvr");

export const repoTeamsYaml = join(repoRoot, "Library", "Data", "bvr", "teams.yaml");
