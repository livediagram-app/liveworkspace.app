// What was edited here and not saved yet, kept when someone else's work arrives under it (each product's
// docs/specs/012-collaboration/resync-without-reload.md "Fault 2", realtime-conflict-resolution.md "Two people in one
// element"). It arrives three ways: an element or field at a time (`afterOp`), as a whole tab (`wholeTab`), or as the
// tab read again (`rebase`). Each is put together with what is on screen over the save baseline, the copy everyone had:
// an element both changed is merged part by part, a table cell by cell (@liveworkspace/element-model/peer-change
// mergeEdits). It used to replace the element on screen, or be replaced by it, whole, and one person's words went.
//
// Generic over the product's tab and element; each editor's rebase-local-edits.ts binds its own rules. Pure.
import { mergeEdits } from '@liveworkspace/element-model/peer-change';
import { MINE_LATER, type Side } from './away-edits';
import { mergeTicks, rebaseSharedFields, type SharedFieldRule } from './resync-shared-fields';

type El = { id: string; type: string };
type TabOf<E> = { id: string; elements: E[] };
type Bag = Record<string, unknown>;

/** How a tab field both may have changed is put together; undefined is a tab without it. Only asked when it was changed
 *  here. */
export type FieldRule<T> = (theirs: T, mine: T, base: T, side: Side) => unknown;

export type UnsavedEditRules<T, E extends El> = {
  /** Fields of an element everyone writes (the product's LIVE_ELEMENT_FIELDS). */
  live: readonly string[];
  /** The shared content of an element read again, and the field its round is told by (resync-shared-fields.ts). */
  shared?: Readonly<Record<string, SharedFieldRule<unknown>>>;
  rounds?: { round: string; ofRound: readonly string[] };
  /** The last word on an element read again (livediagram's ideas). */
  settle?: (out: E, theirs: E, mine: E, was: E) => E;
  /** Tab fields with a merge of their own. */
  fields?: { readonly [K in keyof T]?: FieldRule<T> };
  /** The field of `fields` each room op of its own kind changes (`article`: `articles`). */
  byOp?: Readonly<Record<string, keyof T & string>>;
  /** Fields of `fields` a `tab-meta` carries whole, and so are put together as it lands (livesites' site). */
  whole?: readonly (keyof T & string)[];
};

/** A room op as far as this reads it. */
type Op = { kind: string } & Bag;

const TICKS = 'checklistItems';
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** A tab's things by page (articles, photos, models), put together one by one: `each` for one both may have changed. One
 *  they removed stays removed, and one removed here that they changed stays where theirs stands. */
export function rebaseRecord<V>(
  theirs: Readonly<Record<string, V>>,
  mine: Readonly<Record<string, V>>,
  was: Readonly<Record<string, V>>,
  each: (theirs: V, mine: V, was: V | undefined, side: Side) => V,
  side: Side,
): Record<string, V> | undefined {
  const out: Record<string, V> = { ...theirs };
  for (const key of new Set([...Object.keys(mine), ...Object.keys(was)])) {
    const [t, m, w] = [theirs, mine, was].map((r) => (Object.hasOwn(r, key) ? r[key] : undefined));
    if (same(m, w)) continue;
    if (m === undefined) {
      if (side.keep === 'theirs' && t !== undefined && !same(t, w)) side.leave(key, null);
      else delete out[key];
    } else if (t === undefined && w !== undefined) side.leave(key, m);
    else out[key] = t === undefined ? m : each(t, m, w, side);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** For `rebaseRecord`: a thing whose changes are told as ops, each about one part of it (`partOf`, null for what no person
 *  made). Different parts both stay; the same part is as `side` says. */
export function byOps<V, O>(
  diff: (before: V | undefined, after: V) => O[],
  apply: (to: V, ops: O[]) => V,
  partOf: (op: O) => string | null,
): (theirs: V, mine: V, was: V | undefined, side: Side) => V {
  return (theirs, mine, was, side) => {
    const ours = diff(was, mine);
    if (side.keep === 'mine') return apply(theirs, ours);
    const theirOps = new Map(diff(was, theirs).map((op) => [partOf(op), op] as const));
    return apply(
      theirs,
      ours.filter((op) => {
        const part = partOf(op);
        if (!theirOps.has(part)) return true;
        if (part !== null && !same(op, theirOps.get(part))) side.leave(part, op);
        return false;
      }),
    );
  };
}

const put = (out: Bag, field: string, value: unknown) => {
  if (value === undefined) delete out[field];
  else out[field] = value;
};

type ElementOp = { kind: string; id?: string; element?: El; set?: Bag; clear?: string[] };

// The element ops of a room op, or null for one that has none.
function elementOpsOf(op: Op): readonly ElementOp[] | null {
  if (op.kind === 'el') return [op.op as ElementOp];
  return op.kind === 'changeset' ? ((op.elementOps as ElementOp[] | undefined) ?? []) : null;
}

// What one element op made of an element that is not on screen: null when it took it away or changed nothing there.
function madeOf(was: El, { kind, element, set, clear = [] }: ElementOp): El | null {
  if (kind === 'remove') return null;
  if (kind !== 'patch') return element!;
  const out: Bag = { ...was, ...set };
  for (const field of clear) delete out[field];
  return { ...out, id: was.id, type: was.type };
}

export function createUnsavedEdits<T extends TabOf<E>, E extends El>(
  rules: UnsavedEditRules<T, E>,
) {
  const { live, shared = {}, rounds, settle, fields: fieldRules = {}, byOp = {} } = rules;
  const whole: readonly string[] = rules.whole ?? [];
  const apart = [...Object.keys(shared), ...(rounds ? [rounds.round] : [])];
  const ruleOf = (key: string) =>
    Object.hasOwn(fieldRules, key) ? (fieldRules as Record<string, FieldRule<T>>)[key] : undefined;

  // An element read again with the edits made here: the shared content each by its rule, the rest merged.
  function rebaseElement(theirs: E, mine: E, was: E, side: Side): E {
    if (theirs.type !== was.type) return mergeEdits(was, mine, theirs, side, side.leave);
    const merged = {
      ...mergeEdits(was, mine, theirs, { ...side, live, apart }, side.leave),
    } as Bag;
    for (const field of apart) put(merged, field, (mine as Bag)[field]);
    const out = rebaseSharedFields(theirs, merged as E, was, shared, rounds);
    return settle ? settle(out, theirs, mine, was) : out;
  }

  // An element as an op left it (`now`, made from `mine`, so what travels on its own is right already), with the edits
  // made here put back.
  function elementAfterOp(now: E, mine: E, was: E, side: Side): E {
    const out = mergeEdits(was, mine, now, { ...side, live, apart: [TICKS] }, side.leave);
    const ticks = mergeTicks((now as Bag)[TICKS], (mine as Bag)[TICKS], (was as Bag)[TICKS]);
    if (same((out as Bag)[TICKS], ticks)) return out;
    const settled = { ...out } as Bag;
    put(settled, TICKS, ticks);
    return settled as E;
  }

  /** The tab read again (`fetched`) with what was edited on `screen` since the save baseline back on top. */
  function rebase(fetched: T, screen: T, baseline: T | undefined, side: Side = MINE_LATER): T {
    if (!baseline || screen === baseline) return fetched;
    const index = (list: readonly E[]) => new Map(list.map((e) => [e.id, e] as const));
    const [was, mine, theirs] = [baseline, screen, fetched].map((t) => index(t.elements)) as [
      Map<string, E>,
      Map<string, E>,
      Map<string, E>,
    ];
    let changed = false;
    const elements = fetched.elements.flatMap((el) => {
      const [w, m] = [was.get(el.id), mine.get(el.id)];
      if (!w || same(w, m)) return [el];
      if (!m) {
        // Deleted here, and changed by someone meanwhile: back from a gap, their work stays.
        if (side.keep === 'theirs' && !same(w, el)) {
          side.leave('deleted', null);
          return [el];
        }
        changed = true;
        return [];
      }
      changed = true;
      return [rebaseElement(el, m, w, side)];
    });
    for (const el of screen.elements) {
      const w = was.get(el.id);
      if (theirs.has(el.id)) continue;
      // Added here; or changed here and deleted there, which stays deleted.
      if (!w) {
        elements.push(el);
        changed = true;
      } else if (!same(w, el)) side.leave('removed', el);
    }
    const out = { ...fetched } as T & Bag;
    // A field cleared here is one only the baseline has: an edit too, which the fetched copy must lose.
    for (const key of new Set([...Object.keys(screen), ...Object.keys(baseline)])) {
      const [m, w, t] = [screen, baseline, fetched].map((tab) => (tab as Bag)[key]);
      if (key === 'elements' || same(m, w)) continue;
      const rule = ruleOf(key);
      if (rule) put(out, key, rule(fetched, screen, baseline, side));
      else if (side.keep === 'theirs' && !same(t, w)) {
        if (!same(t, m)) side.leave(key, m);
        continue;
      } else put(out, key, m);
      changed = true;
    }
    return changed ? { ...out, elements } : fetched;
  }

  /** A peer's whole-tab op on screen: `applied` is `prev` with the op, `savedBefore` the save baseline from before it. The
   *  op is the peer's tab as they saved it, so what was edited here and not saved yet goes back on top, or a paste of many
   *  elements would take it off the screen and, the baseline moving too, out of every save. */
  function wholeTab(
    prev: T[],
    applied: T[],
    savedBefore: readonly T[],
    tabId: string,
    side: Side = MINE_LATER,
  ): T[] {
    const mine = prev.find((t) => t.id === tabId);
    const saved = savedBefore.find((t) => t.id === tabId);
    if (!mine || !saved || mine === saved) return applied;
    return applied.map((t) => (t.id === tabId ? rebase(t, mine, saved, side) : t));
  }

  /** The same for an op that changes some elements or some fields of a tab: `prev` with the op, which `apply` puts on any
   *  tabs. Costs the elements or the field the op names and nothing of the rest; what `apply` gives when nothing here was
   *  waiting to be saved. */
  function afterOp(
    prev: T[],
    apply: (tabs: T[]) => T[],
    op: Op,
    savedBefore: readonly T[] | undefined,
    side: Side = MINE_LATER,
  ): T[] {
    const applied = apply(prev);
    if (applied === prev && side.keep === 'mine') return applied;
    const find = (tabs: readonly T[] | undefined) => tabs?.find((t) => t.id === op.tabId);
    const [mine, now, was] = [find(prev), find(applied), find(savedBefore)];
    if (!mine || !now || !was || mine === was) return applied;
    const ops = elementOpsOf(op);
    const field = Object.hasOwn(byOp, op.kind) ? byOp[op.kind] : undefined;
    const tab = ops
      ? elementsAfterOp(mine, now, was, ops, side)
      : field
        ? mergedField(mine, now, was, field, apply, side)
        : op.kind === 'tab-meta'
          ? fieldsAfterOp(mine, now, was, op, apply, side)
          : now;
    return tab === now ? applied : applied.map((t) => (t === now ? tab : t));
  }

  function elementsAfterOp(mine: T, now: T, was: T, ops: readonly ElementOp[], side: Side): T {
    let elements = now.elements;
    const lastById = new Map(
      ops.flatMap((o) => {
        const id = o.element?.id ?? o.id;
        return id === undefined ? [] : [[id, o] as const];
      }),
    );
    for (const [id, last] of lastById) {
      const [m, n, w] = [mine.elements, elements, was.elements].map((list) =>
        list.find((el) => el.id === id),
      );
      if (!w || same(m, w)) continue;
      if (!m) {
        // Deleted here, and changed by someone meanwhile: back from a gap, their work stays (as in `rebase`).
        const back = side.keep === 'theirs' ? (madeOf(w, last) as E | null) : null;
        if (!back) continue;
        elements = elements.toSpliced(was.elements.indexOf(w), 0, back);
        side.leave('deleted', null);
      } else if (!n) side.leave('removed', m);
      else {
        const merged = elementAfterOp(n, m, w, side);
        elements = elements.map((el) => (el === n ? merged : el));
      }
    }
    return elements === now.elements ? now : { ...now, elements };
  }

  // A field with a merge of its own, changed here and not saved: as it is saved with the op, with what was done here.
  function mergedField(
    mine: T,
    now: T,
    was: T,
    field: string,
    apply: (tabs: T[]) => T[],
    side: Side,
  ): T {
    if (same((mine as Bag)[field], (was as Bag)[field])) return now;
    const theirs = apply([was])[0]!;
    const out = { ...now } as T & Bag;
    put(out, field, ruleOf(field)!(theirs, mine, was, side));
    return out;
  }

  // The fields of the tab someone else set. One changed here and not saved gives way, and that is told.
  function fieldsAfterOp(
    mine: T,
    now: T,
    was: T,
    op: Op,
    apply: (tabs: T[]) => T[],
    side: Side,
  ): T {
    const keys = [...Object.keys((op.patch ?? {})), ...((op.clear ?? []) as string[])];
    return keys.reduce((tab, key) => {
      if (whole.includes(key)) return mergedField(mine, tab, was, key, apply, side);
      const [m, n, w] = [mine, now, was].map((t) => (t as Bag)[key]);
      if (!ruleOf(key) && !same(m, w) && !same(m, n)) side.leave(key, m);
      return tab;
    }, now);
  }

  return { rebase, wholeTab, afterOp };
}
