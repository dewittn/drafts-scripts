require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/nr-sim.js");

const test = new TestAssertions("Things insert actions cancel in the simulator");

const nrSettings = JSON.parse(nrSimFixture("nr-settings.json"));
const thingsInsertSimulation = (answers) =>
  nrSimulation({
    answers,
    drafts: [{ uuid: "SIM-TODOS", content: "# To-Dos\n- Pump the discs" }],
    files: {
      "/Library/Data/nr-settings.json": {
        ...nrSettings,
        things: {
          ...nrSettings.things,
          areas: ["Home", "Coaching"],
          areaMenu: { menuTitle: "Things Area" },
          tags: ["errand", "call"],
          tagMenu: { menuTitle: "Things Tags" },
        },
      },
    },
    actions: {
      "Insert Things Area": { file: "nr/things-insert-area.js" },
      "Insert Things Tags": { file: "nr/things-insert-tags.js" },
    },
  });

test.section("Insert Things Area");

const dismissedArea = thingsInsertSimulation({ "Things Area": { cancel: true } });
dismissedArea.run("Insert Things Area", "SIM-TODOS");
test.assertLines(
  dismissedArea.events,
  ["run: Insert Things Area", "prompt: Things Area", "context: cancel", "script end: Insert Things Area"],
  "a dismissed menu cancels the action and inserts nothing",
);

test.section("Insert Things Tags");

const dismissedTags = thingsInsertSimulation({ "Things Tags": { cancel: true } });
dismissedTags.run("Insert Things Tags", "SIM-TODOS");
test.assertIncludes(dismissedTags.events, "context: cancel", "a dismissed menu cancels the action");

const noTags = thingsInsertSimulation({ "Things Tags": { button: "insert", fields: { tags: [] } } });
noTags.run("Insert Things Tags", "SIM-TODOS");
test.assertIncludes(noTags.events, "context: cancel: No tags picked", "inserting with no tags picked cancels with a message");
test.assertEqual(noTags.findDraft("SIM-TODOS").content, "# To-Dos\n- Pump the discs", "and leaves the draft as it was");

test.summary();
