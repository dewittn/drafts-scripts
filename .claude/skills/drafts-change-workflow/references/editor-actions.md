# Editor actions: design for the next keystroke

Actions that change text in the editor (CriticMarkup, Bold and Italic, Select Around, Move Lines) get used in the middle of writing. Judge them by what the user can do right after the action runs, not only by whether the text comes out right. Before writing one, work through:

- **Cursor only, no selection.** Do something useful, usually inserting an empty mark with the cursor inside it. Never do nothing.
- **Where the cursor and selection land.** Leave them on the text the user will type into or restyle next. Removing bold selects the text that was inside it.
- **The edges.** Check line ends, list items, headings and the end of the draft. Removing `{--location--}` from `- **Where:** {--location--}` should leave `- **Where:** ` ready to type into.
- **Repeated presses.** A second run should toggle or move forward predictably, never drift. Move Lines used to select one more line on every press.

Put these cases in the checklist the user gets ("Test in Drafts" in SKILL.md). These actions have been refined almost entirely by how they feel in use. Claude never uses them, so working through these cases is the closest substitute.

<!-- dev-insights: 2026-11-25, drafts-scripts, CriticMarkup usability rounds (e3df5d1, d4b2002, 804b207, 053190f) -->
