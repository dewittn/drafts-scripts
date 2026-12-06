if (typeof setDraftsGlobals == "undefined") require("../Tests/fixtures/drafts-globals.js");

class FakeThingsProject implements TJSProject {
  title!: string;
  notes!: string;
  when!: string;
  deadline!: string;
  areaID!: string;
  area!: string;
  completed!: boolean;
  canceled!: boolean;
  tags!: string[];
  todos: FakeThingsTodo[] = [];
  headings: FakeThingsHeading[] = [];

  static create(): FakeThingsProject {
    return new FakeThingsProject();
  }

  addTag(tag: string): void {
    this.tags = [...(this.tags ?? []), tag];
  }

  addTodo(todo: FakeThingsTodo): void {
    this.todos.push(todo);
  }

  addHeading(heading: FakeThingsHeading): void {
    this.headings.push(heading);
  }
}

class FakeThingsHeading implements TJSHeading {
  title!: string;
  archived!: boolean;

  static create(): FakeThingsHeading {
    return new FakeThingsHeading();
  }
}

class FakeThingsTodo implements TJSTodo {
  title!: string;
  notes!: string;
  when!: string;
  deadline!: string;
  listID!: string;
  list!: string;
  tags!: string[];
  heading!: string;
  completed!: boolean;
  canceled!: boolean;
  checklist: FakeThingsChecklistItem[] = [];

  static create(): FakeThingsTodo {
    return new FakeThingsTodo();
  }

  addChecklistItem(item: FakeThingsChecklistItem): void {
    this.checklist.push(item);
  }

  addTag(tag: string): void {
    this.tags = [...(this.tags ?? []), tag];
  }
}

class FakeThingsChecklistItem implements TJSChecklistItem {
  title!: string;
  completed!: boolean;
  canceled!: boolean;

  static create(): FakeThingsChecklistItem {
    return new FakeThingsChecklistItem();
  }
}

class FakeThingsContainer implements TJSContainer {
  static made: FakeThingsContainer[] = [];

  static create(items: ThingsItem[]): FakeThingsContainer {
    const container = new FakeThingsContainer(items);
    FakeThingsContainer.made.push(container);
    return container;
  }

  declare items: ThingsItem[];
  declare url: string;

  constructor(items: ThingsItem[]) {
    this.items = items;
    this.url = `things:///json?count=${items.length}`;
  }
}

const strftimeParts: Record<string, (date: Date) => string> = {
  Y: (date) => `${date.getFullYear()}`,
  m: (date) => `${date.getMonth() + 1}`.padStart(2, "0"),
  d: (date) => `${date.getDate()}`.padStart(2, "0"),
  H: (date) => `${date.getHours()}`.padStart(2, "0"),
  M: (date) => `${date.getMinutes()}`.padStart(2, "0"),
};

function fakeStrftime(date: Date, format: string): string {
  return format.replace(/%([YmdHM])/g, (_, part) => strftimeParts[part](date));
}

function useThingsFakes(): void {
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

function thingsKind(item: ThingsItem): string {
  if (item instanceof FakeThingsProject) return "project";
  if (item instanceof FakeThingsTodo) return "todo";
  return "not a Things fake";
}

function thingsProject(item: ThingsItem): FakeThingsProject {
  if (item instanceof FakeThingsProject) return item;
  throw new Error(`Expected a Things project, got: ${thingsKind(item)}`);
}

function thingsTodo(item: ThingsItem): FakeThingsTodo {
  if (item instanceof FakeThingsTodo) return item;
  throw new Error(`Expected a Things to-do, got: ${thingsKind(item)}`);
}
