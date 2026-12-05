class LineMover {
  static moveInEditor(editor: Editor, direction: LineDirection): void {
    const edit = LineMover.move(editor.getText(), editor.getSelectedRange(), direction);
    if (!edit) return;

    editor.setTextInRange(edit.location, edit.length, edit.replacement);
    editor.setSelectedRange(...edit.selection);
  }

  static move(text: string, [start, length]: textRange, direction: LineDirection): TextEdit | null {
    const lines = text.split("\n");
    const lineCount = LineMover.countLines(text, lines);
    const first = LineMover.lineIndex(text, start);
    const last = LineMover.lineIndex(text, LineMover.lastSelectedPosition(text, start, length));
    const passed = direction == "up" ? first - 1 : last + 1;
    if (last >= lineCount || passed < 0 || passed >= lineCount) return null;

    const top = Math.min(first, passed);
    const bottom = Math.max(last, passed);
    const block = lines.slice(first, last + 1);
    const reordered = direction == "up" ? [...block, lines[passed]] : [lines[passed], ...block];

    const shift = (lines[passed].length + 1) * (direction == "up" ? -1 : 1);
    const location = LineMover.lineStart(lines, top);
    const replacement = reordered.join("\n");
    return { location, length: replacement.length, replacement, selection: [start + shift, length] };
  }

  static countLines(text: string, lines: string[]): number {
    return text.endsWith("\n") ? lines.length - 1 : lines.length;
  }

  static lineIndex(text: string, position: number): number {
    return text.slice(0, position).split("\n").length - 1;
  }

  static lastSelectedPosition(text: string, start: number, length: number): number {
    const end = start + length;
    const endsAfterLineBreak = length > 0 && text[end - 1] == "\n";
    return endsAfterLineBreak ? end - 1 : end;
  }

  static lineStart(lines: string[], index: number): number {
    return lines.slice(0, index).reduce((position, line) => position + line.length + 1, 0);
  }
}
