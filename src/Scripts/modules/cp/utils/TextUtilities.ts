class TextUtilities implements TextService {
  static #invisibleChars = /[\p{Cc}\p{Cf}]/gu;
  static #urlPunctuation = /[\s.@:/?#[\]!$&()*+,;=\\%<>|^~"{}`]/g;
  static #combiningMarks = /[\u0300-\u036f]/g;
  static #transliterations: Record<string, string> = {
    ß: "ss",
    æ: "ae",
    ø: "o",
    œ: "oe",
    đ: "d",
    ð: "d",
    þ: "th",
    ł: "l",
    ı: "i",
    "’": "'",
    "‘": "'",
    "‚": "'",
    "‛": "'",
    "´": "'",
    "′": "'",
    "“": '"',
    "”": '"',
    "„": '"',
    "‟": '"',
    "″": '"',
    "«": '"',
    "»": '"',
    "‐": "-",
    "‑": "-",
    "‒": "-",
    "–": "-",
    "—": "--",
    "―": "--",
    "−": "-",
    "…": "...",
    "£": "-",
    "€": "eur",
    "×": "x",
    "½": "1/2",
    "¼": "1/4",
    "¾": "3/4",
    "™": "tm",
    "©": "(c)",
    "®": "(r)",
  };

  constructor() {}

  titleCase(string: string | undefined): string | undefined {
    if (string == undefined) return undefined;

    return string
      .toLowerCase()
      .split(/([\s.\/])/g)
      .map((str) => this.capitalize(str))
      .join("");
  }

  convertTitleToSlug(title: string | undefined): string {
    if (title == undefined) return "";

    const visible = title.replace(TextUtilities.#invisibleChars, "").toLowerCase();
    return TextUtilities.#toASCII(visible)
      .replace(TextUtilities.#urlPunctuation, "-")
      .replace(/'/g, "")
      .replace(/[^a-z0-9_-]/g, "")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  }

  scrubTitle(title: string, scrubText: string | undefined): string {
    if (scrubText == undefined) return title;

    const startsWithPrefix = title.toLowerCase().startsWith(scrubText.toLowerCase());
    return startsWithPrefix ? title.slice(scrubText.length) : title;
  }

  capitalize(string: string): string {
    return string.replace(/[\p{L}\p{N}_]\S*/gu, (word) => word.replace(/^./u, (first) => first.toUpperCase()));
  }

  static #toASCII(text: string): string {
    return Array.from(text.normalize("NFD"))
      .map((char) => TextUtilities.#transliterations[char] ?? char)
      .join("")
      .replace(TextUtilities.#combiningMarks, "");
  }

  convertMarkdown(content: string): string {
    const marks = [
      { open: "{==", close: "==}", toXL: (text: string) => `::${text}::` },
      { open: "{>>", close: "<<}", toXL: (text: string) => `++${text}++` },
      { open: "{--", close: "--}", toXL: (text: string) => `||${text}||` },
      { open: "{++", close: "++}", toXL: (text: string) => text },
    ];

    let converted = content;
    for (const { open, close, toXL } of marks) {
      const pattern = TextUtilities.#markPattern(open, close);
      converted = converted.replace(pattern, (match: string, text: string) => (text == "" ? "" : toXL(text)));
    }

    return TextUtilities.#convertSubstitutions(converted);
  }

  static #markPattern(open: string, close: string): RegExp {
    const body = TextUtilities.#unopenedText(open);
    return new RegExp(`${TextUtilities.#escape(open)} ?(${body}) ?${TextUtilities.#escape(close)}`, "g");
  }

  static #convertSubstitutions(content: string): string {
    const open = TextUtilities.#escape("{~~");
    const close = TextUtilities.#escape("~~}");
    const body = TextUtilities.#unopenedText("{~~", "~~}");
    const withMiddle = new RegExp(`${open} ?${body}~> ?(${body}) ?${close}`, "g");
    const withoutMiddle = new RegExp(`${open} ?(${body}) ?${close}`, "g");

    return content.replace(withMiddle, (match: string, newText: string) => newText).replace(withoutMiddle, (match: string, text: string) => text);
  }

  static #unopenedText(...delimiters: string[]): string {
    const stops = delimiters.map((delimiter) => `(?!${TextUtilities.#escape(delimiter)})`).join("");
    return `(?:${stops}[\\s\\S])*?`;
  }

  static #escape(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
}
