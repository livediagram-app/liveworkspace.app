// A save from here that nobody answered (each product's docs/specs/006-*/delta-saves.md "A save nobody answered"): its
// connection dropped or it timed out after the api stored it. The next save is then refused as made over an older copy,
// and the copy read back holds that save. The save baseline does not, so what this editor itself saved would read as
// someone else's: a shape added by it and changed since went back to how it was saved, and one deleted since came
// back. So whatever the copy read holds just as such a save sent it counts as the copy the edits here were made over.

type El = { readonly id: string };
type WithElements = { readonly elements: readonly El[] };

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** `base` elements with what `sent` (this editor's unanswered saves, oldest first) changed and `stored` now holds. */
export function elementsWithOwnSaves<E extends El>(
  base: readonly E[],
  sent: readonly (readonly E[])[],
  stored: readonly E[],
): E[] {
  const out = new Map(base.map((el) => [el.id, el] as const));
  const before = new Set(out.keys());
  const there = new Map(stored.map((el) => [el.id, el] as const));
  const matched = new Set<string>();
  for (const elements of sent) {
    for (const el of elements) {
      const now = there.get(el.id);
      if (!now || matched.has(el.id)) continue;
      const landed = same(now, el);
      if (landed) matched.add(el.id);
      // One the save added is stored only because it landed, whoever has changed it since.
      if (landed || !before.has(el.id)) out.set(el.id, el);
    }
    const held = new Set(elements.map((el) => el.id));
    for (const id of before) if (!held.has(id) && !there.has(id)) out.delete(id);
  }
  return [...out.values()];
}

// The same for named values: a tab's fields, or one level into a field that holds a record (a tab's articles).
function valuesWithOwnSave(
  base: Record<string, unknown>,
  sent: Record<string, unknown>,
  stored: Record<string, unknown>,
  deep: boolean,
): Record<string, unknown> {
  const out = { ...base };
  for (const key of new Set([...Object.keys(base), ...Object.keys(sent)])) {
    if (deep && key === 'elements') continue;
    const [was, own, now] = [base[key], sent[key], stored[key]];
    if (deep && isRecord(was) && isRecord(own) && isRecord(now)) {
      out[key] = valuesWithOwnSave(was, own, now, false);
    } else if (same(own, now)) {
      if (own === undefined) delete out[key];
      else out[key] = own;
    }
  }
  return out;
}

/** A tab's fields as saved over `stored`, a copy someone else saved: each one changed here since `baseline`, or since
 *  one of this editor's own saves (`sent`) that the copy holds, and the rest as stored. All of `mine` with no baseline
 *  to tell. For the closing page, whose elements are merged on their own. */
export function fieldsOntoStored(
  baseline: Record<string, unknown> | undefined,
  sent: readonly Record<string, unknown>[],
  mine: Record<string, unknown>,
  stored: Record<string, unknown>,
): Record<string, unknown> {
  if (!baseline) return mine;
  const was = sent.reduce((base, save) => valuesWithOwnSave(base, save, stored, true), baseline);
  const out = { ...stored };
  for (const key of new Set([...Object.keys(was), ...Object.keys(mine)])) {
    if (key === 'elements' || same(was[key], mine[key])) continue;
    if (mine[key] === undefined) delete out[key];
    else out[key] = mine[key];
  }
  return out;
}

/** The save baseline of a tab with what this editor's unanswered saves of it (`sent`, oldest first) changed, wherever
 *  `stored`, the tab as read back, holds it: what a rebase of the edits here is judged against. `baseline` itself when
 *  none of them landed. */
export function baseWithOwnSaves<T extends WithElements>(
  baseline: T | undefined,
  sent: readonly T[] | undefined,
  stored: T,
): T | undefined {
  if (!baseline || !sent || sent.length === 0) return baseline;
  const fields = sent.reduce<Record<string, unknown>>(
    (base, save) => valuesWithOwnSave(base, save, stored, true),
    baseline as Record<string, unknown>,
  );
  const elements = elementsWithOwnSaves(
    baseline.elements,
    sent.map((save) => save.elements),
    stored.elements,
  );
  const out = { ...(fields as T), elements };
  return same(out, baseline) ? baseline : out;
}
