class Sport {
  static settingsFile = "bvr/sports.json";
  declare ["constructor"]: typeof Sport;
  #settings: SportsFile;
  declare type: string;

  constructor(type: string) {
    this.#settings = Settings.load(this.settingsFile) as SportsFile;
    this.type = type;
  }

  get settingsFile(): string {
    return this.constructor.settingsFile;
  }

  get settings(): SportSettings | undefined {
    return this.#settings[this.type];
  }

  get maxScore(): number {
    const maxScore = this.#settings[this.type]?.maxScore;
    if (maxScore == undefined) return 17;

    return maxScore;
  }

  get selectedValue(): number {
    const selectedValue = this.#settings[this.type].selectedValue;
    if (selectedValue == undefined) return 6;

    return selectedValue;
  }
}
