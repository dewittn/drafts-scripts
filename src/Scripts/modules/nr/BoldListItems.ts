class BoldListItems {
  static defaults: BoldListOptions = {
    separators: ".:-",
    periodNamesOnly: true,
    maxWords: null,
  };

  static wordChars = "[\\p{L}\\p{N}_'’()-]";
  static word = `[\\p{L}\\p{N}_(]${BoldListItems.wordChars}*(?:\\.${BoldListItems.wordChars}+)*`;

  static marker = /^(\s*(?:[-*+]|\d+[.)])\s+)(?!\*\*|__)/;

  static smallWords = new Set(
    "a an and as at but by de del el en for from in into la las los nor of on or the to vs with y".split(" ")
  );

  declare rules: BoldRule[];

  constructor(options: Partial<BoldListOptions> = {}) {
    const { separators, periodNamesOnly, maxWords } = { ...BoldListItems.defaults, ...options };
    const words = BoldListItems.wordsPattern(maxWords);
    const rules: Record<string, BoldRule> = {
      ".": {
        pattern: new RegExp(`^(${words})\\.(?=\\s+\\S)`, "u"),
        accepts: (label) => !periodNamesOnly || BoldListItems.isName(label),
      },
      ":": { pattern: new RegExp(`^(${words}):(?=\\s|$)`, "u"), accepts: () => true },
      "-": { pattern: new RegExp(`^(${words})(?=\\s+[-–—]\\s)`, "u"), accepts: () => true },
    };
    this.rules = Object.keys(rules)
      .filter((symbol) => separators.includes(symbol))
      .map((symbol) => rules[symbol]);
  }

  static wordsPattern(maxWords: number | null): string {
    const more = maxWords ? `{0,${maxWords - 1}}` : "*";
    return `${BoldListItems.word}(?: ${BoldListItems.word})${more}`;
  }

  static isName(label: string): boolean {
    return label
      .split(" ")
      .every((word, index) => /^\p{N}|\p{Lu}/u.test(word) || (index > 0 && BoldListItems.smallWords.has(word)));
  }

  text(text: string): string {
    let inCode = false;
    return text
      .split("\n")
      .map((line) => {
        if (/^\s*(```|~~~)/.test(line)) inCode = !inCode;
        return inCode ? line : this.line(line);
      })
      .join("\n");
  }

  line(line: string): string {
    const marker = line.match(BoldListItems.marker)?.[1];
    if (marker == null) return line;

    const rest = line.slice(marker.length);
    const label = this.labelIn(rest);
    if (!label) return line;

    return `${marker}**${label}**${rest.slice(label.length)}`;
  }

  labelIn(rest: string): string | null {
    for (const { pattern, accepts } of this.rules) {
      const match = rest.match(pattern);
      if (match && accepts(match[1])) return match[0];
    }
    return null;
  }
}
