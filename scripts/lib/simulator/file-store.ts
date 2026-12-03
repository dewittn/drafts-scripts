import { type EventLog, type Failures, strict } from "./event-log";

const normalize = (path: string) => `/${path}`.replace(/\/+/g, "/");

const asText = (value: unknown) => (typeof value == "string" ? value : JSON.stringify(value, null, 2));

export class FileStore {
  #files = new Map<string, string>();
  #folders = new Set<string>();

  constructor(files: Record<string, unknown> = {}) {
    Object.entries(files).forEach(([path, value]) => this.write(path, asText(value)));
  }

  read(path: string): string | undefined {
    return this.#files.get(normalize(path));
  }

  write(path: string, text: string): void {
    this.#files.set(normalize(path), text);
  }

  addFolder(path: string): void {
    this.#folders.add(normalize(path));
  }

  exists(path: string): boolean {
    const target = normalize(path);
    if (this.#files.has(target) || this.#folders.has(target)) return true;
    return [...this.#files.keys()].some((file) => file.startsWith(`${target}/`));
  }
}

type FileManagerDeps = { files: FileStore; log: EventLog; failures: Failures; parseJSON: (text: string) => unknown };

export function makeFileManager({ files, log, failures, parseJSON }: FileManagerDeps) {
  const write = (path: string, text: string) => {
    files.write(path, text);
    log.add("file", `write ${normalize(path)}`);
    return true;
  };

  const instance = strict(
    "FileManager",
    {
      lastError: undefined,
      readString: (path: string) => files.read(path),
      readJSON: (path: string) => {
        const text = files.read(path);
        return text == undefined ? undefined : parseJSON(text);
      },
      writeString: (path: string, text: string) => write(path, `${text}`),
      writeJSON: (path: string, data: unknown) => write(path, JSON.stringify(data, null, 2)),
      exists: (path: string) => files.exists(path),
      createDirectory: (name: string, parent = "") => {
        files.addFolder(`${parent}/${name}`);
        return true;
      },
    },
    failures,
  );

  return strict("FileManager", { createCloud: () => instance, createLocal: () => instance, create: () => instance }, failures);
}
