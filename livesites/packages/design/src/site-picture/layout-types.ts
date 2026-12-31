// What laying a box out gives (docs/specs/030-site/site-picture.md "How it draws"): its size, what it holds and where.
import type { BoxNode } from './box-tree';
import type { Style } from './style';

/** Words on one line: `y` is the baseline. */
export type Run = { text: string; x: number; y: number; width: number; style: Style };
/** An inline box's part on one line (a highlighted word, a chip). */
export type Fragment = { style: Style; x: number; y: number; w: number; h: number };
export type Placed = { box: Box; x: number; y: number };
/** A box out of the flow, waiting for the positioned box that holds it: its place in the flow, from this box. */
export type Waiting = { node: BoxNode; x: number; y: number };
export type Box = {
  node: BoxNode;
  w: number;
  h: number;
  kids: Placed[];
  runs: Run[];
  fragments: Fragment[];
  waiting: Waiting[];
  /** The first line's baseline from the top; null when it holds no words. */
  baseline: number | null;
};
/** What a formatting context lays out inside a box's padding, from its top left. */
export type Inside = {
  kids: Placed[];
  runs?: Run[];
  fragments?: Fragment[];
  waiting?: Waiting[];
  height: number;
};

/** The room a box's content has: its width, its height when known, and the least height it fills. */
export type Room = { w: number; h: number | null; least: number };

export type Edges = { top: number; right: number; bottom: number; left: number };
const SIDES = ['top', 'right', 'bottom', 'left'] as const;

const edges = (read: (side: (typeof SIDES)[number]) => number): Edges => ({
  top: read('top'),
  right: read('right'),
  bottom: read('bottom'),
  left: read('left'),
});

export const bordersOf = (s: Style): Edges =>
  edges((side) => {
    const style = s.get(`border-${side}-style`);
    if (!style || style === 'none') return 0;
    // A border is whole pixels, one at least, as a browser draws it.
    const w = s.px(`border-${side}-width`) ?? 0;
    return w > 0 ? Math.max(1, Math.floor(w)) : 0;
  });

/** Padding and border together. */
export function padsOf(s: Style, base: number): Edges {
  const b = bordersOf(s);
  return edges((side) => b[side] + (s.px(`padding-${side}`, base) ?? 0));
}

export type Margins = { [K in keyof Edges]: number | 'auto' };
export const marginsOf = (s: Style, base: number): Margins => {
  const read = (side: (typeof SIDES)[number]) =>
    s.get(`margin-${side}`) === 'auto' ? 'auto' : (s.px(`margin-${side}`, base) ?? 0);
  return { top: read('top'), right: read('right'), bottom: read('bottom'), left: read('left') };
};
export const px = (m: number | 'auto') => (m === 'auto' ? 0 : m);

/** `width / height` from `aspect-ratio`, or null. */
export function ratioOf(s: Style): number | null {
  const v = s.get('aspect-ratio');
  if (!v || v === 'auto') return null;
  const [a, b] = v.split('/').map(Number);
  const r = a! / (b ?? 1);
  return Number.isFinite(r) && r > 0 ? r : null;
}

/** `n` held to a property pair's least and most (`min-width`, `max-width`). */
export function clamped(n: number, s: Style, axis: 'width' | 'height', base?: number): number {
  const most = s.px(`max-${axis}`, base);
  const least = s.px(`min-${axis}`, base);
  return Math.max(least ?? 0, most === null ? n : Math.min(n, most));
}
