// bold-list-items.js is built from community/bold-list-items/script.js by `bun run community`. Don't edit it by hand.

// --- modules/nr/BoldListItems.js ---
class BoldListItems {
  static defaults = {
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

  constructor(options = {}) {
    const { separators, periodNamesOnly, maxWords } = { ...BoldListItems.defaults, ...options };
    const words = BoldListItems.wordsPattern(maxWords);
    const rules = {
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

  static wordsPattern(maxWords) {
    const more = maxWords ? `{0,${maxWords - 1}}` : "*";
    return `${BoldListItems.word}(?: ${BoldListItems.word})${more}`;
  }

  static isName(label) {
    return label
      .split(" ")
      .every((word, index) => /^\p{N}|\p{Lu}/u.test(word) || (index > 0 && BoldListItems.smallWords.has(word)));
  }

  text(text) {
    let inCode = false;
    return text
      .split("\n")
      .map((line) => {
        if (/^\s*(```|~~~)/.test(line)) inCode = !inCode;
        return inCode ? line : this.line(line);
      })
      .join("\n");
  }

  line(line) {
    const marker = line.match(BoldListItems.marker)?.[1];
    if (marker == null) return line;

    const rest = line.slice(marker.length);
    const label = this.labelIn(rest);
    if (!label) return line;

    return `${marker}**${label}**${rest.slice(label.length)}`;
  }

  labelIn(rest) {
    for (const { pattern, accepts } of this.rules) {
      const match = rest.match(pattern);
      if (match && accepts(match[1])) return match[0];
    }
    return null;
  }
}
// --- end modules/nr/BoldListItems.js ---

// Bold List Items: bolds the short label that leads each list item, so
// "- Evernote. They do…" becomes "- **Evernote.** They do…".
//
// Settings come from Define Template Tag steps placed before this Script step.
// Leave a tag out to use its default.
//
//   bold_separators  Which symbols end a label, any of  . : -   Default: .:-
//   bold_periods     names: bold a period label only when it is written like a
//                    name ("Evernote.", "Turning Point."), so ordinary sentences
//                    are left alone. any: bold the words before every period.
//                    Default: names
//   bold_max_words   The most words a label may have. Blank for no limit.
//                    Default: blank

function setting(tag, fallback) {
  const value = draft.getTemplateTag(tag).trim();
  return value === "" ? fallback : value;
}

const { defaults } = BoldListItems;
const bolder = new BoldListItems({
  separators: setting("bold_separators", defaults.separators),
  periodNamesOnly: setting("bold_periods", "names") != "any",
  maxWords: Number(setting("bold_max_words", "")) || null,
});

draft.content = bolder.text(draft.content);
draft.update();
editor.activate();
