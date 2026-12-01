if (typeof MockUI == "undefined") require("../Tests/fixtures/mocks.js");

const bvrUISettings = typeof loadRepoYAML != "undefined"
  ? loadRepoYAML("bvr/ui.yaml")
  : FileManager.createCloud().readJSON("/Library/Data/bvr/ui.json");

function mockBVRUI(promptResponses = {}, yesNo = {}) {
  /** @type {any} */
  const ui = new MockUI({ promptResponses });
  ui.settings = (name) => {
    const section = bvrUISettings[name];
    return section == undefined ? undefined : JSON.parse(JSON.stringify(section));
  };
  ui.yesNoPrompt = (menuSettings) => {
    ui.interactions.push({ type: "yesNo", menuSettings });
    return yesNo[menuSettings.menuTitle] || "no";
  };
  return ui;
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
