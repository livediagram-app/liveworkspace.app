// What a patch of things kept by id is made of: the changed fields of one, the checks on a received frame, the fields a
// save holds, and lists. Shared by a Dashboard's layout (dashboard-patch.ts) and a form (form-patch.ts), which travel as
// what changed (docs/specs/012-collaboration/collab-race-hardening.md). Pure.

// One thing's changed fields: set to a value, or removed.
export type FieldChange = { set?: Record<string, unknown>; clear?: string[] };

const ID_MAX = 200;

export const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
export const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
export const isId = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= ID_MAX;

export function fieldChanges(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  keys: Iterable<string>,
  prefix = '',
): { set: Record<string, unknown>; clear: string[] } {
  const set: Record<string, unknown> = {};
  const clear: string[] = [];
  for (const k of keys) {
    const had = before[k] !== undefined;
    const has = after[k] !== undefined;
    if (!has) {
      if (had) clear.push(prefix + k);
    } else if (!had || !same(before[k], after[k])) set[prefix + k] = after[k];
  }
  return { set, clear };
}

export function asChange(c: { set: Record<string, unknown>; clear: string[] }): FieldChange | null {
  const hasSet = Object.keys(c.set).length > 0;
  if (!hasSet && c.clear.length === 0) return null;
  return { ...(hasSet ? { set: c.set } : {}), ...(c.clear.length ? { clear: c.clear } : {}) };
}

export function isChange(v: unknown, keyOk: (k: string) => boolean): v is FieldChange {
  if (!isObject(v)) return false;
  if (v['set'] !== undefined && (!isObject(v['set']) || !Object.keys(v['set']).every(keyOk)))
    return false;
  const clear = v['clear'];
  if (clear === undefined) return true;
  return Array.isArray(clear) && clear.every((k) => typeof k === 'string' && keyOk(k));
}

export function isIdList(v: unknown, max: number): v is string[] {
  return Array.isArray(v) && v.length <= max && v.every(isId);
}

export function isChangeMap(v: unknown, keyOk: (k: string) => boolean, max: number): boolean {
  if (v === undefined) return true;
  if (!isObject(v)) return false;
  const entries = Object.entries(v);
  return entries.length <= max && entries.every(([id, c]) => isId(id) && isChange(c, keyOk));
}

// `base` with the change, or `base` itself when the change leaves every field as it is (so a patch applied to an undo
// snapshot that already holds it, or lacks what it names, keeps that snapshot's identity).
export function withChange<T extends object>(base: T, change: FieldChange | undefined): T {
  if (!change) return base;
  const b = base as Record<string, unknown>;
  const set = Object.entries(change.set ?? {}).filter(([k, v]) => !same(b[k], v));
  const clear = (change.clear ?? []).filter((k) => b[k] !== undefined);
  if (set.length === 0 && clear.length === 0) return base;
  const next = { ...b, ...Object.fromEntries(set) };
  for (const k of clear) delete next[k];
  return next as T;
}

export function withoutKeys(
  change: FieldChange,
  held: (key: string) => boolean,
  key: (k: string) => string,
): FieldChange | null {
  const set = Object.fromEntries(Object.entries(change.set ?? {}).filter(([k]) => !held(key(k))));
  const clear = (change.clear ?? []).filter((k) => !held(key(k)));
  return asChange({ set, clear });
}

export function withoutKeyMap(
  map: Record<string, FieldChange> | undefined,
  held: (key: string) => boolean,
  prefix: string,
): Record<string, FieldChange> | undefined {
  if (!map) return undefined;
  const out: Record<string, FieldChange> = {};
  for (const [id, c] of Object.entries(map)) {
    const kept = withoutKeys(c, held, (k) => `${prefix}:${id}:${k}`);
    if (kept) out[id] = kept;
  }
  return Object.keys(out).length ? out : undefined;
}

// A list whose entries have no ids (a question's options) before and after a change.
export type ListChange = { was: unknown[]; now: unknown[] };

export const isListChange = (v: unknown, max: number): v is ListChange =>
  isObject(v) && [v['was'], v['now']].every((list) => Array.isArray(list) && list.length <= max);

// What became of each entry of `was` in `to`: its place there (the same entry, or the one written in its place), or -1
// when it went; and the places in `to` of what was added before each entry (the last: after them all).
function fates(was: readonly string[], to: readonly string[]): { of: number[]; added: number[][] } {
  // The longest run the two share, from the end.
  const len = Array.from({ length: was.length + 1 }, () =>
    new Array<number>(to.length + 1).fill(0),
  );
  for (let i = was.length - 1; i >= 0; i -= 1)
    for (let j = to.length - 1; j >= 0; j -= 1)
      len[i]![j] =
        was[i] === to[j] ? len[i + 1]![j + 1]! + 1 : Math.max(len[i + 1]![j]!, len[i]![j + 1]!);
  const of = new Array<number>(was.length).fill(-1);
  const added: number[][] = Array.from({ length: was.length + 1 }, () => []);
  let i = 0;
  let j = 0;
  while (i < was.length || j < to.length) {
    // Up to the next shared entry, or both ends.
    let nextI = i;
    let nextJ = j;
    while (nextI < was.length && nextJ < to.length && was[nextI] !== to[nextJ]) {
      if (len[nextI + 1]![nextJ]! >= len[nextI]![nextJ + 1]!) nextI += 1;
      else nextJ += 1;
    }
    const shared = nextI < was.length && nextJ < to.length;
    if (!shared) {
      nextI = was.length;
      nextJ = to.length;
    }
    // Between shared entries, what stands in an entry's place is that entry rewritten; the rest came or went.
    while (i < nextI && j < nextJ) of[i++] = j++;
    i = nextI;
    while (j < nextJ) added[i]!.push(j++);
    if (shared) of[i++] = j++;
  }
  return { of, added };
}

/** `local` with the change from `was` to `now`: an entry the change rewrote, removed or added is as the change left it,
 *  and one only `local` changed stays. */
export function mergeList(
  was: readonly unknown[],
  now: readonly unknown[],
  local: readonly unknown[],
): unknown[] {
  const text = (list: readonly unknown[]) => list.map((v) => JSON.stringify(v));
  const [w, n, l] = [text(was), text(now), text(local)];
  const theirs = fates(w, n);
  const mine = fates(w, l);
  const out: unknown[] = [];
  for (let i = 0; i <= was.length; i += 1) {
    // Both added here: one order whichever side reads it, and what both added once.
    const a = theirs.added[i]!;
    const have = new Set(a.map((j) => n[j]));
    const b = mine.added[i]!.filter((j) => !have.has(l[j]));
    const theirsFirst = !a.length || !b.length || n[a[0]!]! < l[b[0]!]!;
    const fromNow = a.map((j) => now[j]);
    const fromLocal = b.map((j) => local[j]);
    out.push(...(theirsFirst ? [...fromNow, ...fromLocal] : [...fromLocal, ...fromNow]));
    if (i === was.length) break;
    const j = theirs.of[i]!;
    if (j < 0) continue;
    if (n[j] !== w[i]) out.push(now[j]);
    else if (mine.of[i]! >= 0) out.push(local[mine.of[i]!]);
  }
  return out;
}

// An order: the ids as the sender had them, and which of them moved there or were added.
export type OrderChange = { ids: string[]; moved: string[] };

export const isOrderChange = (v: unknown, max: number): v is OrderChange =>
  isObject(v) && isIdList(v['ids'], max) && isIdList(v['moved'], max);

/** What moved between two orders: the fewest ids whose placing again turns `before` into `after`. Null for none. */
export function orderChange(
  before: readonly string[],
  after: readonly string[],
): OrderChange | null {
  const at = new Map(before.map((id, i) => [id, i]));
  // The longest run of `after` already in `before`'s order stays; the rest moved.
  const best: number[] = [];
  const from: number[] = [];
  let end = -1;
  after.forEach((id, i) => {
    best[i] = at.has(id) ? 1 : 0;
    from[i] = -1;
    if (!best[i]) return;
    for (let j = 0; j < i; j += 1)
      if (best[j]! >= best[i] && at.get(after[j]!)! < at.get(id)!) {
        best[i] = best[j]! + 1;
        from[i] = j;
      }
    if (end < 0 || best[i] > best[end]!) end = i;
  });
  const stays = new Set<string>();
  for (let i = end; i >= 0; i = from[i]!) stays.add(after[i]!);
  const moved = after.filter((id) => !stays.has(id));
  return moved.length ? { ids: [...after], moved } : null;
}

/** `list` with what moved put after the entry it follows in the order (the nearest one here), and the rest left where it
 *  is. `has`: the ids there are to place. */
export function placed(
  list: readonly string[],
  order: OrderChange,
  has: (id: string) => boolean,
): string[] {
  const moved = new Set(order.moved.filter(has));
  const named = new Set(order.ids);
  const out = list.filter((id) => !moved.has(id));
  order.ids.forEach((id, i) => {
    if (!moved.has(id)) return;
    let at = 0;
    for (let k = i - 1; k >= 0 && at === 0; k -= 1) at = out.indexOf(order.ids[k]!) + 1;
    // Beside something added here meanwhile, which the order does not name: by id, so every screen agrees.
    while (at < out.length && !named.has(out[at]!) && out[at]! < id) at += 1;
    out.splice(at, 0, id);
  });
  return out;
}
