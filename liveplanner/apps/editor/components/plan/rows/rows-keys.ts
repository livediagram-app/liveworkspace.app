// A Rows board's own keys (docs/specs/026-plan/board-layouts.md "Moving rows"), as a pure function of its sections:
// Up and Down move focus to the row above or below, across sections (folded ones passed over); Shift+Left/Right moves
// the card to the section before or after (folded ones included); Left and Right alone do nothing, a row having no
// neighbour beside it. Every other key is the board's own (plan-board-keys.ts): Enter, Delete, N, Shift+Up/Down,
// Shift+Space.
import { drawnRowIds, sectionOf, type RowSection } from './rows-sections';

export type RowsKeyAction =
  | { kind: 'focus'; itemId: string }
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
): RowsKeyAction {
  const arrow =
    key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight';
  if (!arrow) return { kind: 'pass' };
  const sideways = key === 'ArrowLeft' || key === 'ArrowRight';
  if (shift && !sideways) return { kind: 'pass' };
  if (!shift && sideways) return { kind: 'stay' };
  if (shift) {
    const at = sectionOf(sections, itemId);
    const to = sections[at + (key === 'ArrowLeft' ? -1 : 1)];
    return at >= 0 && to ? { kind: 'section', from: sections[at]!, to } : { kind: 'stay' };
  }
  const ids = drawnRowIds(sections, folded);
  const i = ids.indexOf(itemId);
  const next = i < 0 ? undefined : ids[i + (key === 'ArrowUp' ? -1 : 1)];
  return next ? { kind: 'focus', itemId: next } : { kind: 'stay' };
}
