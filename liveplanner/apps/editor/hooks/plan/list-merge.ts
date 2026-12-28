// Two people changing one list of a card at the same moment (docs/specs/026-plan/items.md "Changing items"; blueprint
// item-store.md "Lists changed at once"). A list (a checklist, labels, the people, cards or pictures of a field that
// holds several) is written whole, so the second write to land takes the first one's change away. The editor whose
// write landed second hears both: it puts the lost change back, as one more quiet write. Exactly one side does (the
// first sees nothing land before its own), so two editors never answer each other. Pure but for what it remembers.
import {
  ITEM_CHECKLIST_MAX,
  type Item,
  type ItemFieldValue,
  type ItemPatch,
  type ItemWrite,
} from '@liveplanner/items';

type Value = ItemFieldValue | undefined;

// How long an edit waits to hear the change that landed just before it.
const HEAR_MS = 10_000;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// What makes an entry itself: a step's words, a person's or a picture's id, a label or a card's id.
function keyOf(entry: ItemFieldValue): string {
  if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
    if (typeof entry.id === 'string') return `id:${entry.id}`;
    if (typeof entry.text === 'string') return `text:${entry.text}`;
  }
  return JSON.stringify(entry);
}

// The entries by key, a repeated one numbered, so two steps with the same words stay two.
function keyed(list: readonly ItemFieldValue[]): Map<string, ItemFieldValue> {
  const out = new Map<string, ItemFieldValue>();
  for (const entry of list) {
    const key = keyOf(entry);
    let n = 0;
    while (out.has(`${key}#${n}`)) n++;
    out.set(`${key}#${n}`, entry);
  }
  return out;
}

const listOf = (v: Value): ItemFieldValue[] | null =>
  v === undefined ? [] : Array.isArray(v) ? v : null;

// Each entry of `base` that `next` has reworded in its place (a step's text edited), by its old key.
function reworded(base: Map<string, ItemFieldValue>, next: Map<string, ItemFieldValue>) {
  const out = new Map<string, string>();
  if (base.size !== next.size) return out;
  const now = [...next.keys()];
  [...base.keys()].forEach((key, i) => {
    const at = now[i]!;
    if (at !== key && !next.has(key) && !base.has(at)) out.set(key, at);
  });
  return out;
}

/** `mine` with what `theirs` changed of `base` as well: theirs added after the entry it follows, theirs removed gone,
 * a step ticked or reworded by them so. Where both changed one entry, mine stands. Undefined for an empty list, null
 * when a value is no list. */
export function mergedList(base: Value, mine: Value, theirs: Value): { value: Value } | null {
  const [b, m, t] = [listOf(base), listOf(mine), listOf(theirs)];
  if (!b || !m || !t) return null;
  const [was, own, other] = [keyed(b), keyed(m), keyed(t)];
  const [ownWords, otherWords] = [reworded(was, own), reworded(was, other)];
  const out: [string, ItemFieldValue][] = [];
  // Where each of their entries sits in the merged list, by its key there.
  const placed = new Map<string, string>();
  const wasOf = new Map([...ownWords].map(([before, now]) => [now, before]));
  for (const [key, entry] of own) {
    const before = wasOf.get(key) ?? key;
    const from = was.get(before);
    const theirKey = otherWords.get(before) ?? before;
    const their = other.get(theirKey);
    // Gone from theirs: they removed it, unless it is one I added or changed.
    if (from !== undefined && their === undefined) {
      if (key !== before || !same(entry, from)) out.push([key, entry]);
      continue;
    }
    if (from === undefined || their === undefined) {
      out.push([key, entry]);
      if (their !== undefined) placed.set(theirKey, key);
      continue;
    }
    out.push([key, eachPart(from, entry, their)]);
    placed.set(theirKey, key);
  }
  let after: string | null = null;
  for (const [key, entry] of other) {
    const at = placed.get(key);
    if (at !== undefined) {
      after = at;
      continue;
    }
    // One I removed stays removed.
    if (was.has(key) || [...otherWords.values()].includes(key)) continue;
    const i: number = after === null ? 0 : out.findIndex(([k]) => k === after) + 1;
    out.splice(i, 0, [`theirs:${key}`, entry]);
    after = `theirs:${key}`;
  }
  const list = out.map(([, entry]) => entry);
  return { value: list.length ? list : undefined };
}

// One entry both hold: each part (a step's words, its tick) as whoever changed it left it, mine where both did.
function eachPart(
  from: ItemFieldValue,
  mine: ItemFieldValue,
  theirs: ItemFieldValue,
): ItemFieldValue {
  const parts = [from, mine, theirs];
  if (!parts.every((p) => p && typeof p === 'object' && !Array.isArray(p))) return mine;
  const [f, m, t] = parts as Record<string, ItemFieldValue>[];
  const out: Record<string, ItemFieldValue> = { ...m };
  for (const key of new Set([...Object.keys(f!), ...Object.keys(t!)]))
    if (same(m![key], f![key]) && !same(t![key], f![key])) {
      if (t![key] === undefined) delete out[key];
      else out[key] = t![key]!;
    }
  return out;
}

// One of this person's list changes, from when it is sent to when what landed before it is known.
type ListEdit = {
  item: string;
  // The card's rev it was made at.
  at: number;
  // The card's rev it landed as; null while it is on its way.
  landed: number | null;
  since: number;
  fields: Map<string, { base: Value; mine: Value }>;
  // The card as others' changes left it, by its rev then.
  heard: Map<number, Item>;
};

/** This person's list changes on their way, and the write that puts back what one of them took away. */
export class ListEdits {
  private edits: ListEdit[] = [];
  private readonly now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  /** A write about to be sent, with the cards as they were; what to call once it is over, with the card as the api
   * stored it (nothing when it did not land). A second call changes nothing. */
  sent(write: ItemWrite, items: readonly Item[]): (stored?: Item) => void {
    const nothing = () => {};
    if (write.kind !== 'patch') return nothing;
    const before = items.find((i) => i.id === write.id);
    if (!before) return nothing;
    const fields = new Map<string, { base: Value; mine: Value }>();
    const keys = [...Object.keys(write.patch.set ?? {}), ...(write.patch.clear ?? [])];
    for (const key of keys) {
      const base = before.fields[key];
      const mine = write.patch.set?.[key];
      // A list both before and after (or none on one side): anything else is one value, the last write's.
      if ((Array.isArray(base) || Array.isArray(mine)) && listOf(base) && listOf(mine))
        fields.set(key, { base, mine });
    }
    if (fields.size === 0) return nothing;
    const edit: ListEdit = {
      item: write.id,
      at: before.rev,
      landed: null,
      since: this.now(),
      fields,
      heard: new Map(),
    };
    this.edits.push(edit);
    return (stored) => {
      if (edit.landed !== null) return;
      // Nothing landed between the card it was made on and it: nothing was taken away.
      if (!stored || stored.rev <= edit.at + 1) this.edits = this.edits.filter((e) => e !== edit);
      else {
        edit.landed = stored.rev;
        edit.since = this.now();
      }
    };
  }

  /** Cards as someone else's change left them. */
  heard(items: readonly Item[]): void {
    if (this.edits.length === 0) return;
    for (const item of items)
      for (const e of this.edits)
        if (e.item === item.id && item.rev > e.at) e.heard.set(item.rev, item);
  }

  /** The writes that put back what this person's landed changes took away, each asked for once. `cardOf`: the card as it
   * is now. */
  repairs(cardOf: (id: string) => Item | undefined): ItemWrite[] {
    if (this.edits.length === 0) return [];
    const out: ItemWrite[] = [];
    this.edits = this.edits.filter((edit) => {
      if (edit.landed === null) return true;
      const theirs = edit.heard.get(edit.landed - 1);
      if (!theirs) return this.now() - edit.since < HEAR_MS;
      const card = cardOf(edit.item);
      const patch = card ? repairOf(edit, theirs, card) : null;
      if (patch) out.push({ kind: 'patch', id: edit.item, patch });
      return false;
    });
    return out;
  }
}

function repairOf(edit: ListEdit, theirs: Item, card: Item): ItemPatch | null {
  const set: Item['fields'] = {};
  const clear: string[] = [];
  for (const [field, { base, mine }] of edit.fields) {
    const other = theirs.fields[field];
    if (same(other, base) || same(other, mine)) continue;
    const both = mergedList(base, mine, other);
    if (!both || same(both.value, mine)) continue;
    // Changed again since mine landed: only what was lost is laid over that.
    const now = card.fields[field];
    const next = same(now, mine) ? both : mergedList(mine, now, both.value);
    if (!next || same(next.value, now)) continue;
    // Past the most a checklist holds, mine stands (any other list's limit is the api's to say).
    if (field === 'checklist' && (listOf(next.value)?.length ?? 0) > ITEM_CHECKLIST_MAX) continue;
    if (next.value === undefined) clear.push(field);
    else set[field] = next.value;
  }
  if (Object.keys(set).length === 0 && clear.length === 0) return null;
  return {
    ...(Object.keys(set).length ? { set } : {}),
    ...(clear.length ? { clear } : {}),
  };
}
