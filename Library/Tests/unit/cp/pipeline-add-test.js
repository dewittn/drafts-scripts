require("../Tests/fixtures/assertions.js");
require("../Tests/fixtures/mocks.js");
require("../Tests/fixtures/cp-fakes.js");
require("modules/cp/managers/PipelineManager.js");

const test = new TestAssertions("PipelineManager.addDocument() existing record");
const settings = loadRepoYAML("cp/ui.yaml");

function runAdd({ tagsInPipeline, status = "" }) {
  const steps = [];
  const doc = pipelineDocWith({ docID: "doc-1", title: "Test Doc", inPipeline: tagsInPipeline, status, destination: "blog" });
  const watched = new Proxy(doc, {
    set(target, key, value) {
      steps.push(`${String(key)}=${typeof value == "object" ? "record" : value}`);
      target[key] = value;
      return true;
    },
  });

  const ui = createMockUI();
  const managerContext = managerContextWith({
    ui,
    settings,
    database: createMockDatabase([{ docID: "doc-1", Status: "Developing", Destination: "blog" }]),
    activeDoc: watched,
  });

  const result = new PipelineManager(managerContext).addDocument("DraftsID");
  const messages = ui.allMessages.map(([, message]) => message);
  return { result, steps, messages };
}

test.section("Tags missing");
let run = runAdd({ tagsInPipeline: false });
test.assertEqual(run.result, true, "returns true so Update Status can carry on");
test.assertDeepEqual(run.steps, ["record=record", "status=Developing", "inPipeline=true"], "restores the status from the record, then the pipeline tags");
test.assertDeepEqual(run.messages, [], "shows no message");

test.section("Tags missing, status tag present");
run = runAdd({ tagsInPipeline: false, status: "Editing" });
test.assertDeepEqual(run.steps, ["record=record", "inPipeline=true"], "keeps the document's own status");

test.section("Tags already agree");
run = runAdd({ tagsInPipeline: true });
test.assertEqual(run.result, true, "returns true");
test.assertDeepEqual(run.steps, ["record=record"], "only links the record, changing no tags");
test.assertDeepEqual(run.messages, [settings.addDocToPipeline.docExistsMessage], "says it already exists");

test.summary();
