if (typeof MockUI == "undefined") require("../Tests/fixtures/mocks.js");

const bvrUISettings = typeof loadRepoYAML != "undefined"
  ? loadRepoYAML("bvr/ui.yaml")
  : FileManager.createCloud().readJSON("/Library/Data/bvr/ui.json");

/**
 * @param {Record<string, MockPromptAnswer>} [answersByTitle]
 * @param {Record<string, string>} [yesNo]
 */
function mockBVRUI(answersByTitle = {}, yesNo = {}) {
  const yesNoAnswers = Object.fromEntries(Object.entries(yesNo).map(([title, button]) => [title, { button }]));
  return new MockUI({ settings: bvrUISettings, answersByTitle: { ...answersByTitle, ...yesNoAnswers } });
}

function savable(data) {
  const file = JSON.parse(JSON.stringify(data));
  Object.defineProperty(file, "saves", { value: 0, writable: true, enumerable: false });
  Object.defineProperty(file, "save", {
    value() {
      this.saves++;
    },
    enumerable: false,
  });
  return file;
}

function fakeDraft(uuid, content) {
  return {
    uuid,
    content,
    updates: 0,
    get lines() {
      return this.content.split("\n");
    },
    append(text) {
      this.content = `${this.content}\n${text}`;
    },
    update() {
      this.updates++;
    },
  };
}
