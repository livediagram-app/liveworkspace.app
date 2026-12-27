// Compare Versions' model (docs/specs/013-workspace/compare-versions.md "How a change is drawn", "One diff"; blueprint
// CV2, CV3): the CLI tab diff's entries (`tabChanges`, @livediagram/document-views), each classified into the kinds the
// view marks, with the box it sits in and its words for the list. Pure, so the list, the marks and the tests read one
// computation.
import {
  arrowRoutePoints,
  drawnBounds,
  isBoxed,
  type Element,
  type Tab,
} from '@livediagram/document';
import { tabChanges, type TabChange, type TabFieldChange } from '@livediagram/document-views';

/** The kinds a change is marked as, in the order an element wears its badges. */
export const MARK_KINDS = [
  'added',
  'removed',
  'moved',
  'resized',
  'relabelled',
  'restyled',
  'changed',
] as const;
export type MarkKind = (typeof MARK_KINDS)[number];

export type Box = { x: number; y: number; width: number; height: number };
export type Pt = { x: number; y: number };

/** One row of the change list and its marks (CV3). */
export type CompareEntry = {
  id: string;
  op: TabChange['op'];
  kinds: MarkKind[];
  // The element's kind and label, as the CLI names them.
  kind: string;
  label: string | null;
  // What changed, in words, one per field ("Moved", "Label “Pay” → “Payment”").
  words: string[];
  // Where it is in To (in From for a removal); null when it has no box to draw.
  box: Box | null;
  // Where it was in From, for a move.
  fromBox: Box | null;
  // An arrow's drawn route (To's, or From's for a removal), so its mark follows the line.
  route: Pt[] | null;
};

// The CLI diff's field for each kind; every other field is `changed` (CV2).
const FIELD_KINDS: Record<string, MarkKind> = {
  moved: 'moved',
  resized: 'resized',
  label: 'relabelled',
  restyled: 'restyled',
};

/** CV2: `+` added, `-` removed; a `~` change's fields in MARK_KINDS order, anything else `changed` once. */
export function classifyChange(change: Pick<TabChange, 'op' | 'changes'>): MarkKind[] {
  if (change.op === '+') return ['added'];
  if (change.op === '-') return ['removed'];
  const kinds = new Set<MarkKind>(change.changes.map((c) => FIELD_KINDS[c.field] ?? 'changed'));
  return MARK_KINDS.filter((k) => kinds.has(k));
}

const quoted = (value: unknown): string =>
  typeof value === 'string' && value !== '' ? `“${value}”` : 'none';

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

// What a person calls the stored fields the CLI's diff only counts ("+1 other field"). A field not named here reads as
// its own name spelt out ("Page subtitle changed").
const FIELD_NAMES: Record<string, string> = {
  cells: 'Table cells',
  cellStyles: 'Cell styles',
  colWidths: 'Column widths',
  rowHeights: 'Row heights',
  pieSlices: 'Chart data',
  lineSeries: 'Chart data',
  lineCategories: 'Chart data',
  checklistItems: 'Checklist',
  conceptRows: 'Rows',
  sequenceParticipants: 'Participants',
  sequenceMessages: 'Messages',
  sankeyFlows: 'Flows',
  sankeyNodes: 'Flows',
  processSteps: 'Steps',
  navLinks: 'Menu',
  legendItems: 'Legend',
  agendaItems: 'Agenda',
  qaNotes: 'Questions',
  ideaCards: 'Ideas',
  richText: 'Text formatting',
  noteRich: 'Note formatting',
  imageId: 'Picture',
  layerId: 'Layer',
  curvePoints: 'Route',
  from: 'Where it joins',
  to: 'Where it joins',
};

const spelt = (field: string): string =>
  capital(field.replace(/([a-z])([A-Z])/g, (_, a: string, b: string) => `${a} ${b.toLowerCase()}`));

// Up to three names, then how many more, so a rework of one element stays one line.
const NAMES_SHOWN = 3;

function otherWords(fields: readonly string[]): string {
  const names = [...new Set(fields.map((field) => FIELD_NAMES[field] ?? spelt(field)))];
  const [first, ...rest] = names.slice(0, NAMES_SHOWN);
  const more = names.length - NAMES_SHOWN;
  return `${[first, ...rest.map((n) => n.charAt(0).toLowerCase() + n.slice(1)), ...(more > 0 ? [`${more} more`] : [])].join(', ')} changed`;
}

/** A field change in the list's words. */
export function fieldWords(change: TabFieldChange): string {
  switch (change.field) {
    case 'moved':
      return 'Moved';
    case 'resized':
      return 'Resized';
    case 'restyled':
      return 'Restyled';
    case 'rotated':
      return 'Rotated';
    case 'label':
      return `Label ${quoted(change.before)} → ${quoted(change.after)}`;
    // A link prints as the CLI addresses it, by id.
    case 'link':
      return `Link ${change.before === 'none' ? 'added' : change.after === 'none' ? 'removed' : 'changed'}`;
    case 'other':
      return otherWords(change.after as string[]);
    default:
      return capital(change.text);
  }
}

function entryWords(change: TabChange): string[] {
  if (change.op === '+') return ['Added'];
  if (change.op === '-') return ['Removed'];
  return change.changes.map(fieldWords);
}

// The box around it as it is drawn, so a turned element's ring goes round it.
function boxOf(el: Element | undefined): Box | null {
  if (!el || el.type === 'arrow') return null;
  if (isBoxed(el)) return drawnBounds(el);
  const b = el as { x?: unknown; y?: unknown; width?: unknown; height?: unknown };
  return typeof b.x === 'number' &&
    typeof b.y === 'number' &&
    typeof b.width === 'number' &&
    typeof b.height === 'number'
    ? { x: b.x, y: b.y, width: b.width, height: b.height }
    : null;
}

function routeOf(el: Element | undefined, elements: Element[]): Pt[] | null {
  if (!el || el.type !== 'arrow') return null;
  try {
    const pts = arrowRoutePoints(el, elements);
    return pts.length >= 2 ? pts : null;
  } catch {
    // An end that resolves nowhere (CV16): listed, not drawn.
    return null;
  }
}

function boundsOf(route: Pt[]): Box {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of route) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** CV3: every change between two versions of a tab, with its kinds, words, box and route. */
export function compareEntries(from: Tab, to: Tab): CompareEntry[] {
  const changes = tabChanges(from, to);
  if (changes.length === 0) return [];
  const fromById = new Map(from.elements.map((el) => [el.id, el]));
  const toById = new Map(to.elements.map((el) => [el.id, el]));
  return changes.map((change) => {
    const kinds = classifyChange(change);
    const removed = change.op === '-';
    const el = removed ? fromById.get(change.id) : toById.get(change.id);
    const route = routeOf(el, removed ? from.elements : to.elements);
    const box = route ? boundsOf(route) : boxOf(el);
    return {
      id: change.id,
      op: change.op,
      kinds,
      kind: change.kind,
      label: change.label,
      words: entryWords(change),
      box,
      fromBox: kinds.includes('moved') ? boxOf(fromById.get(change.id)) : null,
      route,
    };
  });
}

/** The words a list row and the picture's name read for a count of changes. */
export function changeCount(n: number): string {
  return n === 1 ? '1 change' : `${n} changes`;
}
