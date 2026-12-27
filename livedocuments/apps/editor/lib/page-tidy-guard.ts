// The guard of an infographic page's Tidy Up (docs/specs/007-editor/pages-mode.md "Tidy";
// lib/page-tidy.ts): nothing comes to overlap what it did not.
import { overlaps, sameRect, shift, type Block, type Rect } from './page-tidy-blocks';
import { rectIndex } from './page-tidy-index';

// Every rect in a block and inside it, the block's own first; a turned one as drawn.
export const rectsIn = (b: Block): Rect[] => [b.drawn ?? b.rect, ...b.children.flatMap(rectsIn)];

// The box round everything a block draws: its own rect, grown by any turned part whose corners stand out of it.
export function reachOf(b: Block): Rect {
  let out = b.drawn ?? b.rect;
  for (const c of b.children) {
    const r = reachOf(c);
    if (c.drawn || r !== c.rect) out = union(out, r);
  }
  return out;
}
const union = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
};

// A block as the checks read it: every rect in it, and the box round them all (the cheap reject).
type Deep = { rects: Rect[]; reach: Rect };
const deepOf = (b: Block): Deep => ({ rects: rectsIn(b), reach: reachOf(b) });

// How far a block is from where it started at this level (0 when it is there).
const moved = (b: Block) =>
  sameRect(b.rect, b.start)
    ? 0
    : Math.abs(b.rect.x - b.start.x) +
      Math.abs(b.rect.y - b.start.y) +
      Math.abs(b.rect.width - b.start.width) +
      Math.abs(b.rect.height - b.start.height);

// Step 5: a block (or anything inside it) overlapping one it did not overlap at the level's start
// goes back, and stays; so does one overlapping an obstacle (something outside this level that
// reaches into it) it did not. Repeated, as one going back can land on another that moved onto its
// old place. Overlaps are keyed by the pair of blocks and the rects within them (rectsIn's order),
// so a card's text running into a badge that only overlapped the card's edge counts.
type Overlaps = Set<string>;

// Whether two blocks' rects overlap anywhere (their reaches first, the cheap reject), each overlap
// added to `out` when given; with `before`, only an overlap not in it counts.
function deepOverlap(
  { rects: p, reach: pr }: Deep,
  { rects: q, reach: qr }: Deep,
  key: string,
  { out, before }: { out?: Overlaps; before?: Overlaps },
): boolean {
  if (!overlaps(pr, qr)) return false;
  let found = false;
  for (let a = 0; a < p.length; a++)
    for (let b = 0; b < q.length; b++) {
      if (!overlaps(p[a]!, q[b]!)) continue;
      const k = `${key}:${a}|${b}`;
      if (before?.has(k)) continue;
      out?.add(k);
      found = true;
      if (!out) return true;
    }
  return found;
}

// A pair of blocks whose reaches do not overlap has no overlap within them either (deepOverlap's first check), so
// each block is checked against the blocks a rect index answers near it (lib/page-tidy-index.ts), in index order: the
// same pairs, in the same order, as every pair, without the n² of a page of a thousand cards.
export function overlapsAt(blocks: Block[], obstacles: readonly Rect[]): Overlaps {
  const out: Overlaps = new Set();
  const deep = blocks.map(deepOf);
  const near = rectIndex(deep.map((d) => d.reach));
  for (let i = 0; i < blocks.length; i++) {
    for (const j of near.query(deep[i]!.reach))
      if (j > i) deepOverlap(deep[i]!, deep[j]!, `${i}|${j}`, { out });
    obstacles.forEach((o, k) =>
      deepOverlap(deep[i]!, { rects: [o], reach: o }, `${i}|o${k}`, { out }),
    );
  }
  return out;
}

function sendBack(b: Block) {
  b.rect = { ...b.rect, width: b.start.width, height: b.start.height };
  shift(b, b.start.x - b.rect.x, b.start.y - b.rect.y);
  b.movable = false;
}

// Rounds over every pair until one sends nothing back. Two blocks both where they started cannot
// overlap anew, so only pairs with a mover are looked at.
export function guard(blocks: Block[], obstacles: readonly Rect[], before: Overlaps): boolean {
  let reverted = false;
  for (let again = true; again;) {
    again = false;
    const deep = blocks.map(deepOf);
    const away = blocks.map(moved);
    const near = rectIndex(deep.map((d) => d.reach));
    const back = (i: number) => {
      sendBack(blocks[i]!);
      const d = deepOf(blocks[i]!);
      deep[i] = d;
      near.move(i, d.reach);
      away[i] = 0;
      again = reverted = true;
    };
    for (let i = 0; i < blocks.length; i++) {
      // The blocks after i near it, ascending; asked again from where it got to when i itself goes back.
      const after = (from: number) => near.query(deep[i]!.reach).filter((j) => j > from);
      let next = after(i);
      for (let c = 0; c < next.length; c++) {
        const j = next[c]!;
        if (away[i] === 0 && away[j] === 0) continue;
        if (!deepOverlap(deep[i]!, deep[j]!, `${i}|${j}`, { before })) continue;
        // The one that moved goes back, or the one that moved further.
        const who = away[i]! >= away[j]! ? i : j;
        back(who);
        if (who === i) {
          next = after(j);
          c = -1;
        }
      }
      if (away[i] === 0) continue;
      for (let k = 0; k < obstacles.length; k++) {
        const o = obstacles[k]!;
        if (!deepOverlap(deep[i]!, { rects: [o], reach: o }, `${i}|o${k}`, { before })) continue;
        back(i);
        break;
      }
    }
  }
  return reverted;
}
