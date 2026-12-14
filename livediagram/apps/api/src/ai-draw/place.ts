// Where a create lands (docs/specs/024-agents/ai-drawing.md "Create"; blueprint ai-drawing.md "Placing a create"): the
// graph laid out by the graph engine in the tab's own theme and line style, then moved as one drawing to its area (the
// tab's origin when empty, inside a selected empty frame, else right of the content), its ids made free on the tab,
// and handed to the changeset engine as `add` operations of whole elements, so a create is a changeset like any edit.
// Pure.
import { AI_DRAW_PLACE_GAP_PX, aiDrawEmptyFrame } from '@livediagram/api-schema';
import {
  bpmnKindOf,
  buildGraphTab,
  isBoxed,
  isBpmnSymbol,
  type Element,
  type GraphInput,
  type Tab,
} from '@livediagram/document';
import type { EditOperation } from '@livediagram/edit-operations';

// Room inside a frame: its heading band above, padding on the other sides.
const FRAME_HEADING_PX = 56;
const FRAME_PAD_PX = 32;
// Fields whose text is a person's words, never an element id, so renaming ids leaves them alone.
const WORD_FIELDS = new Set([
  'label',
  'note',
  'text',
  'title',
  'subtitle',
  'description',
  'tech',
  'role',
]);

type Rect = { x: number; y: number; width: number; height: number };

/** The boxed elements' extent, or null for none. */
export function extentOf(elements: readonly Element[]): Rect | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    if (!isBoxed(el)) continue;
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + el.width);
    maxY = Math.max(maxY, el.y + el.height);
  }
  return minX === Infinity ? null : { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** The line style most of the tab's pinned arrows wear, or null on a tab with none. */
export function tabLineStyle(tab: Pick<Tab, 'elements'>): 'angled' | 'curved' | 'straight' | null {
  const counts = new Map<string, number>();
  for (const el of tab.elements) {
    if (el.type !== 'arrow' || el.from.kind !== 'pinned' || el.to.kind !== 'pinned') continue;
    const style = el.arrowStyle ?? 'straight';
    counts.set(style, (counts.get(style) ?? 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  return top ? (top[0] as 'angled' | 'curved' | 'straight') : null;
}

/** An empty frame or lane the selection names alone: where a new drawing goes. */
export function emptyFrameOf(
  tab: Pick<Tab, 'elements'>,
  selection: readonly string[],
): Element | null {
  return aiDrawEmptyFrame(tab.elements, selection);
}

// Every string in an element that names a renamed id, renamed; a person's words are never touched.
function renamed(value: unknown, ids: ReadonlyMap<string, string>, key = ''): unknown {
  if (typeof value === 'string')
    return !WORD_FIELDS.has(key) && ids.has(value) ? ids.get(value) : value;
  if (Array.isArray(value)) return value.map((v) => renamed(v, ids, key));
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, renamed(v, ids, k)]),
    );
  return value;
}

// The drawing moved by a delta: a box moves; an arrow's free ends move (its bends are offsets from them).
export function shifted(el: Element, dx: number, dy: number): Element {
  if (el.type !== 'arrow') return { ...el, x: el.x + dx, y: el.y + dy };
  const end = (e: typeof el.from) => (e.kind === 'free' ? { ...e, x: e.x + dx, y: e.y + dy } : e);
  return { ...el, from: end(el.from), to: end(el.to) };
}

export type PlacedCreate = {
  operations: EditOperation[];
  /** The ids the drawing's elements take on the tab. */
  created: string[];
};

/** The graph as `add` operations on the tab: laid out, in the tab's look, at its area, its ids free. `bpmn` marks the
 *  nodes the AI named a BPMN symbol for. */
export function placeGraph(
  tab: Tab,
  graph: GraphInput,
  opts: { bpmn?: ReadonlyMap<string, string>; frameId?: string | null } = {},
): PlacedCreate {
  const marks = opts.bpmn ?? new Map<string, string>();
  const lines = graph.lines ?? tabLineStyle(tab) ?? undefined;
  // A BPMN node is laid out as the kind it draws as, so the layout sizes the right shape.
  const input: GraphInput = {
    ...graph,
    ...(lines ? { lines } : {}),
    nodes: graph.nodes.map((n) => {
      const symbol = marks.get(n.id);
      return symbol && isBpmnSymbol(symbol) ? { ...n, shape: bpmnKindOf(symbol) } : n;
    }),
  };
  const built = buildGraphTab('ai-draw', 'AI', input, tab.theme).elements.map((el) => {
    const symbol = marks.get(el.id);
    return symbol && el.type === 'shape' ? ({ ...el, bpmn: symbol } as Element) : el;
  });
  // Ids the tab already uses take the next free suffix; every reference to them follows.
  const taken = new Set(tab.elements.map((el) => el.id));
  const ids = new Map<string, string>();
  for (const el of built) {
    if (!taken.has(el.id)) {
      taken.add(el.id);
      continue;
    }
    let n = 2;
    while (taken.has(`${el.id}-${n}`)) n += 1;
    ids.set(el.id, `${el.id}-${n}`);
    taken.add(`${el.id}-${n}`);
  }
  const drawing = ids.size ? built.map((el) => renamed(el, ids) as Element) : built;
  const extent = extentOf(drawing) ?? { x: 0, y: 0, width: 0, height: 0 };
  const content = extentOf(tab.elements);
  const frame = opts.frameId ? tab.elements.find((el) => el.id === opts.frameId) : undefined;
  const operations: EditOperation[] = [];
  let at: { x: number; y: number };
  if (frame && isBoxed(frame)) {
    at = { x: frame.x + FRAME_PAD_PX, y: frame.y + FRAME_HEADING_PX };
    const width = Math.max(frame.width, extent.width + FRAME_PAD_PX * 2);
    const height = Math.max(frame.height, extent.height + FRAME_HEADING_PX + FRAME_PAD_PX);
    if (width !== frame.width || height !== frame.height)
      operations.push({ op: 'set', target: frame.id, fields: { width, height } });
  } else if (content) {
    at = { x: content.x + content.width + AI_DRAW_PLACE_GAP_PX, y: content.y };
  } else {
    at = { x: extent.x, y: extent.y };
  }
  const dx = Math.round(at.x - extent.x);
  const dy = Math.round(at.y - extent.y);
  const placed = drawing.map((el) => (dx || dy ? shifted(el, dx, dy) : el));
  // In the graph engine's order, which puts each frame behind what it holds.
  for (const el of placed) operations.push({ op: 'add', element: el });
  return { operations, created: placed.map((el) => el.id) };
}
