require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/nr-sim.js");

const test = new TestAssertions("Things insert actions cancel in the simulator");

const nrSettings = JSON.parse(nrSimFixture("nr-settings.json"));
const thingsInsertSimulation = (answers, callbacks = []) =>
  nrSimulation({
    answers,
    replies: { callbacks },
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
          projectsShortcut: "Get Things Projects",
          projectMenu: { menuTitle: "Things Project", menuMessage: "Which project should this go in?" },
        },
      },
    },
    actions: {
      "Insert Things Area": { file: "nr/things-insert-area.js" },
      "Insert Things Tags": { file: "nr/things-insert-tags.js" },
      "Insert Things Project": { file: "nr/things-insert-project.js" },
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

test.section("Insert Things Project");

const projectsShortcut = "shortcuts://x-callback-url/run-shortcut";
const projectsReply = (reply) => [{ url: projectsShortcut, ...reply }];
const fails = (sim) => sim.events.filter((event) => event.startsWith("context: fail"));

const cancelledShortcut = thingsInsertSimulation({}, projectsReply({ status: "cancel" }));
cancelledShortcut.run("Insert Things Project", "SIM-TODOS");
test.assertDeepEqual(fails(cancelledShortcut), ["context: fail: Get Things Projects did not return the projects"], "a shortcut that does not return fails the run once, naming it");
test.assertEqual(cancelledShortcut.events.includes("prompt: Things Project"), false, "and asks for no project");

const noProjects = thingsInsertSimulation({}, projectsReply({ response: { result: "not json" } }));
noProjects.run("Insert Things Project", "SIM-TODOS");
test.assertDeepEqual(fails(noProjects), ["context: fail: Get Things Projects did not return the projects"], "output that is not the projects fails the run once too");

test.summary();
