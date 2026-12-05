require("../Tests/fixtures/assertions.js");
require("modules/cp/filesystems/CloudFS.js");

const test = new TestAssertions("Settings");

const fixtureFor = {
  "/Library/Data/cp/settings.json": "/Library/Tests/fixtures/cp/sim/settings.json",
  "/Library/Data/cp/tables.json": "/Library/Tests/fixtures/cp/sim/tables.json",
};
const repoFiles = FileManager.createCloud();
/** @type {any} */ (globalThis).FileManager = {
  createCloud: () => ({ readJSON: (path) => repoFiles.readJSON(fixtureFor[path]) }),
};

test.section("Whole file");

const settings = /** @type {CPSettingsFile} */ (new Settings("cp/settings.json"));
test.assertNotNullish(settings.defaultTag, "keys are readable as properties");
test.assertEqual(settings.load("defaultTag"), settings.defaultTag, "load(key) returns the same value as the property");
test.assertEqual(settings.load("statuses"), settings.statuses, "load(key) returns nested sections by reference");
test.assertThrows(() => settings.load("noSuchKey"), "load(key) throws on a missing key", '"noSuchKey" not found in cp/settings.json');
test.assertThrows(() => settings.load("ui"), "load(key) ignores getters on the class", '"ui" not found');

test.section("Section");

const tables = new Settings("cp/tables.json", "SIM-BASE");
test.assertEqual(tables.load("Content"), "SIM-TABLE-CONTENT", "load(key) reads from the section");
test.assertThrows(() => tables.load("Nope"), "error names the file and section", "cp/tables.json [SIM-BASE]");

test.section("Static load");

test.assertEqual(/** @type {CPTablesFile} */ (Settings.load("cp/tables.json"))["SIM-BASE"].Content, "SIM-TABLE-CONTENT", "static load(fileName) still reads a whole file");

test.section("Deprecated .yaml names");

test.assertEqual(/** @type {CPTablesFile} */ (Settings.load("cp/tables.yaml"))["SIM-BASE"].Content, "SIM-TABLE-CONTENT", ".yaml names still read the .json file");

test.summary();
