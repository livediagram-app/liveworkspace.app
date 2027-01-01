// The rows (or columns, or anything in a list) of three copies of one table put together: an older copy (`mine`), the
// table as everyone had it (`before`) and as someone else left it (`after`). Shared by a canvas table
// (@liveworkspace/element-model/table-change), which has no ids, and an article's (@liveworkspace/article), which has;
// liveworkspace/docs/specs/011-workbench/undo-with-others.md "Tables". Pure.
import { sameJsonValue } from './same-json-value';

/** For each item of one list, its place in the other, -1 where it has none. */
export type Places = readonly number[];

/** One item of the result, by its place in each of the three lists (-1: not in it). */
export type Slot = { mine: number; before: number; after: number };

function inverse(places: Places, n: number): number[] {
  const out = new Array<number>(n).fill(-1);
  places.forEach((p, i) => {
    if (p >= 0) out[p] = i;
  });
  return out;
}

// Whether the matched ones are out of their old order.
function moved(places: Places): boolean {
  let last = -1;
  for (const p of places) {
    if (p < 0) continue;
    if (p < last) return true;
    last = p;
  }
  return false;
}

/** The items of the result. One they added stays; one they removed goes; one only the older copy lacks (added here
 *  since) goes too, unless they wrote in it (`written`); one only the older copy has comes back. Whoever reordered them
 *  keeps their order, theirs first when both did (`orderLeft` told). */
export function slotsOf(
  mineAt: Places,
  afterAt: Places,
  n: number,
  written: (after: number) => boolean,
  orderLeft: () => void,
): Slot[] {
  const [toMine, toAfter] = [inverse(mineAt, n), inverse(afterAt, n)];
  const mine = mineAt.map((before, i): Slot => ({
    mine: i,
    before,
    after: before < 0 ? -1 : toAfter[before]!,
  }));
  const after = afterAt.map((before, i): Slot => ({
    mine: before < 0 ? -1 : toMine[before]!,
    before,
    after: i,
  }));
  const fromMine = mine.filter((s) => s.before < 0 || s.after >= 0);
  const fromAfter = after.filter((s) => s.before < 0 || s.mine >= 0 || written(s.after));
  const theirOrder = moved(afterAt);
  if (theirOrder && moved(mineAt)) orderLeft();
  const [out, others, side] = theirOrder
    ? ([fromAfter, fromMine.filter((s) => s.after < 0), 'mine'] as const)
    : ([fromMine, fromAfter.filter((s) => s.mine < 0), 'after'] as const);
  for (const slot of others) {
    let at = 0;
    for (let k = slot[side] - 1; k >= 0 && at === 0; k--)
      at = out.findIndex((s) => s[side] === k) + 1;
    out.splice(at, 0, slot);
  }
  return out;
}

/** A value both may have changed: theirs where they changed it (`leave` told when the older copy's own differs), else the
 *  older copy's, or theirs where it has none. Undefined is a copy without it. */
export function settled<T>(
  mine: T | undefined,
  before: T | undefined,
  after: T | undefined,
  leave: (mine: T) => void,
): T | undefined {
  if (after === undefined) return mine;
  if (before === undefined || !sameJsonValue(before, after)) {
    if (mine !== undefined && !sameJsonValue(mine, before) && !sameJsonValue(mine, after))
      leave(mine);
    return after;
  }
  return mine === undefined ? after : mine;
}
