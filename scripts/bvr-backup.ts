#!/usr/bin/env bun
import { bvrDataDir } from "./lib/drafts-paths";
import { backupBvrData } from "./lib/bvr-backup";

const sourceDir = bvrDataDir();

try {
  const { folder, files } = await backupBvrData(sourceDir);
  if (folder == undefined) {
    console.error(`Nothing to back up: no .json files under ${sourceDir}`);
    process.exit(1);
  }
  console.log(`Backed up ${files.length} files from ${sourceDir}`);
  console.log(folder);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
