// A Rows board's own keys (docs/specs/026-plan/board-layouts.md "Moving rows"), as a pure function of its sections:
// Up and Down move focus to the row above or below, across sections (folded ones passed over); Shift+Left/Right moves
// the card to the section before or after (folded ones included); Left and Right alone do nothing, a row having no
// neighbour beside it. Every other key is the board's own (plan-board-keys.ts): Enter, Delete, N, Shift+Up/Down,
// Shift+Space.
import { drawnRows, sectionOf, type RowSection } from './rows-sections';

export type RowsKeyAction =
  // `laneKey`: the section the row is in, as a card holding several values has a row in each.
  | { kind: 'focus'; itemId: string; laneKey: string }
  | { kind: 'section'; from: RowSection; to: RowSection }
  // Nothing to do, and the key goes no further (the board's own arrows would move across columns).
  | { kind: 'stay' }
  // The board's own keys take it.
  | { kind: 'pass' };

export function rowsKey(
  sections: readonly RowSection[],
  folded: ReadonlySet<string>,
  itemId: string,
  key: string,
  shift: boolean,
  // The section of the focused row; absent, the first the card is in.
  sectionKey?: string,
): RowsKeyAction {
  const arrow =
    key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight';
  if (!arrow) return { kind: 'pass' };
  const sideways = key === 'ArrowLeft' || key === 'ArrowRight';
  if (shift && !sideways) return { kind: 'pass' };
  if (!shift && sideways) return { kind: 'stay' };
  const at = sectionOf(sections, itemId, sectionKey);
  if (shift) {
    const to = sections[at + (key === 'ArrowLeft' ? -1 : 1)];
    return at >= 0 && to ? { kind: 'section', from: sections[at]!, to } : { kind: 'stay' };
  }
  const rows = drawnRows(sections, folded);
  const i = rows.findIndex((r) => r.itemId === itemId && r.section === sections[at]);
  const next = i < 0 ? undefined : rows[i + (key === 'ArrowUp' ? -1 : 1)];
  return next
    ? { kind: 'focus', itemId: next.itemId, laneKey: next.section.laneKey }
    : { kind: 'stay' };
}

// The row that takes focus once a card has gone to the Trash: the next in its section, else the one before it there,
// else the nearest drawn one below, then above; null when no other row is drawn.
export function rowAfterTrash(
  sections: readonly RowSection[],
  folded: ReadonlySet<string>,
  itemId: string,
  sectionKey?: string,
): string | null {
  const section = sections[sectionOf(sections, itemId, sectionKey)];
  // Its rows in other sections go too.
  const rows = drawnRows(sections, folded);
  const at = rows.findIndex((r) => r.itemId === itemId && r.section === section);
  const other = (r: { itemId: string }) => r.itemId !== itemId;
  const below = at < 0 ? undefined : rows.slice(at).find(other);
  const above = at < 0 ? undefined : rows.slice(0, at).findLast(other);
  const next =
    below && (below.section === section || above?.section !== section) ? below : (above ?? below);
  return next?.itemId ?? null;
}
