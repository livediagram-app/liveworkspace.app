# Rich-text notes

The per-element **note** (`note?` on every boxed element, opened from the
element menu's Resources band or the on-element note badge, see
[Assigned actions](../012-collaboration/assigned-actions.md))
is a **small rich-text design**: a note is often the place a reviewer writes
several points, a checklist of caveats, or a link to the source material, and
a plain-text paragraph in a small popover is too cramped for that.

## It reuses the label runs model, it does not invent a second one

Element labels already carry per-range formatting as **runs**
([Canvas and palette](../008-canvas/canvas-and-palette.md), `rich-text.ts` in
`@livesites/design`): an array of `{ text, …deltas }` slices plus a
plain-text mirror on the element. Notes use exactly that model, so there is
one formatting algebra, one contentEditable ↔ runs bridge, and **no HTML is
ever stored or rendered**: the runs are painted as React spans, which closes
the stored-XSS door a "just keep the innerHTML" design would open.

Two run attributes serve notes, `link` and `heading`. Both are optional, so a
run without them renders as plain text:

```ts
type TextRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  size?: 'sm' | 'md' | 'lg';
  color?: string;
  link?: string; // http/https/mailto only, validated by normaliseUrl
  heading?: RunHeading; // 1 | 2 | 3, line-level emphasis across whole lines
};
```

`heading` is an inline attribute applied to **every character of the lines the
selection touches**, the same trick lists already use (a list is literal `• `
/ `1. ` prefix text, not a block node). Keeping the model flat is what lets
the note reuse the label editor's offset mapping unchanged. The label toolbar
exposes `heading` through the block-type picker (`BlockTypePicker`)
and does not expose `link`; nothing stops a label from carrying one.

## Data model

`noteRich?: TextRun[]` sits beside `note?: string` on every boxed element
(`isBoxed`: shape, text, sticky, image, freehand, table, link-card,
video), mirroring how `richText` sits beside `label`:

- **`note` stays the plain-text mirror**, always `=== runsPlainText(noteRich)`.
  Everything that reads a note (the badge's "has a note" test, the
  menu's Add / Edit Note label, search, the JSON round-trip, the
  MCP and API payloads) reads the mirror alone.
- **`noteRich` is absent when the note carries no formatting** (no runs, or a
  single delta-free run). A note without formatting stores only `note`.
- Committing an empty note strips **both** fields.

Note edits run through the editor's history `commit`, so undo / redo treat
them like any other element edit.
