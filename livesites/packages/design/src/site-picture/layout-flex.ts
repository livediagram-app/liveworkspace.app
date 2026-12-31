// Flex rows and columns (docs/specs/030-site/site-picture.md "How it draws"), as CSS lays them out: what each item asks
// for, the room shared by grow and shrink, lines when they wrap, then each item's place along and across.
import { isOut, type BoxNode } from './box-tree';
import type { LayoutEngine } from './layout';
import {
  clamped,
  marginsOf,
  padsOf,
  px,
  type Box,
  type Inside,
  type Margins,
  type Placed,
  type Room,
} from './layout-types';

type Item = {
  n: BoxNode;
  m: Margins;
  /** Its size along the row before it is shared out, then after. */
  base: number;
  main: number;
  least: number;
  grow: number;
  shrink: number;
  box: Box | null;
};

const orderOf = (n: BoxNode) => Number(n.style.get('order') ?? 0) || 0;
const inFlow = (n: BoxNode): BoxNode[] =>
  n.kids
    .filter((k) => !isOut(k))
    .map((k, i) => ({ k, i }))
    .sort((a, b) => orderOf(a.k) - orderOf(b.k) || a.i - b.i)
    .map((x) => x.k);

const isRow = (n: BoxNode) => (n.style.get('flex-direction') ?? 'row').startsWith('row');

export function flexSizes(engine: LayoutEngine, n: BoxNode): { min: number; max: number } {
  const items = inFlow(n).map(engine.outerSizes);
  const most = (k: 'min' | 'max') => items.reduce((a, s) => Math.max(a, s[k]), 0);
  if (!isRow(n)) return { min: most('min'), max: most('max') };
  const gaps = (n.style.px('column-gap', 0) ?? 0) * Math.max(0, items.length - 1);
  const sum = (k: 'min' | 'max') => items.reduce((a, s) => a + s[k], 0) + gaps;
  return { min: n.style.get('flex-wrap') === 'wrap' ? most('min') : sum('min'), max: sum('max') };
}

/** How an item sits across its line. */
export function alignOf(item: BoxNode, holder: BoxNode): string {
  const own = item.style.get('align-self');
  const word = own && own !== 'auto' ? own : (holder.style.get('align-items') ?? 'normal');
  return word === 'flex-start' ? 'start' : word === 'flex-end' ? 'end' : word;
}
const stretches = (align: string) => align === 'stretch' || align === 'normal';
const overflows = (n: BoxNode) => {
  const o = n.style.get('overflow-x');
  return !!o && o !== 'visible';
};

function itemsOf(engine: LayoutEngine, n: BoxNode, room: Room): Item[] {
  return inFlow(n).map((k) => {
    const s = k.style;
    const basis = s.get('flex-basis') ?? 'auto';
    const asked = basis === 'auto' ? s.px('width', room.w) : s.px('flex-basis', room.w);
    // Never under its own padding, whatever it starts from.
    const pads = padsOf(s, room.w);
    const base = Math.max(asked ?? engine.sizesOf(k).max, pads.left + pads.right);
    const least = s.px('min-width', room.w) ?? (overflows(k) ? 0 : engine.leastOf(k));
    return {
      n: k,
      m: marginsOf(s, room.w),
      base,
      main: Math.max(least, clamped(base, s, 'width', room.w)),
      least,
      grow: Number(s.get('flex-grow') ?? 0),
      shrink: Number(s.get('flex-shrink') ?? 1),
      box: null,
    };
  });
}

const across = (i: Item) => px(i.m.left) + px(i.m.right);

/** The line's free room shared out: by grow when there is some, taken back by shrink when there is too little. */
function share(line: Item[], width: number, gap: number): void {
  const gaps = gap * (line.length - 1);
  const asked = line.reduce((a, i) => a + i.main + across(i), 0) + gaps;
  const growing = asked < width;
  const factor = (i: Item) => (growing ? i.grow : i.shrink * i.base);
  const settled = new Set(line.filter((i) => factor(i) === 0));
  for (let turn = 0; turn <= line.length; turn++) {
    const open = line.filter((i) => !settled.has(i));
    if (open.length === 0) return;
    const used = line.reduce((a, i) => a + across(i) + (settled.has(i) ? i.main : i.base), 0);
    let free = width - gaps - used;
    const total = open.reduce((a, i) => a + factor(i), 0);
    if (growing && total < 1) free *= total;
    let off = 0;
    const tried = open.map((i) => {
      const want = i.base + (total ? (free * factor(i)) / total : 0);
      const held = Math.max(i.least, clamped(want, i.n.style, 'width', width));
      off += held - want;
      return { i, want, held };
    });
    for (const t of tried) {
      t.i.main = t.held;
      if (Math.abs(off) < 0.01 || (off > 0 ? t.held > t.want : t.held < t.want)) settled.add(t.i);
    }
  }
}

/** Where a run of things starts and how far apart they sit, for the room left over. */
export function spread(
  justify: string | undefined,
  free: number,
  count: number,
): { at: number; between: number } {
  const room = Math.max(0, free);
  switch (justify) {
    case 'center':
      return { at: free / 2, between: 0 };
    case 'flex-end':
    case 'end':
      return { at: free, between: 0 };
    case 'space-between':
      return { at: 0, between: count > 1 ? room / (count - 1) : 0 };
    case 'space-around':
      return { at: room / count / 2, between: room / count };
    case 'space-evenly':
      return { at: room / (count + 1), between: room / (count + 1) };
    default:
      return { at: 0, between: 0 };
  }
}

export function layoutFlex(engine: LayoutEngine, n: BoxNode, room: Room): Inside {
  const waiting = n.kids.filter(isOut).map((node) => ({ node, x: 0, y: 0 }));
  const got = isRow(n) ? rows(engine, n, room) : column(engine, n, room);
  return { ...got, waiting };
}

function rows(engine: LayoutEngine, n: BoxNode, room: Room): Inside {
  const gap = n.style.px('column-gap', room.w) ?? 0;
  const items = itemsOf(engine, n, room);
  const lines: Item[][] = [];
  let used = 0;
  for (const i of items) {
    const w = i.main + across(i);
    const line = lines[lines.length - 1];
    if (!line || (n.style.get('flex-wrap') === 'wrap' && used + gap + w > room.w + 0.01)) {
      lines.push([i]);
      used = w;
    } else {
      line.push(i);
      used += gap + w;
    }
  }
  const kids: Placed[] = [];
  let y = 0;
  lines.forEach((line, k) => {
    if (k > 0) y += n.style.px('row-gap', room.w) ?? 0;
    share(line, room.w, gap);
    y += placeRow(engine, n, room, line, { gap, y, only: lines.length === 1 }, kids);
  });
  return { kids, height: y };
}

/** One line's items sized across, then placed; its height. */
function placeRow(
  engine: LayoutEngine,
  n: BoxNode,
  room: Room,
  line: Item[],
  at: { gap: number; y: number; only: boolean },
  out: Placed[],
): number {
  const down = (i: Item) => px(i.m.top) + px(i.m.bottom);
  let [rise, fall, tall] = [0, 0, 0];
  for (const i of line) {
    i.box = engine.layout(i.n, i.main, null, room.h);
    if (alignOf(i.n, n) === 'baseline') {
      const b = (i.box.baseline ?? i.box.h) + px(i.m.top);
      rise = Math.max(rise, b);
      fall = Math.max(fall, i.box.h + down(i) - b);
    } else tall = Math.max(tall, i.box.h + down(i));
  }
  tall = Math.max(tall, rise + fall);
  if (at.only) tall = room.h ?? Math.max(tall, room.least);
  const free =
    room.w -
    line.reduce((a, i) => a + i.main + across(i), 0) -
    at.gap * Math.max(0, line.length - 1);
  const autos = line.reduce(
    (a, i) => a + Number(i.m.left === 'auto') + Number(i.m.right === 'auto'),
    0,
  );
  const back = n.style.get('flex-direction') === 'row-reverse';
  const s = spread(n.style.get('justify-content'), autos ? 0 : free, line.length);
  const auto = autos ? Math.max(0, free) / autos : 0;
  const side = (m: number | 'auto') => (m === 'auto' ? auto : m);
  let x = s.at;
  for (const i of line) {
    const align = alignOf(i.n, n);
    let box = i.box!;
    const open = i.n.style.px('height', room.h ?? undefined) === null;
    if (stretches(align) && open && i.m.top !== 'auto' && i.m.bottom !== 'auto') {
      const h = clamped(tall - down(i), i.n.style, 'height', room.h ?? undefined);
      if (Math.abs(h - box.h) > 0.01) box = engine.layout(i.n, i.main, h, room.h);
    }
    const left = tall - box.h - down(i);
    let y = px(i.m.top);
    if (i.m.top === 'auto') y = i.m.bottom === 'auto' ? left / 2 : left;
    else if (align === 'center') y += left / 2;
    else if (align === 'end') y += left;
    else if (align === 'baseline') y = rise - (box.baseline ?? box.h);
    const from = x + side(back ? i.m.right : i.m.left);
    out.push({ box, x: back ? room.w - from - i.main : from, y: at.y + y });
    x = from + i.main + side(back ? i.m.left : i.m.right) + at.gap + s.between;
  }
  return tall;
}

function column(engine: LayoutEngine, n: BoxNode, room: Room): Inside {
  const gap = n.style.px('row-gap', room.w) ?? 0;
  const items = inFlow(n).map((k) => {
    const m = marginsOf(k.style, room.w);
    const align = alignOf(k, n);
    const own = k.style.px('width', room.w);
    const fills = stretches(align) && m.left !== 'auto' && m.right !== 'auto';
    const inner = room.w - px(m.left) - px(m.right);
    const w =
      own === null && fills && !k.style.get('width')?.includes('content')
        ? clamped(inner, k.style, 'width', room.w)
        : engine.fitWidth(k, inner);
    return { k, m, align, w, box: engine.layout(k, w, null, room.h) };
  });
  const gaps = gap * Math.max(0, items.length - 1);
  const used = () => items.reduce((a, i) => a + i.box.h + px(i.m.top) + px(i.m.bottom), 0) + gaps;
  const tall = room.h ?? Math.max(used(), room.least);
  let free = tall - used();
  const grow = items.reduce((a, i) => a + Number(i.k.style.get('flex-grow') ?? 0), 0);
  if (free > 0.01 && grow > 0) {
    for (const i of items) {
      const part = (free * Number(i.k.style.get('flex-grow') ?? 0)) / Math.max(1, grow);
      if (part > 0) i.box = engine.layout(i.k, i.w, i.box.h + part, room.h);
    }
    free = tall - used();
  }
  const autos = items.reduce(
    (a, i) => a + Number(i.m.top === 'auto') + Number(i.m.bottom === 'auto'),
    0,
  );
  const auto = autos ? Math.max(0, free) / autos : 0;
  const s = spread(n.style.get('justify-content'), autos ? 0 : free, items.length);
  let y = s.at;
  const kids = items.map(({ m, align, w, box }) => {
    y += m.top === 'auto' ? auto : m.top;
    const left = room.w - w - px(m.left) - px(m.right);
    let x = px(m.left);
    if (m.left === 'auto') x = m.right === 'auto' ? Math.max(0, left / 2) : Math.max(0, left);
    else if (m.right !== 'auto') {
      if (align === 'center') x += left / 2;
      else if (align === 'end') x += left;
    }
    const placed: Placed = { box, x, y };
    y += box.h + (m.bottom === 'auto' ? auto : m.bottom) + gap + s.between;
    return placed;
  });
  return { kids, height: tall };
}
