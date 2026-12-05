class MarkdownEmphasis {
  static delimiters: Record<EmphasisStyle, string> = { bold: "**", italic: "_" };

  static patterns = [
    /(?<!\*)(\*{1,3})(?![\s*])(.+?)(?<![\s*])\1(?!\*)/g,
    /(?<!\w)(_{1,3})(?![\s_])(.+?)(?<![\s_])\1(?!\w)/g,
  ];

  static toggleInEditor(editor: Editor, style: EmphasisStyle): void {
    const edit = MarkdownEmphasis.toggle(editor.getText(), editor.getSelectedRange(), style);
    editor.setTextInRange(edit.location, edit.length, edit.replacement);
    editor.setSelectedRange(...edit.selection);
    editor.activate();
  }

  static toggle(text: string, selection: textRange, style: EmphasisStyle): TextEdit {
    const found = MarkdownEmphasis.emphasisAround(text, selection, style);
    if (found) return MarkdownEmphasis.unwrap(found, style);
    if (MarkdownEmphasis.inEmptyPair(text, selection, style)) return MarkdownEmphasis.removeEmptyPair(selection, style);
    return MarkdownEmphasis.wrap(text, selection, style);
  }

  static emphasisAround(text: string, [start, length]: textRange, style: EmphasisStyle, offset: number = 0): EmphasisFound | null {
    const matches = MarkdownEmphasis.patterns.flatMap((pattern) => [...text.matchAll(pattern)]);
    for (const match of matches) {
      const location = offset + match.index;
      const [whole, run, inner] = match;
      if (start < location || location + whole.length < start + length) continue;

      const textStart = location + run.length;
      const nested = MarkdownEmphasis.emphasisAround(inner, [start, length], style, textStart);
      if (nested) return nested;
      if (MarkdownEmphasis.runHas(run.length, style)) return { location, length: whole.length, run, textStart, inner };
    }
    return null;
  }

  static runHas(runLength: number, style: EmphasisStyle): boolean {
    return style == "bold" ? runLength >= 2 : runLength % 2 == 1;
  }

  static unwrap({ location, length, run, inner }: EmphasisFound, style: EmphasisStyle): TextEdit {
    const left = run[0].repeat(run.length - MarkdownEmphasis.width(style));
    return { location, length, replacement: `${left}${inner}${left}`, selection: [location + left.length, inner.length] };
  }

  static width(style: EmphasisStyle): number {
    return MarkdownEmphasis.delimiters[style].length;
  }

  static inEmptyPair(text: string, [start, length]: textRange, style: EmphasisStyle): boolean {
    const delimiter = MarkdownEmphasis.delimiters[style];
    const char = delimiter[0];
    const before = text.slice(0, start);
    const after = text.slice(start);
    return (
      length == 0 &&
      before.endsWith(delimiter) &&
      after.startsWith(delimiter) &&
      !before.endsWith(`${char}${delimiter}`) &&
      !after.startsWith(`${delimiter}${char}`)
    );
  }

  static removeEmptyPair([start]: textRange, style: EmphasisStyle): TextEdit {
    const width = MarkdownEmphasis.width(style);
    return { location: start - width, length: width * 2, replacement: "", selection: [start - width, 0] };
  }

  static wrap(text: string, [start, length]: textRange, style: EmphasisStyle): TextEdit {
    const selected = text.substr(start, length);
    const trimmed = selected.trim();
    const trimmedStart = trimmed ? start + selected.indexOf(trimmed) : start;
    const delimiter = MarkdownEmphasis.delimiters[style];
    return {
      location: trimmedStart,
      length: trimmed.length,
      replacement: `${delimiter}${trimmed}${delimiter}`,
      selection: [trimmedStart + delimiter.length, trimmed.length],
    };
  }
}
