if (typeof setDraftsGlobals == "undefined") require("../Tests/fixtures/drafts-globals.js");

/** @implements {TJSProject} */
class FakeThingsProject {
  /** @type {string} */ title;
  /** @type {string} */ notes;
  /** @type {string} */ when;
  /** @type {string} */ deadline;
  /** @type {string} */ areaID;
  /** @type {string} */ area;
  /** @type {boolean} */ completed;
  /** @type {boolean} */ canceled;
  /** @type {string[]} */ tags;
  /** @type {FakeThingsTodo[]} */ todos = [];
  /** @type {FakeThingsHeading[]} */ headings = [];

  static create() {
    return new FakeThingsProject();
  }

  /** @param {string} tag */
  addTag(tag) {
    this.tags = [...(this.tags ?? []), tag];
  }

  /** @param {FakeThingsTodo} todo */
  addTodo(todo) {
    this.todos.push(todo);
  }

  /** @param {FakeThingsHeading} heading */
  addHeading(heading) {
    this.headings.push(heading);
  }
}

/** @implements {TJSHeading} */
class FakeThingsHeading {
  /** @type {string} */ title;
  /** @type {boolean} */ archived;

  static create() {
    return new FakeThingsHeading();
  }
}

/** @implements {TJSTodo} */
class FakeThingsTodo {
  /** @type {string} */ title;
  /** @type {string} */ notes;
  /** @type {string} */ when;
  /** @type {string} */ deadline;
  /** @type {string} */ listID;
  /** @type {string} */ list;
  /** @type {string[]} */ tags;
  /** @type {string} */ heading;
  /** @type {boolean} */ completed;
  /** @type {boolean} */ canceled;
  /** @type {FakeThingsChecklistItem[]} */ checklist = [];

  static create() {
    return new FakeThingsTodo();
  }

  /** @param {FakeThingsChecklistItem} item */
  addChecklistItem(item) {
    this.checklist.push(item);
  }

  /** @param {string} tag */
  addTag(tag) {
    this.tags = [...(this.tags ?? []), tag];
  }
}

/** @implements {TJSChecklistItem} */
class FakeThingsChecklistItem {
  /** @type {string} */ title;
  /** @type {boolean} */ completed;
  /** @type {boolean} */ canceled;

  static create() {
    return new FakeThingsChecklistItem();
  }
}

/** @implements {TJSContainer} */
class FakeThingsContainer {
  /** @type {FakeThingsContainer[]} */
  static made = [];

  /** @param {ThingsItem[]} items */
  static create(items) {
    const container = new FakeThingsContainer(items);
    FakeThingsContainer.made.push(container);
    return container;
  }

  /** @param {ThingsItem[]} items */
  constructor(items) {
    this.items = items;
    this.url = `things:///json?count=${items.length}`;
  }
}

/** @type {Record<string, (date: Date) => string>} */
const strftimeParts = {
  Y: (date) => `${date.getFullYear()}`,
  m: (date) => `${date.getMonth() + 1}`.padStart(2, "0"),
  d: (date) => `${date.getDate()}`.padStart(2, "0"),
  H: (date) => `${date.getHours()}`.padStart(2, "0"),
  M: (date) => `${date.getMinutes()}`.padStart(2, "0"),
};

/** @type {typeof strftime} */
function fakeStrftime(date, format) {
  return format.replace(/%([YmdHM])/g, (_, part) => strftimeParts[part](date));
}

function useThingsFakes() {
  FakeThingsContainer.made = [];
  setDraftsGlobals({
    TJSProject: FakeThingsProject,
    TJSHeading: FakeThingsHeading,
    TJSTodo: FakeThingsTodo,
    TJSChecklistItem: FakeThingsChecklistItem,
    TJSContainer: FakeThingsContainer,
    strftime: fakeStrftime,
  });
}

/** @param {ThingsItem} item */
function thingsKind(item) {
  if (item instanceof FakeThingsProject) return "project";
  if (item instanceof FakeThingsTodo) return "todo";
  return "not a Things fake";
}

/**
 * @param {ThingsItem} item
 * @returns {FakeThingsProject}
 */
function thingsProject(item) {
  if (item instanceof FakeThingsProject) return item;
  throw new Error(`Expected a Things project, got: ${thingsKind(item)}`);
}

/**
 * @param {ThingsItem} item
 * @returns {FakeThingsTodo}
 */
function thingsTodo(item) {
  if (item instanceof FakeThingsTodo) return item;
  throw new Error(`Expected a Things to-do, got: ${thingsKind(item)}`);
}
