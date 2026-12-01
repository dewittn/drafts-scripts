class TextUtilities {
  constructor() {}

  titleCase(string) {
    if (string == undefined) return undefined;

    return string
      .toLowerCase()
      .split(/([\s.\/])/g)
      .map((str) => this.capitalize(str))
      .join("");
  }

  convertTitleToSlug(title) {
    if (title == undefined) return "";

    const removeChars = new RegExp(/[:\\"'\\?\\(\\)-,]/, "g");
    return title.toLowerCase().replace(removeChars, "").replace(/[ ]+/g, "-");
  }

  scrubTitle(title, scrubText) {
    if (scrubText == undefined) return title;

    const regEx = new RegExp(scrubText, "ig");
    return title.replace(regEx, "");
  }

  capitalize(string) {
    return string.replace(/\w\S*/g, (w) => w.replace(/^\w/, (c) => c.toUpperCase()));
  }

  capitalizeTags(tags) {
    return tags.map((tag) => this.capitalize(tag));
  }

  convertMarkdown(content) {
    const marks = [
      { open: "{==", close: "==}", toXL: (text) => `::${text}::` },
      { open: "{>>", close: "<<}", toXL: (text) => `++${text}++` },
      { open: "{--", close: "--}", toXL: (text) => `||${text}||` },
      { open: "{++", close: "++}", toXL: (text) => text },
    ];

    let converted = content;
    for (const { open, close, toXL } of marks) {
      const pattern = TextUtilities.#markPattern(open, close);
      converted = converted.replace(pattern, (match, text) => (text == "" ? "" : toXL(text)));
    }

    return TextUtilities.#convertSubstitutions(converted);
  }

  static #markPattern(open, close) {
    const body = TextUtilities.#unopenedText(open);
    return new RegExp(`${TextUtilities.#escape(open)} ?(${body}) ?${TextUtilities.#escape(close)}`, "g");
  }

  static #convertSubstitutions(content) {
    const open = TextUtilities.#escape("{~~");
    const close = TextUtilities.#escape("~~}");
    const body = TextUtilities.#unopenedText("{~~", "~~}");
    const withMiddle = new RegExp(`${open} ?${body}~> ?(${body}) ?${close}`, "g");
    const withoutMiddle = new RegExp(`${open} ?(${body}) ?${close}`, "g");

    return content.replace(withMiddle, (match, newText) => newText).replace(withoutMiddle, (match, text) => text);
  }

  static #unopenedText(...delimiters) {
    const stops = delimiters.map((delimiter) => `(?!${TextUtilities.#escape(delimiter)})`).join("");
    return `(?:${stops}[\\s\\S])*?`;
  }

  static #escape(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
}
