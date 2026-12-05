class CriticMarkup {
  static marks = {
    highlight: { label: "Highlight", open: "{==", close: "==}", leaves: "text" },
    comment: { label: "Comment", open: "{>>", close: "<<}", leaves: "text" },
    addition: { label: "Addition", open: "{++", close: "++}", leaves: "text" },
    deletion: { label: "Deletion", open: "{--", close: "--}", leaves: "nothing" },
    substitution: { label: "Substitution", open: "{~~", middle: "~>", close: "~~}", leaves: "newText" },
  };

  static toggleInEditor(editor, markName) {
    const edit = CriticMarkup.toggle(editor.getText(), editor.getSelectedRange(), markName);
    editor.setTextInRange(edit.location, edit.length, edit.replacement);
    editor.setSelectedRange(...edit.selection);
    editor.activate();
  }

  static toggle(text, selection, markName) {
    const mark = CriticMarkup.marks[markName];
    const found = CriticMarkup.markAround(text, selection, mark);
    if (found) return CriticMarkup.resolve(text, found, selection, mark);
    return CriticMarkup.wrap(text, selection, mark);
  }

  /**
   * @returns {MenuItem[]}
   */
  static menuItems() {
    return Object.entries(CriticMarkup.marks).map(([value, { label }]) => ({ type: "button", data: { name: label, value } }));
  }

  static innermostMarkName(text, selection) {
    const around = Object.entries(CriticMarkup.marks)
      .map(([name, mark]) => ({ name, found: CriticMarkup.markAround(text, selection, mark) }))
      .filter(({ found }) => found)
      .sort((a, b) => a.found.length - b.found.length);
    return around.length ? around[0].name : null;
  }

  static markAround(text, [start, length], mark) {
    for (const match of text.matchAll(CriticMarkup.pattern(mark))) {
      const end = match.index + match[0].length;
      if (match.index <= start && start + length <= end) {
        const [whole, opening, inner] = match;
        return { location: match.index, length: whole.length, textStart: match.index + opening.length, inner };
      }
    }
    return null;
  }

  static pattern({ open, close }) {
    const escape = (delimiter) => delimiter.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(${escape(open)} ?)((?:(?!${escape(open)})[\\s\\S])*?) ?${escape(close)}`, "g");
  }

  static resolve(text, found, selection, mark) {
    if (mark.leaves == "nothing") return CriticMarkup.remove(text, found);
    if (mark.leaves == "newText") return CriticMarkup.acceptNewText(text, found, mark);
    if (found.inner == "") return CriticMarkup.remove(text, found);
    return CriticMarkup.unwrap(found, selection);
  }

  static unwrap({ location, length, textStart, inner }, [start, selectedLength]) {
    const keepInside = (position) => location + Math.min(Math.max(position - textStart, 0), inner.length);
    const newStart = keepInside(start);
    const newEnd = keepInside(start + selectedLength);
    return { location, length, replacement: inner, selection: [newStart, newEnd - newStart] };
  }

  static acceptNewText(text, found, { middle }) {
    const at = found.inner.indexOf(middle);
    const newText = at < 0 ? found.inner : found.inner.slice(at + middle.length).replace(/^ /, "");
    if (newText == "") return CriticMarkup.remove(text, found);

    const { location, length } = found;
    return { location, length, replacement: newText, selection: [location, newText.length] };
  }

  static remove(text, { location, length }) {
    const end = location + length;
    const removed = text[end] == " " ? length + 1 : length;
    return { location, length: removed, replacement: "", selection: [location, 0] };
  }

  static wrap(text, [start, length], { open, middle, close }) {
    const selected = text.substr(start, length);
    if (middle) {
      const beforeCursor = length > 0 ? `${open} ${selected} ${middle} ` : `${open} `;
      return { location: start, length, replacement: `${open} ${selected} ${middle}  ${close}`, selection: [start + beforeCursor.length, 0] };
    }

    const opening = `${open} `;
    return { location: start, length, replacement: `${opening}${selected} ${close}`, selection: [start + opening.length, length] };
  }
}
