if (typeof birchoutline == "undefined") require("vendor/birchoutline.js");

class ThingsParser {
  static fieldTags = {
    when: ["when", "defer"],
    deadline: ["due", "deadline"],
    heading: ["heading"],
    list: ["list", "project", "area"],
    listID: ["listID", "listid", "areaID", "areaid"],
    area: ["area"],
    areaID: ["areaID", "areaid"],
  };
  static statusTags = {
    canceled: ["canceled", "cancelled"],
    completed: ["completed", "done"],
    archived: ["archived", "done"],
  };
  static todoFields = ["when", "deadline", "heading", "list", "listID"];
  static projectFields = ["when", "deadline", "area", "areaID"];

  parse(text) {
    const outline = birchoutline.Outline.createTaskPaperOutline(text);
    return outline.root.children.map((item) => this.#topLevel(item)).filter(Boolean);
  }

  unsent(text) {
    const outline = birchoutline.Outline.createTaskPaperOutline(text);
    return outline.root.children
      .filter((item) => !this.#isType(item, "project") && !this.#isTask(item))
      .flatMap((item) => [item, ...item.descendants])
      .map((item) => item.bodyString.trim())
      .filter((line) => !["", "-"].includes(line));
  }

  open(items) {
    const callback = CallbackURL.create();
    callback.baseURL = TJSContainer.create(items).url;
    callback.addParameter("reveal", true);
    return app.openURL(callback.url);
  }

  send(items) {
    const callback = CallbackURL.create();
    callback.baseURL = TJSContainer.create(items).url;
    return callback.open();
  }

  #topLevel(item) {
    if (this.#isType(item, "project")) return this.#project(item);
    if (this.#isTask(item)) return this.#todo(item);
    return null;
  }

  #project(item) {
    const project = TJSProject.create();
    this.#setFields(project, item, ThingsParser.projectFields);
    this.#setStatus(project, item, ["canceled", "completed"]);

    const notes = [];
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

  #addHeading(project, item) {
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

  #todo(item) {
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

  #checklistItem(item) {
    const checklistItem = TJSChecklistItem.create();
    checklistItem.title = this.#title(item);
    this.#setStatus(checklistItem, item, ["canceled", "completed"]);
    return checklistItem;
  }

  #setFields(thing, item, fields) {
    thing.title = this.#title(item);
    for (const field of fields) {
      const value = this.#tagValue(item, ThingsParser.fieldTags[field]);
      if (value != undefined) thing[field] = value;
    }

    const tags = this.#tagValue(item, ["tag", "tags"]);
    if (tags != undefined) thing.tags = tags.split(",").map((tag) => tag.trim());
  }

  #setStatus(thing, item, statuses) {
    for (const status of statuses) {
      thing[status] = ThingsParser.statusTags[status].some((tag) => item.hasAttribute(`data-${tag}`));
    }
  }

  #tagValue(item, tags) {
    const tag = tags.find((tag) => item.hasAttribute(`data-${tag}`));
    return tag && item.getAttribute(`data-${tag}`);
  }

  #notes(items) {
    return items.filter((item) => this.#isType(item, "note")).map((item) => item.bodyContentString);
  }

  #setNotes(thing, notes) {
    const text = notes.join("\n").trim();
    if (text) thing.notes = text;
  }

  #title(item) {
    return item.bodyContentString.trim();
  }

  #isType(item, type) {
    return item.getAttribute("data-type") == type;
  }

  #isTask(item) {
    return this.#isType(item, "task") && !this.#isBlank(item);
  }

  #isBlank(item) {
    return ["", "-"].includes(this.#title(item));
  }
}
