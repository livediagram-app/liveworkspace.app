// Where a Dashboard slot's grip sits (docs/specs/026-plan/plan-tabs.md "Moving a slot", Work Tracker 1996): inside the
// slot, 4 px in from its left edge, vertically centred on the header row of what the slot holds, in a left gutter the
// content keeps for it. The slot sets `--slot-grip` (the gutter, 28 px) only while an Editor's grip is drawn, and each
// header row reads it for its left padding in place of its own, so a Viewer's slot, a board on its own tab and the
// canvas keep their padding. Nothing here is negative: the grip never reaches over the slot's border or the gap.

// The gutter: the grip's 20 px, 4 px in, and 4 px of air before the title.
export const SLOT_GRIP_GUTTER = '1.75rem';
export const SLOT_GRIP_VAR = '--slot-grip';

// A p-4 body's left padding (a metric tile, a figure, a note, a card): the gutter in a slot with a grip, else 16 px.
export const SLOT_GRIP_PAD = 'pl-[var(--slot-grip,1rem)]';

// What heads the slot's content, for where its header row is.
// `header`: a board's slim 40 px header (a board in a slot is simplified), a Sheet's or a visualisation's 40 px header. `tile`: a p-4 body whose
// first row is a 28 px glyph row (a metric, a figure) or a heading (a note, a card), and an empty slot's corner.
// `title`: a Title, its one line centred in the slot.
export type GripBand = 'header' | 'tile' | 'title';

// The grip's box: 20 px wide, 4 px in, as tall as the header row and level with it.
export const GRIP_BOX: Record<GripBand, string> = {
  header: 'left-1 top-0 h-10 w-5',
  // A compact tile (MetricTile's `data-metric-compact`) centres its header row in the slot, so the grip does too.
  tile: 'left-1 top-4 h-7 w-5 group-has-[[data-metric-compact]]/slot:top-0 group-has-[[data-metric-compact]]/slot:h-full',
  title: 'left-1 inset-y-0 w-5',
};
