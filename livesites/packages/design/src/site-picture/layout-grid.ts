// Grids (docs/specs/030-site/site-picture.md "How it draws"), as CSS lays them out: the columns a template names (px, fr,
// auto, minmax, repeat and auto-fit), items put in the cells they ask for or the next free ones, then each row as tall
// as what it holds.
import { isOut, type BoxNode } from './box-tree';
import { splitTop } from './css-parse';
import type { LayoutEngine } from './layout';
import { alignOf, spread } from './layout-flex';
import {
  clamped,
  marginsOf,
  px,
  ratioOf,
  type Box,
  type Inside,
  type Placed,
  type Room,
} from './layout-types';

type Track = { min: number | 'auto'; max: number | 'auto' | 'min'; fr: number };
type Area = { n: BoxNode; col: number; row: number; cols: number; rows: number };

const FIT_REPEAT = /^repeat\(\s*auto-(?:fit|fill)\s*,/;

/** One track's size, `%` and other lengths of the grid's width. */
function trackOf(word: string, n: BoxNode, width: number): Track {
  const s = word.trim();
  if (s.startsWith('minmax(')) {
    const [min, max] = splitTop(s.slice(7, -1), ',').map((p) => trackOf(p, n, width));
    return { min: min!.min, max: max!.max, fr: max!.fr };
  }
  const fr = /^([\d.]+)fr$/.exec(s);
  if (fr) return { min: 'auto', max: 'auto', fr: Number(fr[1]) };
  if (s === 'min-content') return { min: 'auto', max: 'min', fr: 0 };
  const at = lengthIn(n, s, width);
  return at === null ? { min: 'auto', max: 'auto', fr: 0 } : { min: at, max: at, fr: 0 };
}

const lengthIn = (n: BoxNode, word: string, width: number): number | null => {
  if (word === 'auto') return null;
  const m = /^([\d.]+)(px|%|em)?$/.exec(word);
  if (!m) return null;
  const v = Number(m[1]);
  return m[2] === '%' ? (v * width) / 100 : m[2] === 'em' ? v * n.style.type.size : v;
};

function columnsOf(n: BoxNode, width: number, gap: number, items: number): Track[] {
  const s = n.style;
  if (s.get('grid-auto-flow') === 'column') {
    const each = trackOf(s.get('grid-auto-columns') ?? 'auto', n, width);
    return Array.from({ length: Math.max(1, items) }, () => each);
  }
  const template = s.get('grid-template-columns') ?? 'none';
  if (template === 'none') return [{ min: 'auto', max: 'auto', fr: 0 }];
  return splitTop(template, ' ')
    .filter(Boolean)
    .flatMap((part) => {
      if (!part.startsWith('repeat(')) return [trackOf(part, n, width)];
      const [count, ...rest] = splitTop(part.slice(7, -1), ',');
      const each = splitTop(rest.join(',').trim(), ' ')
        .filter(Boolean)
        .map((p) => trackOf(p, n, width));
      if (!FIT_REPEAT.test(part))
        return Array.from({ length: Number(count) || 1 }, () => each).flat();
      const least = typeof each[0]!.min === 'number' ? Math.max(1, each[0]!.min) : 200;
      const fit = Math.max(1, Math.floor((width + gap) / (least + gap)));
      // auto-fit folds the columns nothing sits in.
      const used = count!.includes('fit') ? Math.min(fit, Math.max(1, items)) : fit;
      return Array.from({ length: used }, () => each).flat();
    });
}

/** `grid-column` or `grid-row`: where it starts (from 0, null for anywhere) and how many tracks it covers. */
function lineOf(value: string | undefined, tracks: number): { at: number | null; span: number } {
  if (!value || value === 'auto') return { at: null, span: 1 };
  const [a, b] = value.split('/').map((p) => p.trim());
  const span = (v: string | undefined) => {
    const m = /^span\s+(\d+)$/.exec(v ?? '');
    return m ? Number(m[1]) : null;
  };
  const line = (v: string | undefined) => {
    const k = Number(v);
    return v === undefined || !Number.isInteger(k) || k === 0
      ? null
      : k > 0
        ? k - 1
        : tracks + 1 + k;
  };
  const wide = span(a) ?? span(b);
  const [from, to] = [line(a), line(b)];
  if (from !== null && to !== null) return { at: from, span: Math.max(1, to - from) };
  if (from === null && to !== null && wide) return { at: Math.max(0, to - wide), span: wide };
  return { at: from, span: wide ?? 1 };
}

function placeItems(n: BoxNode, items: readonly BoxNode[], cols: number): Area[] {
  const taken = new Set<string>();
  const free = (row: number, col: number, rows: number, wide: number) => {
    for (let r = row; r < row + rows; r++)
      for (let c = col; c < col + wide; c++) if (taken.has(`${r},${c}`)) return false;
    return true;
  };
  const dense = n.style.get('grid-auto-flow')?.includes('dense');
  const areas = new Map<BoxNode, Area>();
  const put = (a: Area) => {
    areas.set(a.n, a);
    for (let r = a.row; r < a.row + a.rows; r++)
      for (let c = a.col; c < a.col + a.cols; c++) taken.add(`${r},${c}`);
  };
  const asked = items.map((k) => ({
    k,
    c: lineOf(k.style.get('grid-column'), cols),
    r: lineOf(k.style.get('grid-row'), 1),
  }));
  // Items with a row and a column of their own first, then the rest around them, in order.
  for (const { k, c, r } of asked)
    if (c.at !== null && r.at !== null)
      put({ n: k, col: c.at, row: r.at, cols: c.span, rows: r.span });
  let cursor = { row: 0, col: 0 };
  for (const { k, c, r } of asked) {
    if (areas.has(k)) continue;
    const wide = Math.min(c.span, cols);
    let { row, col } = dense ? { row: 0, col: 0 } : cursor;
    if (r.at !== null) [row, col] = [r.at, 0];
    if (c.at !== null) {
      if (c.at < col) row++;
      col = c.at;
    }
    while (col + wide > cols || !free(row, col, r.span, wide)) {
      if (c.at === null && col + wide < cols) col++;
      else {
        if (r.at !== null && c.at !== null) break;
        row++;
        col = c.at ?? 0;
      }
      if (row > 500) break;
    }
    put({ n: k, col, row, cols: wide, rows: r.span });
    cursor = { row, col: col + wide };
  }
  return items.map((k) => areas.get(k)!);
}

/** Each column's width for the room there is. */
function columnWidths(
  engine: LayoutEngine,
  tracks: readonly Track[],
  areas: readonly Area[],
  width: number,
  gap: number,
  justify: string | undefined,
): number[] {
  const need = (c: number, k: 'min' | 'max') =>
    areas
      .filter((a) => a.col === c && a.cols === 1)
      .reduce((most, a) => Math.max(most, engine.outerSizes(a.n)[k]), 0);
  const base = tracks.map((t, c) => (t.min === 'auto' ? need(c, 'min') : t.min));
  const room = width - gap * (tracks.length - 1);
  const left = () => room - base.reduce((a, b) => a + b, 0);
  // Columns sized by what they hold grow towards all of it, then ones with a most of their own.
  const grown = tracks.map((t, c) =>
    t.fr ? base[c]! : t.max === 'auto' ? need(c, 'max') : t.max === 'min' ? base[c]! : t.max,
  );
  const more = grown.reduce((a, g, c) => a + Math.max(0, g - base[c]!), 0);
  const part = more > 0 ? Math.min(1, Math.max(0, left()) / more) : 0;
  grown.forEach((g, c) => {
    base[c] = base[c]! + Math.max(0, g - base[c]!) * part;
  });
  // What is left goes to `fr` columns by their share, none under its own least.
  let open = tracks.map((_, c) => c).filter((c) => tracks[c]!.fr > 0);
  while (open.length) {
    const total = open.reduce((a, c) => a + tracks[c]!.fr, 0);
    const rest = room - base.reduce((a, b, c) => a + (open.includes(c) ? 0 : b), 0);
    const each = Math.max(0, rest) / Math.max(1, total);
    const over = open.filter((c) => base[c]! > each * tracks[c]!.fr + 0.01);
    if (over.length === 0) {
      for (const c of open) base[c] = each * tracks[c]!.fr;
      return base;
    }
    open = open.filter((c) => !over.includes(c));
  }
  const autos = tracks.map((_, c) => c).filter((c) => tracks[c]!.max === 'auto');
  if (
    left() > 0 &&
    autos.length &&
    !tracks.some((t) => t.fr) &&
    (!justify || justify === 'normal')
  ) {
    const each = left() / autos.length;
    for (const c of autos) base[c] = base[c]! + each;
  }
  return base;
}

export function gridSizes(engine: LayoutEngine, n: BoxNode): { min: number; max: number } {
  const items = n.kids.filter((k) => !isOut(k));
  const gap = n.style.px('column-gap', 0) ?? 0;
  const tracks = columnsOf(n, 0, gap, items.length);
  const areas = placeItems(n, items, tracks.length);
  const each = (k: 'min' | 'max', fr: number) =>
    tracks.map((t, c) => {
      if (t.fr && fr) return t.fr * fr;
      if (typeof t.min === 'number' && (k === 'min' || t.max === t.min)) return t.min;
      const held = areas.filter((a) => a.col === c && a.cols === 1);
      return held.reduce((m, a) => Math.max(m, engine.outerSizes(a.n)[k]), 0);
    });
  const share = areas.reduce((m, a) => {
    const fr = tracks.slice(a.col, a.col + a.cols).reduce((x, t) => x + t.fr, 0);
    return fr ? Math.max(m, engine.outerSizes(a.n).max / fr) : m;
  }, 0);
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0) + gap * (tracks.length - 1);
  return { min: sum(each('min', 0)), max: sum(each('max', share)) };
}

export function layoutGrid(engine: LayoutEngine, n: BoxNode, room: Room): Inside {
  const items = n.kids.filter((k) => !isOut(k));
  const waiting = n.kids.filter(isOut).map((node) => ({ node, x: 0, y: 0 }));
  const gap = n.style.px('column-gap', room.w) ?? 0;
  const down = n.style.px('row-gap', room.w) ?? 0;
  const tracks = columnsOf(n, room.w, gap, items.length);
  const areas = placeItems(n, items, tracks.length);
  const justify = n.style.get('justify-content');
  const widths = columnWidths(engine, tracks, areas, room.w, gap, justify);
  const span = (sizes: readonly number[], at: number, count: number, g: number) =>
    sizes.slice(at, at + count).reduce((a, b) => a + b, 0) + g * Math.max(0, count - 1);

  const laid = areas.map((a) => {
    const cell = span(widths, a.col, a.cols, gap);
    const m = marginsOf(a.n.style, cell);
    const own = a.n.style.get('justify-self');
    const across = own && own !== 'auto' ? own : (n.style.get('justify-items') ?? 'stretch');
    const inner = cell - px(m.left) - px(m.right);
    const fills =
      (across === 'stretch' || across === 'normal') && m.left !== 'auto' && m.right !== 'auto';
    const word = a.n.style.get('width');
    const w =
      fills && a.n.style.px('width', cell) === null && !word?.includes('content')
        ? clamped(inner, a.n.style, 'width', cell)
        : engine.fitWidth(a.n, inner);
    return { ...a, m, w, cell, across, box: engine.layout(a.n, w, null, null) };
  });
  const rowCount = laid.reduce((most, a) => Math.max(most, a.row + a.rows), 1);
  const heights = Array.from({ length: rowCount }, () => 0);
  const outer = (a: { box: Box; m: { top: number | 'auto'; bottom: number | 'auto' } }) =>
    a.box.h + px(a.m.top) + px(a.m.bottom);
  for (const a of laid) if (a.rows === 1) heights[a.row] = Math.max(heights[a.row]!, outer(a));
  for (const a of laid.filter((x) => x.rows > 1).sort((x, y) => x.rows - y.rows)) {
    const short = outer(a) - span(heights, a.row, a.rows, down);
    if (short > 0)
      for (let r = a.row; r < a.row + a.rows; r++) heights[r] = heights[r]! + short / a.rows;
  }
  const total = () => heights.reduce((a, b) => a + b, 0) + down * (rowCount - 1);
  const tall = room.h ?? Math.max(total(), room.least);
  const spare = tall - total();
  if (spare > 0) heights.forEach((h, r) => (heights[r] = h + spare / rowCount));

  const s = spread(justify, room.w - span(widths, 0, widths.length, gap), widths.length);
  const kids = laid.map((a): Placed => {
    const x0 = s.at + span(widths, 0, a.col, gap) + (a.col ? gap : 0) + s.between * a.col;
    const y0 = span(heights, 0, a.row, down) + (a.row ? down : 0);
    const h = span(heights, a.row, a.rows, down);
    const align = alignOf(a.n, n);
    const room2 = h - px(a.m.top) - px(a.m.bottom);
    let { box } = a;
    // A picture with a ratio of its own keeps it unless it is told to stretch.
    const fills = align === 'stretch' || (align === 'normal' && ratioOf(a.n.style) === null);
    if (fills && !a.n.leaf && a.n.style.px('height') === null && a.m.top !== 'auto') {
      const to = clamped(room2, a.n.style, 'height');
      if (Math.abs(to - box.h) > 0.01) box = engine.layout(a.n, a.w, to, h);
    } else if (/%/.test(a.n.style.get('height') ?? '')) box = engine.layout(a.n, a.w, null, h);
    const spareX = a.cell - a.w - px(a.m.left) - px(a.m.right);
    const spareY = room2 - box.h;
    let x = px(a.m.left);
    if (a.m.left === 'auto') x = a.m.right === 'auto' ? spareX / 2 : spareX;
    else if (a.across === 'center') x += spareX / 2;
    else if (a.across === 'end' || a.across === 'flex-end') x += spareX;
    let y = px(a.m.top);
    if (a.m.top === 'auto') y = a.m.bottom === 'auto' ? spareY / 2 : spareY;
    else if (align === 'center') y += spareY / 2;
    else if (align === 'end') y += spareY;
    return { box, x: x0 + x, y: y0 + y };
  });
  return { kids, waiting, height: tall };
}
