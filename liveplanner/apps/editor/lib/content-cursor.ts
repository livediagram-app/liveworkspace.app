// A cursor on a Board or a Sheet tab (docs/specs/012-collaboration/README.md "Cursors on board and sheet tabs"): the
// page is a DOM scroller, not a canvas, and two screens lay it out differently (a narrower window, a collapsed
// column, a Sheet at another zoom). So a cursor is sent as the card or column under it and where within that box,
// and as the point in the page's content, in its layout px at a zoom of 1 (scroll included, so it is the same point
// however far either person has scrolled). The receiver puts it on its own copy of that card or column, else at the
// point. Pure over the DOM it is handed.

/** A card (`card:<id>`) or a column (`column:<id>`), and the point within its box as fractions of its size. */
export type CursorAnchor = { id: string; fx: number; fy: number };

export type ContentCursor = { x: number; y: number; anchor?: CursorAnchor };

type Boxed = Pick<HTMLElement, 'getBoundingClientRect' | 'offsetWidth'>;

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

// Screen px per layout px of `el`, from a CSS transform; 1 without one.
function scaleOf(el: Boxed): number {
  const w = el.getBoundingClientRect().width;
  return el.offsetWidth > 0 && w > 0 ? w / el.offsetWidth : 1;
}

/** A screen point in `content`'s layout px at a zoom of 1 (`zoom`: a Sheet's own, drawn into its layout). */
export function pointInContent(
  content: Boxed,
  client: { x: number; y: number },
  zoom = 1,
): { x: number; y: number } {
  const r = content.getBoundingClientRect();
  const k = scaleOf(content) * (zoom > 0 ? zoom : 1);
  return { x: (client.x - r.left) / k, y: (client.y - r.top) / k };
}

/** The card or column under `target`, as an anchor id, or null. */
function anchorIdOf(target: Element | null, content: Element): { id: string; el: Element } | null {
  const card = target?.closest('[data-plan-card]');
  if (card && content.contains(card))
    return { id: `card:${card.getAttribute('data-plan-card')}`, el: card };
  const column = target?.closest('[data-plan-column]');
  if (column && content.contains(column)) {
    return { id: `column:${column.getAttribute('data-plan-column')}`, el: column };
  }
  return null;
}

/** What to send for a pointer at `client` over `target` in `content`. */
export function cursorInContent(
  content: Boxed & Element,
  client: { x: number; y: number },
  target: Element | null,
  zoom = 1,
): ContentCursor {
  const at = pointInContent(content, client, zoom);
  const hit = anchorIdOf(target, content);
  if (!hit) return at;
  const r = hit.el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return at;
  return {
    ...at,
    anchor: {
      id: hit.id,
      fx: clamp01((client.x - r.left) / r.width),
      fy: clamp01((client.y - r.top) / r.height),
    },
  };
}

/** The element an anchor names inside `content`, or null when this screen does not show it. */
export function anchorElementIn(content: ParentNode, id: string): Element | null {
  const sep = id.indexOf(':');
  if (sep < 0) return null;
  const kind = id.slice(0, sep);
  const value = CSS.escape(id.slice(sep + 1));
  if (kind === 'card') return content.querySelector(`[data-plan-card="${value}"]`);
  if (kind === 'column') return content.querySelector(`[data-plan-column="${value}"]`);
  return null;
}

/** Where a peer's cursor goes in `content`, in its layout px (the overlay's own space): on this screen's copy of
 * its card or column, else at its point. */
export function placeInContent(
  content: Boxed & ParentNode,
  cursor: ContentCursor,
  zoom = 1,
): { x: number; y: number } {
  const z = zoom > 0 ? zoom : 1;
  const el = cursor.anchor ? anchorElementIn(content, cursor.anchor.id) : null;
  if (el && cursor.anchor) {
    const r = el.getBoundingClientRect();
    const c = content.getBoundingClientRect();
    const k = scaleOf(content);
    return {
      x: (r.left + cursor.anchor.fx * r.width - c.left) / k,
      y: (r.top + cursor.anchor.fy * r.height - c.top) / k,
    };
  }
  return { x: cursor.x * z, y: cursor.y * z };
}

/** A peer's `anchor` as sent, or undefined when it is not one. */
export function anchorOf(v: unknown): CursorAnchor | undefined {
  const a = v as Partial<CursorAnchor> | null | undefined;
  if (!a || typeof a !== 'object') return undefined;
  if (typeof a.id !== 'string' || a.id.length === 0 || a.id.length > 300) return undefined;
  if (typeof a.fx !== 'number' || typeof a.fy !== 'number') return undefined;
  if (!Number.isFinite(a.fx) || !Number.isFinite(a.fy)) return undefined;
  return { id: a.id, fx: clamp01(a.fx), fy: clamp01(a.fy) };
}
