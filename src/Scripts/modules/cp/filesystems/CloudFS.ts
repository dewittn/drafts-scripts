class CloudFS implements PipelineFileSystem {
  static regEx = /[^\\]*\.(\w+)$/;
  declare ["constructor"]: typeof CloudFS;
  #fmCloud: FileManager;
  #basePath: string;

  constructor(basePath: string) {
    this.#basePath = basePath;
    this.#fmCloud = FileManager.createCloud();
  }

  get regEx(): RegExp {
    return this.constructor.regEx;
  }

  get lastError(): string | undefined {
    return this.#fmCloud.lastError;
  }

  get basePath(): string {
    return this.#basePath;
  }

  read(fileName: string | undefined): unknown {
    if (fileName == undefined) return undefined;

    const extention = this.regEx.exec(fileName)[1];
    let filePath = `${this.basePath}/${fileName}`;

    switch (extention) {
      case "yaml":
        CloudFS.warnDeprecatedYAML(fileName);
        filePath = filePath.replace(/\.yaml$/, ".json");
        return this.#fmCloud.readJSON(filePath);
        break;
      case "json":
        return this.#fmCloud.readJSON(filePath);
        break;
      case "md":
      default:
        return this.#fmCloud.readString(filePath);
    }
  }

  write(fileName: string, data: unknown): boolean {
    const extention = this.regEx.exec(fileName)[1];
    let filePath = `${this.basePath}/${fileName}`;

    switch (extention) {
      case "yaml":
        CloudFS.warnDeprecatedYAML(fileName);
        filePath = filePath.replace(/\.yaml$/, ".json");
        const scrubbedYamlData = JSON.parse(JSON.stringify(data));
        return this.#fmCloud.writeJSON(filePath, scrubbedYamlData);
        break;
      case "json":
        const scrubbedData = JSON.parse(JSON.stringify(data));
        return this.#fmCloud.writeJSON(filePath, scrubbedData);
        break;
      default:
        return this.#fmCloud.writeString(filePath, data);
    }
  }

  exists(fileName: string | undefined): boolean {
    if (fileName == undefined) return false;
    return this.#fmCloud.exists(`${this.basePath}/${fileName}`);
  }

  ensureDirectory(dirPath: string): void {
    let parent = this.basePath;
    for (const name of dirPath.split("/").filter((part) => part != "")) {
      const path = `${parent}/${name}`;
      if (!this.#fmCloud.exists(path)) this.#fmCloud.createDirectory(name, parent);
      parent = path;
    }
  }

  static warnDeprecatedYAML(fileName: string, source: string = "CloudFS"): void {
    const message = `Deprecated .yaml reference: ${fileName} (use .json)`;
    console.log(`[${source}] ${message}`);
    if (typeof app != "undefined") app.displayWarningMessage(message);
  }
}

class DataFile {
  static basePath = "/Library/Data";
  declare ["constructor"]: typeof DataFile;
  #fs: CloudFS;
  #file: string;
  #needsFolder = false;

  constructor(file: string) {
    this.#fs = new CloudFS(this.basePath);
    this.#file = file;

    Object.assign(this, this.#load(this.#file));
  }

  get basePath(): string {
    return this.constructor.basePath;
  }

  static load(fileName: string): unknown {
    const fs = new CloudFS(this.basePath);
    return fs.read(fileName);
  }

  static exists(fileName: string): boolean {
    const fs = new CloudFS(this.basePath);
    return fs.exists(fileName);
  }

  static ensureDirectoryFor(fileName: string): void {
    const fs = new CloudFS(this.basePath);
    fs.ensureDirectory(fileName.split("/").slice(0, -1).join("/"));
  }

  static isObject(value: unknown): value is Record<string, unknown> {
    return typeof value == "object" && value != null && !Array.isArray(value);
  }

  static loadValidated(fileName: string, validate: DataFileCheck): DataFile | undefined {
    if (!this.exists(fileName)) return undefined;

    const file = new DataFile(fileName);
    const problem = validate(file);
    if (problem != undefined) throw new Error(`${fileName} cannot be used: ${problem}`);
    return file;
  }

  static create(fileName: string, data: object): DataFile {
    const file = new DataFile(fileName);
    Object.assign(file, data);
    file.#needsFolder = true;
    return file;
  }

  static saveValidated(file: DataFile, validate: DataFileCheck, what: string): boolean {
    const problem = validate(file);
    if (problem != undefined) throw new Error(`${what} not saved: ${problem}`);
    return file.save();
  }

  #load(fileName: string): unknown {
    return this.#fs.read(fileName);
  }

  save(): boolean {
    if (this.#needsFolder) DataFile.ensureDirectoryFor(this.#file);
    this.#needsFolder = false;
    return this.#fs.write(this.#file, this);
  }
}

class Settings {
  declare ["constructor"]: typeof Settings;
  #source: string;
  declare uiSettingsFile?: string;
  declare dirPrefix?: string;
  declare uiSettings?: unknown;

  constructor(fileName: string, section?: string) {
    const data = DataFile.load(fileName);
    const keys = section == undefined ? data : data[section];
    this.#source = section == undefined ? fileName : `${fileName} [${section}]`;

    Object.assign(this, keys);
  }

  load(key: string): unknown {
    if (!Object.hasOwn(this, key)) {
      throw new Error(`[Settings] "${key}" not found in ${this.#source}`);
    }
    return this[key];
  }

  get basePath(): string {
    return this.constructor.basePath;
  }

  get ui(): unknown {
    if (this.uiSettingsFile) {
      return DataFile.load(`${this.dirPrefix}${this.uiSettingsFile}`);
    }

    return this.uiSettings;
  }

  static load(fileName: string): unknown {
    return DataFile.load(fileName);
  }
}
