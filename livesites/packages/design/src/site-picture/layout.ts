// The picture's layout (docs/specs/030-site/site-picture.md "How it draws"): every box sized and placed as CSS places it,
// for the parts of CSS a site's pages use: blocks, lines of words, flex rows and columns, grids, tables, and boxes
// positioned over them. A box is laid out once for each width and height asked of it.
import { isInline, isOut, type BoxNode } from './box-tree';
import { flexSizes, layoutFlex } from './layout-flex';
import { gridSizes, layoutGrid } from './layout-grid';
import { inlineSizes, layoutInline } from './layout-inline';
import { layoutTable, tableSizes } from './layout-table';
import {
  clamped,
  marginsOf,
  padsOf,
  px,
  ratioOf,
  type Box,
  type Inside,
  type Placed,
  type Room,
  type Waiting,
} from './layout-types';
import type { Style } from './style';
import type { Typesetter } from './type';

export type NaturalSize = (node: BoxNode) => { width: number; height: number } | null;
export type LayoutEngine = ReturnType<typeof createLayout>;

const isPositioned = (s: Style) => {
  const p = s.get('position');
  return p === 'relative' || p === 'absolute' || p === 'fixed' || p === 'sticky';
};
const FIT = new Set(['fit-content', 'max-content', 'min-content']);
const FIELD_LINE = 1.2;

export function createLayout(
  setter: Typesetter,
  natural: NaturalSize,
  /** Stops a picture that takes too long (site-picture.md "Limits"). */
  onBox: () => void = () => undefined,
) {
  /** How far a line of a style stands over and under its baseline. */
  const lineOf = (s: Style): { above: number; below: number } => {
    const m = setter.metrics(s.type);
    const lead = (s.line - m.ascent - m.descent) / 2;
    return { above: m.ascent + lead, below: m.descent + lead };
  };

  /** A leaf's own size, border box: a picture's by its file and its ratio, a field's by its type. */
  const leafSize = (n: BoxNode, w: number | null): { width: number; height: number } => {
    const s = n.style;
    const pads = padsOf(s, 0);
    const across = pads.left + pads.right;
    const down = pads.top + pads.bottom;
    const { tag } = n.el;
    if (tag === 'hr') return { width: w ?? 0, height: down };
    if (tag === 'input' || tag === 'select' || tag === 'textarea') {
      const type = n.el.attrs.get('type');
      if (type === 'checkbox' || type === 'radio') return { width: 13, height: 13 };
      const line = s.get('line-height') ? s.line : s.type.size * FIELD_LINE;
      const rows = tag === 'textarea' ? Number(n.el.attrs.get('rows') ?? 2) : 1;
      return { width: w ?? 200 + across, height: line * rows + down };
    }
    const own = natural(n) ?? { width: 300, height: 150 };
    const ratio = ratioOf(s) ?? own.width / Math.max(1, own.height);
    const h = s.px('height', n.holder?.px('height') ?? undefined);
    if (w === null) return { width: h === null ? own.width + across : h * ratio, height: h ?? 0 };
    // A ratio of its own is the whole box's; a file's is the picture's inside its padding.
    if (ratioOf(s) !== null) return { width: w, height: w / ratio };
    return { width: w, height: (w - across) / ratio + down };
  };

  /** The narrowest and widest a box can be, border box. */
  const sizesOf = (n: BoxNode): { min: number; max: number } => {
    if (n.sizes) return n.sizes;
    const s = n.style;
    const fixed = s.px('width');
    const hold = (v: number) => clamped(v, s, 'width');
    let sizes: { min: number; max: number };
    if (n.leaf) {
      const own = fixed ?? leafSize(n, null).width;
      // A width in per cent has no least of its own.
      const loose = /%/.test(`${s.get('width') ?? ''}${s.get('max-width') ?? ''}`);
      sizes = { min: loose ? 0 : hold(own), max: hold(own) };
    } else if (fixed !== null) sizes = { min: hold(fixed), max: hold(fixed) };
    else {
      const pads = padsOf(s, 0);
      const across = pads.left + pads.right;
      const inner = innerSizes(n);
      sizes = { min: hold(inner.min + across), max: hold(inner.max + across) };
    }
    n.sizes = sizes;
    return sizes;
  };

  /** The narrowest a box's content lets it be, whatever width it asks for: a flex item shrinks no further. */
  const leastOf = (n: BoxNode): number => {
    if (n.leaf) return sizesOf(n).min;
    const pads = padsOf(n.style, 0);
    return Math.min(sizesOf(n).min, innerSizes(n).min + pads.left + pads.right);
  };

  const innerSizes = (n: BoxNode): { min: number; max: number } => {
    const d = n.style.display;
    if (d.includes('flex')) return flexSizes(engine, n);
    if (d.includes('grid')) return gridSizes(engine, n);
    if (d === 'table') return tableSizes(engine, n);
    const flow = n.kids.filter((k) => !isOut(k));
    if (flow.length && flow.every(isInline)) return inlineSizes(engine, flow);
    let [min, max] = [0, 0];
    for (const k of flow) {
      const one = outerSizes(k);
      min = Math.max(min, one.min);
      max = Math.max(max, one.max);
    }
    return { min, max };
  };

  /** A box's sizes with its margins. */
  const outerSizes = (n: BoxNode): { min: number; max: number } => {
    const m = marginsOf(n.style, 0);
    const across = px(m.left) + px(m.right);
    const s = sizesOf(n);
    return { min: s.min + across, max: s.max + across };
  };

  /** The width a box takes when it is only as wide as it needs, in `room`. */
  const fitWidth = (n: BoxNode, room: number): number => {
    const own = n.style.px('width', room);
    const { min, max } = sizesOf(n);
    return clamped(own ?? Math.min(max, Math.max(min, room)), n.style, 'width', room);
  };

  /** A block's width in `room`: its own, only what it needs when it says so, else all of it. */
  const blockWidth = (n: BoxNode, room: number): number => {
    const word = n.style.get('width');
    const own = n.style.px('width', room);
    const m = marginsOf(n.style, room);
    if ((word && FIT.has(word)) || (own === null && (n.leaf || n.style.display === 'table')))
      if (n.el.tag !== 'hr') return fitWidth(n, room);
    return clamped(own ?? room - px(m.left) - px(m.right), n.style, 'width', room);
  };

  /** A block's place across its room: its own margins, `auto` taking what is left. */
  const acrossOf = (n: BoxNode, w: number, room: number): number => {
    const m = marginsOf(n.style, room);
    const free = room - w - px(m.left) - px(m.right);
    if (m.left === 'auto') return Math.max(0, m.right === 'auto' ? free / 2 : free);
    return px(m.left);
  };

  /** Blocks one under another, their touching margins merged; floats at either side. */
  const layoutBlocks = (n: BoxNode, room: Room): Inside => {
    const kids: Placed[] = [];
    const waiting: Waiting[] = [];
    let y = 0;
    let margin = 0;
    let beside: { left: number; right: number; foot: number } | null = null;
    for (const k of n.kids) {
      if (isOut(k)) {
        waiting.push({ node: k, x: 0, y: y + margin });
        continue;
      }
      const m = marginsOf(k.style, room.w);
      const top = Math.max(margin, px(m.top));
      if (beside && (k.style.get('clear') || y + top >= beside.foot)) {
        if (k.style.get('clear')) y = Math.max(y, beside.foot - top);
        beside = null;
      }
      const side = k.style.get('float');
      if (side === 'left' || side === 'right') {
        const w = fitWidth(k, room.w);
        const box = engine.layout(k, w, null, room.h);
        const at = y + top;
        kids.push({ box, x: side === 'left' ? px(m.left) : room.w - w - px(m.right), y: at });
        const took = w + px(m.left) + px(m.right);
        beside = {
          left: side === 'left' ? took : 0,
          right: side === 'right' ? took : 0,
          foot: at + box.h + px(m.bottom),
        };
        continue;
      }
      const wide = room.w - (beside ? beside.left + beside.right : 0);
      const w = blockWidth(k, wide);
      const box = engine.layout(k, w, null, room.h);
      y += top;
      kids.push({ box, x: (beside?.left ?? 0) + acrossOf(k, w, wide), y });
      y += box.h;
      margin = px(m.bottom);
    }
    return { kids, waiting, height: Math.max(y + margin, beside?.foot ?? 0) };
  };

  /** Blocks poured into columns of one width, as even as their heights allow. */
  const layoutColumns = (n: BoxNode, room: Room, count: number): Inside => {
    const gap = n.style.px('column-gap', room.w) ?? n.style.type.size;
    const w = (room.w - gap * (count - 1)) / count;
    const one = layoutBlocks(n, { ...room, w });
    const pour = (tall: number): { kids: Placed[]; columns: number; height: number } => {
      let [column, from, height] = [0, 0, 0];
      const kids = one.kids.map((k) => {
        if (k.y - from + k.box.h > tall + 0.01 && k.y > from) {
          column++;
          from = k.y;
        }
        height = Math.max(height, k.y - from + k.box.h);
        return { ...k, x: k.x + column * (w + gap), y: k.y - from };
      });
      return { kids, columns: column + 1, height };
    };
    let tall = one.height / count;
    let poured = pour(tall);
    for (let i = 0; i < 60 && poured.columns > count; i++) {
      tall *= 1.05;
      poured = pour(tall);
    }
    return { kids: poured.kids, waiting: one.waiting, height: poured.height };
  };

  const inside = (n: BoxNode, room: Room): Inside => {
    const d = n.style.display;
    if (n.leaf || n.kids.length === 0) return { kids: [], height: 0 };
    if (d.includes('flex')) return layoutFlex(engine, n, room);
    if (d.includes('grid')) return layoutGrid(engine, n, room);
    if (d === 'table') return layoutTable(engine, n, room);
    if (n.kids.every((k) => isInline(k) || isOut(k)))
      return layoutInline(engine, n.kids, n.style, room.w);
    const count = Number(n.style.get('column-count') ?? 1);
    return count > 1 ? layoutColumns(n, room, count) : layoutBlocks(n, room);
  };

  /** A box `w` wide (border box), `h` high when its height is settled; `base` is what a height in per cent is of. */
  const layout = (n: BoxNode, w: number, h: number | null, base: number | null): Box => {
    const key = `${w}|${h}|${base}`;
    const held = n.laid.get(key);
    if (held) return held as Box;
    onBox();
    const s = n.style;
    const of = base ?? undefined;
    const pads = padsOf(s, w);
    const [across, down] = [pads.left + pads.right, pads.top + pads.bottom];
    const own = s.px('height', of);
    const ratio = ratioOf(s);
    let tall = h ?? own;
    if (tall === null && n.leaf) tall = leafSize(n, w).height;
    else if (tall === null && ratio !== null) tall = w / ratio;
    if (tall !== null && h === null) tall = clamped(tall, s, 'height', of);
    const least = clamped(0, s, 'height', of);
    const got = inside(n, {
      w: Math.max(0, w - across),
      h: tall === null ? null : Math.max(0, tall - down),
      least: Math.max(0, least - down),
    });
    const height = tall ?? clamped(got.height + down, s, 'height', of);
    const move = <T extends { x: number; y: number }>(p: T): T => ({
      ...p,
      x: p.x + pads.left,
      y: p.y + pads.top,
    });
    const box: Box = {
      node: n,
      w,
      h: height,
      kids: got.kids.map(move),
      runs: (got.runs ?? []).map(move),
      fragments: (got.fragments ?? []).map(move),
      waiting: (got.waiting ?? []).map(move),
      baseline: null,
    };
    // What waits inside a child waits here too, from this box's corner.
    for (const k of box.kids)
      for (const o of k.box.waiting) box.waiting.push({ ...o, x: o.x + k.x, y: o.y + k.y });
    if (isPositioned(s) && box.waiting.length) {
      const over = box.waiting;
      box.waiting = [];
      for (const o of over) box.kids.push(placeOver(o, box));
    }
    const line = box.runs[0]?.y;
    const kid = box.kids.find((k) => k.box.baseline !== null && !isOut(k.box.node));
    box.baseline = line ?? (kid ? kid.y + kid.box.baseline! : null);
    n.laid.set(key, box);
    return box;
  };

  /** A box out of the flow, placed in the padding box of the positioned box that holds it. */
  const placeOver = (o: Waiting, holder: Box): Placed => {
    const s = o.node.style;
    const m = marginsOf(s, holder.w);
    const side = (p: string, base: number) => (s.get(p) === 'auto' ? null : s.px(p, base));
    const [left, right] = [side('left', holder.w), side('right', holder.w)];
    const [top, bottom] = [side('top', holder.h), side('bottom', holder.h)];
    const own = s.px('width', holder.w);
    const stretched = left !== null && right !== null && !o.node.leaf;
    const w = clamped(
      own ??
        (stretched
          ? holder.w - left - right - px(m.left) - px(m.right)
          : fitWidth(o.node, holder.w - (left ?? right ?? 0))),
      s,
      'width',
      holder.w,
    );
    const fills = top !== null && bottom !== null && s.px('height', holder.h) === null;
    const h = fills && !o.node.leaf ? holder.h - top - bottom - px(m.top) - px(m.bottom) : null;
    const box = layout(o.node, w, h, holder.h);
    return {
      box,
      x:
        left !== null
          ? left + px(m.left)
          : right !== null
            ? holder.w - right - w - px(m.right)
            : o.x + px(m.left),
      y:
        top !== null
          ? top + px(m.top)
          : bottom !== null
            ? holder.h - bottom - box.h - px(m.bottom)
            : o.y + px(m.top),
    };
  };

  const engine = {
    setter,
    lineOf,
    layout,
    sizesOf,
    leastOf,
    outerSizes,
    fitWidth,
    blockWidth,
  };
  return engine;
}
