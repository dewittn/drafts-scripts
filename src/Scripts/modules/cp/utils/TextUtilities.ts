class TextUtilities implements TextService {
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

    const removeChars = new RegExp(/[:\\"'\\?\\(\\)-,]/, "g");
    return title.toLowerCase().replace(removeChars, "").replace(/[ ]+/g, "-");
  }

  scrubTitle(title: string, scrubText: string | undefined): string {
    if (scrubText == undefined) return title;

    const regEx = new RegExp(scrubText, "ig");
    return title.replace(regEx, "");
  }

  capitalize(string: string): string {
    return string.replace(/\w\S*/g, (w) => w.replace(/^\w/, (c) => c.toUpperCase()));
  }

  capitalizeTags(tags: string[]): string[] {
    return tags.map((tag) => this.capitalize(tag));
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
