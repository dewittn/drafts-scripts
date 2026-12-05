if (typeof birchoutline == "undefined") require("vendor/birchoutline.js");

class ThingsParser {
  static fieldTags: Record<string, string[]> = {
    when: ["when", "defer"],
    deadline: ["due", "deadline"],
    heading: ["heading"],
    list: ["list", "project", "area"],
    listID: ["listID", "listid", "areaID", "areaid"],
    area: ["area"],
    areaID: ["areaID", "areaid"],
  };
  static statusTags: Record<string, string[]> = {
    canceled: ["canceled", "cancelled"],
    completed: ["completed", "done"],
    archived: ["archived", "done"],
  };
  static todoFields = ["when", "deadline", "heading", "list", "listID"];
  static projectFields = ["when", "deadline", "area", "areaID"];

  parse(text: string): ThingsItem[] {
    const outline = birchoutline.Outline.createTaskPaperOutline(text);
    return outline.root.children.map((item) => this.#topLevel(item)).filter((thing): thing is ThingsItem => thing != null);
  }

  unsent(text: string): string[] {
    const outline = birchoutline.Outline.createTaskPaperOutline(text);
    return outline.root.children
      .filter((item) => !this.#isType(item, "project") && !this.#isTask(item))
      .flatMap((item) => [item, ...item.descendants])
      .map((item) => item.bodyString.trim())
      .filter((line) => !["", "-"].includes(line));
  }

  open(items: ThingsItem[]): boolean {
    const callback = CallbackURL.create();
    callback.baseURL = TJSContainer.create(items).url;
    callback.addParameter("reveal", true);
    return app.openURL(callback.url);
  }

  send(items: ThingsItem[]): boolean {
    const callback = CallbackURL.create();
    callback.baseURL = TJSContainer.create(items).url;
    return callback.open();
  }

  #topLevel(item: BirchItem): ThingsItem | null {
    if (this.#isType(item, "project")) return this.#project(item);
    if (this.#isTask(item)) return this.#todo(item);
    return null;
  }

  #project(item: BirchItem): TJSProject {
    const project = TJSProject.create();
    this.#setFields(project, item, ThingsParser.projectFields);
    this.#setStatus(project, item, ["canceled", "completed"]);

    const notes: string[] = [];
    for (const child of item.children) {
      if (this.#isTask(child)) project.addTodo(this.#todo(child));
      if (this.#isType(child, "note")) notes.push(child.bodyContentString);
      if (this.#isType(child, "project")) {
        this.#addHeading(project, child);
        notes.push(...this.#notes(child.children));
      }
    }
    this.#setNotes(project, notes);
    return project;
  }

  #addHeading(project: TJSProject, item: BirchItem): void {
    const heading = TJSHeading.create();
    heading.title = this.#title(item);
    this.#setStatus(heading, item, ["archived"]);
    project.addHeading(heading);

    for (const child of item.children) {
      if (!this.#isTask(child)) continue;
      const todo = this.#todo(child);
      todo.heading = heading.title;
      project.addTodo(todo);
    }
  }

  #todo(item: BirchItem): TJSTodo {
    const todo = TJSTodo.create();
    this.#setFields(todo, item, ThingsParser.todoFields);
    this.#setStatus(todo, item, ["canceled", "completed"]);

    for (const child of item.children) {
      if (this.#isTask(child)) todo.addChecklistItem(this.#checklistItem(child));
    }

    const notes = item.children.flatMap((child) => {
      if (this.#isType(child, "note")) return [child.bodyContentString];
      if (this.#isType(child, "project")) return [child, ...child.descendants].map((line) => line.bodyString.trim());
      return [];
    });
    this.#setNotes(todo, notes);
    return todo;
  }

  #checklistItem(item: BirchItem): TJSChecklistItem {
    const checklistItem = TJSChecklistItem.create();
    checklistItem.title = this.#title(item);
    this.#setStatus(checklistItem, item, ["canceled", "completed"]);
    return checklistItem;
  }

  #setFields(thing: ThingsItem, item: BirchItem, fields: string[]): void {
    thing.title = this.#title(item);
    for (const field of fields) {
      const value = this.#tagValue(item, ThingsParser.fieldTags[field]);
      if (value != undefined) Object.assign(thing, { [field]: value });
    }

    const tags = this.#tagValue(item, ["tag", "tags"]);
    if (tags != undefined) thing.tags = tags.split(",").map((tag) => tag.trim());
  }

  #setStatus(thing: ThingsItem | TJSHeading | TJSChecklistItem, item: BirchItem, statuses: string[]): void {
    for (const status of statuses) {
      Object.assign(thing, { [status]: ThingsParser.statusTags[status].some((tag) => item.hasAttribute(`data-${tag}`)) });
    }
  }

  #tagValue(item: BirchItem, tags: string[]): string | undefined {
    const tag = tags.find((tag) => item.hasAttribute(`data-${tag}`));
    return tag && item.getAttribute(`data-${tag}`);
  }

  #notes(items: BirchItem[]): string[] {
    return items.filter((item) => this.#isType(item, "note")).map((item) => item.bodyContentString);
  }

  #setNotes(thing: ThingsItem, notes: string[]): void {
    const text = notes.join("\n").trim();
    if (text) thing.notes = text;
  }

  #title(item: BirchItem): string {
    return item.bodyContentString.trim();
  }

  #isType(item: BirchItem, type: string): boolean {
    return item.getAttribute("data-type") == type;
  }

  #isTask(item: BirchItem): boolean {
    return this.#isType(item, "task") && !this.#isBlank(item);
  }

  #isBlank(item: BirchItem): boolean {
    return ["", "-"].includes(this.#title(item));
  }
}
