// What Find & Replace reads on a tab (docs/specs/007-editor/find-and-replace.md "What it searches"; blueprint
// "Behaviour and state"): each searched text of each element, in element order then field order, with what the list
// calls it and whether Replace must pass it over. Never a comment, a name, alt text or text inside an image. Pure.
import {
  elementKindLabel,
  elementSupportsText,
  type Element,
  type Tab,
} from '@livediagram/document';
import { lockedElementIds } from '@/lib/locked-element-ids';

export type FindReplaceField = 'pageTitle' | 'pageSubtitle' | 'label' | 'cell' | 'code' | 'note';

/** Why Replace passes a text over: a lock (the element's, its layer's or the tab's), or a table a Sheet fills. */
export type FindReplaceHeld = 'locked' | 'linked' | null;

export type FindReplaceTarget = {
  tabId: string;
  elementId: string;
  field: FindReplaceField;
  // A table cell's row and column; absent for every other field.
  cell?: { r: number; c: number };
  text: string;
  // What the list calls it ("Square", "Arrow label", "Card title", "Table cell").
  kind: string;
  held: FindReplaceHeld;
  // Its place among the tab's targets, so two matches compare by where they are.
  order: number;
};

const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

/** The word a row shows for a field of an element. */
export function fieldWord(el: Element, field: FindReplaceField): string {
  const kind = elementKindLabel(el);
  switch (field) {
    case 'label':
      return el.type === 'arrow' ? 'Arrow label' : kind;
    case 'pageTitle':
      return `${kind} title`;
    case 'pageSubtitle':
      return `${kind} subtitle`;
    case 'cell':
      return 'Table cell';
    case 'code':
      return kind;
    case 'note':
      return 'Note';
  }
}

function targetsOfElement(
  tabId: string,
  el: Element,
  held: FindReplaceHeld,
  out: FindReplaceTarget[],
): void {
  const push = (field: FindReplaceField, text: string | null, cell?: { r: number; c: number }) => {
    if (text === null) return;
    out.push({
      tabId,
      elementId: el.id,
      field,
      ...(cell ? { cell } : {}),
      text,
      kind: fieldWord(el, field),
      held,
      order: out.length,
    });
  };
  const bag = el as { pageTitle?: unknown; pageSubtitle?: unknown; code?: unknown; note?: unknown };
  if (el.type === 'shape') {
    push('pageTitle', str(bag.pageTitle));
    push('pageSubtitle', str(bag.pageSubtitle));
  }
  // An image's label mirrors its alt text, and a link card's is the page it links to: neither is searched.
  if (elementSupportsText(el)) push('label', str((el as { label?: unknown }).label));
  if (el.type === 'table' && Array.isArray(el.cells)) {
    el.cells.forEach((row, r) => {
      if (!Array.isArray(row)) return;
      row.forEach((cell, c) => push('cell', str(cell), { r, c }));
    });
  }
  if (el.type === 'shape') push('code', str(bag.code));
  push('note', str(bag.note));
}

const cache = new WeakMap<Tab, FindReplaceTarget[]>();

/** Every searched text on a tab. Kept per tab object: a tab is never changed in place, so an edit makes a new one and
 *  a tab nobody touched is read once. */
export function targetsOfTab(tab: Tab): FindReplaceTarget[] {
  const hit = cache.get(tab);
  if (hit) return hit;
  const out: FindReplaceTarget[] = [];
  const locked = tab.locked === true ? null : lockedElementIds(tab.elements, tab.layers);
  for (const el of tab.elements) {
    const held: FindReplaceHeld =
      locked === null || locked.has(el.id)
        ? 'locked'
        : el.type === 'table' && el.chartSheetSource
          ? 'linked'
          : null;
    targetsOfElement(tab.id, el, held, out);
  }
  cache.set(tab, out);
  return out;
}
