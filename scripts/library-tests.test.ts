import { test } from "bun:test";
import { join } from "node:path";
import { libraryTestFiles, libraryTestsDir, runLibraryTest } from "./lib/simulator/library-test";

const record = process.env.RECORD_FLOWS == "1";

for (const file of libraryTestFiles()) {
  test(file, () => runLibraryTest(join(libraryTestsDir, file), { record }));
}
