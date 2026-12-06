if (typeof DataFile == "undefined") require("modules/cp/filesystems/CloudFS.js");

class TestGameStore {
  static schemaVersion = 1;
  #file: TestGameFile;

  constructor(file: TestGameFile) {
    this.#file = file;
  }

  static load(path: string): TestGameStore {
    const file = DataFile.loadValidated(path, (data) => this.validate(data)) as TestGameFile | undefined;
    if (file != undefined) return new TestGameStore(file);
    return new TestGameStore(DataFile.create(path, { schemaVersion: this.schemaVersion, games: {} }) as TestGameFile);
  }

  static validate(data: unknown): string | undefined {
    const isObject = DataFile.isObject;
    if (!isObject(data)) return "the file is empty or not a JSON object";
    if (data.schemaVersion !== this.schemaVersion) return `unknown schemaVersion ${JSON.stringify(data.schemaVersion)}`;
    if (!isObject(data.games)) return "games is missing or not an object";
    return undefined;
  }

  game(teamID: string): GameRecord | undefined {
    return this.#file.games[teamID];
  }

  saveGame(teamID: string, game: GameRecord): boolean {
    this.#file.games[teamID] = game;
    return DataFile.saveValidated(this.#file, (data) => TestGameStore.validate(data), "Test game");
  }
}
