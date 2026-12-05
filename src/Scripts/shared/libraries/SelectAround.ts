class SelectAround {
  static wholeLine = /^\s*(?:[-*+]|\d+[.)]|#+)\s/;

  static prefix = /^\s*(?:>\s*)*/;

  static sentenceEnd = /[.!?…]+["'”’)\]*_]*(\s+|$)/g;

  static selectInEditor(editor: Editor): void {
    const selection = SelectAround.around(editor.getText(), editor.getSelectedRange());
    if (!selection) return;

    editor.setSelectedRange(...selection);
    editor.activate();
  }

  static around(text: string, [start]: textRange): EditorSelection | null {
    const lineStart = text.lastIndexOf("\n", start - 1) + 1;
    const lineEnd = text.indexOf("\n", start);
    const line = text.slice(lineStart, lineEnd < 0 ? text.length : lineEnd);
    if (line.trim() == "") return null;

    if (SelectAround.wholeLine.test(line)) return [lineStart, line.length];

    const sentence = SelectAround.sentenceAt(line, start - lineStart);
    return [lineStart + sentence.start, sentence.end - sentence.start];
  }

  static sentenceAt(line: string, position: number): SentenceSpan {
    const sentences = SelectAround.sentences(line);
    return sentences.find(({ next }) => position < next) || sentences[sentences.length - 1];
  }

  static sentences(line: string): SentenceSpan[] {
    const sentences: SentenceSpan[] = [];
    let start = (line.match(SelectAround.prefix)?.[0] ?? "").length;

    for (const match of line.matchAll(SelectAround.sentenceEnd)) {
      const next = match.index + match[0].length;
      if (next <= start) continue;
      sentences.push({ start, end: next - match[1].length, next });
      start = next;
    }
    if (start < line.length) sentences.push({ start, end: line.trimEnd().length, next: line.length });
    return sentences;
  }
}
