class CriticMarkup {
  static marks: Record<string, CriticMark> = {
    highlight: { label: "Highlight", open: "{==", close: "==}", leaves: "text" },
    comment: { label: "Comment", open: "{>>", close: "<<}", leaves: "text" },
    addition: { label: "Addition", open: "{++", close: "++}", leaves: "text" },
    deletion: { label: "Deletion", open: "{--", close: "--}", leaves: "nothing" },
    substitution: { label: "Substitution", open: "{~~", middle: "~>", close: "~~}", leaves: "newText" },
  };

  static toggleInEditor(editor: Editor, markName: string): void {
    const edit = CriticMarkup.toggle(editor.getText(), editor.getSelectedRange(), markName);
    editor.setTextInRange(edit.location, edit.length, edit.replacement);
    editor.setSelectedRange(...edit.selection);
    editor.activate();
  }

  static toggle(text: string, selection: textRange, markName: string): TextEdit {
    const mark = CriticMarkup.marks[markName];
    const found = CriticMarkup.markAround(text, selection, mark);
    if (found) return CriticMarkup.resolve(text, found, selection, mark);
    return CriticMarkup.wrap(text, selection, mark);
  }

  static menuItems(): MenuItem[] {
    return Object.entries(CriticMarkup.marks).map(([value, { label }]) => ({ type: "button", data: { name: label, value } }));
  }

  static innermostMarkName(text: string, selection: textRange): string | null {
    const around = Object.entries(CriticMarkup.marks)
      .map(([name, mark]) => ({ name, found: CriticMarkup.markAround(text, selection, mark) }))
      .filter((around): around is { name: string; found: CriticMarkFound } => around.found != null)
      .sort((a, b) => a.found.length - b.found.length);
    return around.length ? around[0].name : null;
  }

  static markAround(text: string, [start, length]: textRange, mark: CriticMark): CriticMarkFound | null {
    for (const match of text.matchAll(CriticMarkup.pattern(mark))) {
      const end = match.index + match[0].length;
      if (match.index <= start && start + length <= end) {
        const [whole, opening, inner] = match;
        return { location: match.index, length: whole.length, textStart: match.index + opening.length, inner };
      }
    }
    return null;
  }

  static pattern({ open, close }: CriticMark): RegExp {
    const escape = (delimiter: string) => delimiter.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(${escape(open)} ?)((?:(?!${escape(open)})[\\s\\S])*?) ?${escape(close)}`, "g");
  }

  static resolve(text: string, found: CriticMarkFound, selection: textRange, mark: CriticMark): TextEdit {
    if (mark.leaves == "nothing") return CriticMarkup.remove(text, found);
    if (mark.leaves == "newText") return CriticMarkup.acceptNewText(text, found, mark);
    if (found.inner == "") return CriticMarkup.remove(text, found);
    return CriticMarkup.unwrap(found, selection);
  }

  static unwrap({ location, length, textStart, inner }: CriticMarkFound, [start, selectedLength]: textRange): TextEdit {
    const keepInside = (position: number) => location + Math.min(Math.max(position - textStart, 0), inner.length);
    const newStart = keepInside(start);
    const newEnd = keepInside(start + selectedLength);
    return { location, length, replacement: inner, selection: [newStart, newEnd - newStart] };
  }

  static acceptNewText(text: string, found: CriticMarkFound, { middle }: { middle: string }): TextEdit {
    const at = found.inner.indexOf(middle);
    const newText = at < 0 ? found.inner : found.inner.slice(at + middle.length).replace(/^ /, "");
    if (newText == "") return CriticMarkup.remove(text, found);

    const { location, length } = found;
    return { location, length, replacement: newText, selection: [location, newText.length] };
  }

  static remove(text: string, { location, length }: CriticMarkFound): TextEdit {
    const end = location + length;
    const removed = text[end] == " " ? length + 1 : length;
    return { location, length: removed, replacement: "", selection: [location, 0] };
  }

  static wrap(text: string, [start, length]: textRange, { open, middle, close }: CriticMark): TextEdit {
    const selected = text.substr(start, length);
    if (middle) {
      const beforeCursor = length > 0 ? `${open} ${selected} ${middle} ` : `${open} `;
      return { location: start, length, replacement: `${open} ${selected} ${middle}  ${close}`, selection: [start + beforeCursor.length, 0] };
    }

    const opening = `${open} `;
    return { location: start, length, replacement: `${opening}${selected} ${close}`, selection: [start + opening.length, length] };
  }
}
