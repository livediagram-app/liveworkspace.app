// Tables (docs/specs/030-site/site-picture.md "How it draws"): columns wide enough for their longest word, then sharing
// the room by how much each holds; every row as tall as its tallest cell.
import { isOut, type BoxNode } from './box-tree';
import type { LayoutEngine } from './layout';
import { padsOf, type Inside, type Placed, type Room } from './layout-types';

type Cell = { n: BoxNode; col: number; cols: number };

function rowsOf(n: BoxNode): BoxNode[] {
  return n.kids.flatMap((k) =>
    k.style.display === 'table-row'
      ? [k]
      : k.style.display === 'table-row-group' || k.style.display === 'table-header-group'
        ? rowsOf(k)
        : [],
  );
}
function cellsOf(row: BoxNode): Cell[] {
  let col = 0;
  return row.kids
    .filter((k) => !isOut(k) && k.style.display === 'table-cell')
    .map((k) => {
      const cols = Math.max(1, Number(k.el.attrs.get('colspan') ?? 1) || 1);
      const cell = { n: k, col, cols };
      col += cols;
      return cell;
    });
}

function columnNeeds(
  engine: LayoutEngine,
  rows: readonly Cell[][],
): { min: number; max: number }[] {
  const count = rows.reduce((m, r) => Math.max(m, ...r.map((c) => c.col + c.cols)), 0);
  const out = Array.from({ length: count }, () => ({ min: 0, max: 0 }));
  for (const c of rows.flat()) {
    const s = engine.sizesOf(c.n);
    for (let i = c.col; i < c.col + c.cols; i++) {
      out[i]!.min = Math.max(out[i]!.min, s.min / c.cols);
      out[i]!.max = Math.max(out[i]!.max, s.max / c.cols);
    }
  }
  return out;
}

export function tableSizes(engine: LayoutEngine, n: BoxNode): { min: number; max: number } {
  const needs = columnNeeds(engine, rowsOf(n).map(cellsOf));
  return {
    min: needs.reduce((a, c) => a + c.min, 0),
    max: needs.reduce((a, c) => a + c.max, 0),
  };
}

export function layoutTable(engine: LayoutEngine, n: BoxNode, room: Room): Inside {
  const rows = rowsOf(n);
  const cells = rows.map(cellsOf);
  const needs = columnNeeds(engine, cells);
  const min = needs.reduce((a, c) => a + c.min, 0);
  const max = needs.reduce((a, c) => a + c.max, 0);
  const widths = needs.map((c) =>
    room.w >= max
      ? c.max + ((room.w - max) * c.max) / Math.max(1, max)
      : c.min + (Math.max(0, room.w - min) * (c.max - c.min)) / Math.max(1, max - min),
  );
  const across = (at: number, count: number) =>
    widths.slice(at, at + count).reduce((a, b) => a + b, 0);
  const kids: Placed[] = [];
  let y = 0;
  rows.forEach((row, r) => {
    const laid = cells[r]!.map((c) => ({
      ...c,
      w: across(c.col, c.cols),
      box: engine.layout(c.n, across(c.col, c.cols), null, null),
    }));
    const tall = laid.reduce((m, c) => Math.max(m, c.box.h), 0);
    kids.push({
      box: {
        node: row,
        w: across(0, widths.length),
        h: tall,
        // A cell fills its row, its words in the middle of it unless they are set at its top.
        kids: laid.map((c) => {
          const top = c.n.style.get('vertical-align') === 'top';
          const shift = top ? 0 : (tall - c.box.h) / 2;
          const move = <T extends { y: number }>(p: T): T => ({ ...p, y: p.y + shift });
          return {
            box: {
              ...c.box,
              h: tall,
              kids: c.box.kids.map(move),
              runs: c.box.runs.map(move),
              fragments: c.box.fragments.map(move),
            },
            x: across(0, c.col),
            y: 0,
          };
        }),
        runs: [],
        fragments: [],
        waiting: [],
        baseline: null,
      },
      x: 0,
      y,
    });
    y += tall;
  });
  // A caption or anything else a table holds beside its rows sits under them.
  const pads = padsOf(n.style, room.w);
  return { kids, height: Math.max(y, (room.h ?? 0) - pads.top - pads.bottom) };
}
