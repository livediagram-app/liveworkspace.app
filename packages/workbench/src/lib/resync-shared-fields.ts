// A resync's unsaved element put back on the fetched copy, without the shared content it is behind on (each product's
// docs/specs/012-collaboration/resync-without-reload.md "Fault 2").
//
// Some of an element is everyone's and travels as deltas, not with the element: its comments, answers, notes. An
// element changed here during the gap holds that content as it was before the gap, so putting it back whole took away
// what peers added meanwhile, and the next save then stored the loss. (The save's ledger merge does not bring it
// back: the room's cursor was adopted at the reconnect, so the save says it has seen those deltas.)
//
// So each shared field is settled on its own, against the save baseline: unchanged here, the fetched value; unchanged
// there, ours; changed on both sides, by the field's rule. Pure, and run only for elements changed here at a resync.

/** Settles a field both sides changed. Undefined is an absent field. */
export type SharedFieldRule<E> = (theirs: E, mine: E, base: E) => unknown;

type Bag = Record<string, unknown>;

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** `mine` with every field of `rules` settled. `round` names the field that says which round the `ofRound` fields
 *  belong to: answers of two rounds are never mixed, so a round started on either side brings its own. */
export function rebaseSharedFields<E extends object>(
  theirs: E,
  mine: E,
  base: E,
  rules: Readonly<Record<string, SharedFieldRule<unknown>>>,
  rounds?: { round: string; ofRound: readonly string[] },
): E {
  const [t, m, b] = [theirs as Bag, mine as Bag, base as Bag];
  let whole: Bag | null = null;
  if (rounds && !same(t[rounds.round], m[rounds.round])) {
    whole = same(m[rounds.round], b[rounds.round]) ? t : m;
  }
  const out: Bag = { ...m };
  const put = (field: string, value: unknown) => {
    if (value === undefined) delete out[field];
    else out[field] = value;
  };
  if (whole && rounds) put(rounds.round, whole[rounds.round]);
  for (const [field, rule] of Object.entries(rules)) {
    if (whole && rounds?.ofRound.includes(field)) put(field, whole[field]);
    else if (same(m[field], b[field])) put(field, t[field]);
    else if (!same(t[field], b[field])) put(field, rule(t[field], m[field], b[field]));
  }
  return out as E;
}

/** The fetched value: a state the room settles whole (a running clock, a board game). */
export const takeTheirs: SharedFieldRule<unknown> = (theirs) => theirs;

/** This editor's value: a field with no smaller part to merge. */
export const takeMine: SharedFieldRule<unknown> = (_theirs, mine) => mine;

/** A list whose items carry an id: the fetched list, less what was removed here, with what was changed or added here.
 *  An addition past `max` does not land, as its delta would not. */
export function mergeById(max: number, key = 'id'): SharedFieldRule<unknown> {
  return (theirs, mine, base) => {
    const list = (v: unknown) => (Array.isArray(v) ? (v as Bag[]) : []);
    const [ours, was, stored] = [list(mine), list(base), list(theirs)];
    const oursById = new Map(ours.map((i) => [i[key], i]));
    const wasById = new Map(was.map((i) => [i[key], i]));
    const storedIds = new Set(stored.map((i) => i[key]));
    const out = stored.flatMap((item) => {
      const [own, before] = [oursById.get(item[key]), wasById.get(item[key])];
      if (!own) return before ? [] : [item];
      return [before && same(own, before) ? item : own];
    });
    for (const item of ours) {
      if (out.length >= max) break;
      if (!storedIds.has(item[key]) && !wasById.has(item[key])) out.push(item);
    }
    return out.length > 0 ? out : undefined;
  };
}

/** A comment thread: its comments by id, and its other fields (resolved) as whichever side changed them. */
export function mergeThread(max: number): SharedFieldRule<unknown> {
  const comments = mergeById(max);
  return (theirs, mine, base) => {
    const [t, m, b] = [theirs, mine, base].map((v) => (v ?? {}) as Bag) as [Bag, Bag, Bag];
    const merged = comments(t.comments, m.comments, b.comments);
    if (merged === undefined) return undefined;
    // A thread gone on one side has no other fields to speak for: the side that still has it does.
    if (!mine) return { ...t, comments: merged };
    if (!theirs) return { ...m, comments: merged };
    const out: Bag = { ...t, comments: merged };
    for (const field of new Set([...Object.keys(m), ...Object.keys(b)])) {
      if (field === 'comments' || same(m[field], b[field])) continue;
      if (m[field] === undefined) delete out[field];
      else out[field] = m[field];
    }
    return out;
  };
}

/** Threads kept by key (a Sheet's cells): each settled as one thread is. */
export function mergeThreads(max: number): SharedFieldRule<unknown> {
  const thread = mergeThread(max);
  return (theirs, mine, base) => {
    const [t, m, b] = [theirs, mine, base].map((v) => (v ?? {}) as Bag) as [Bag, Bag, Bag];
    const out: Bag = {};
    for (const key of new Set([...Object.keys(t), ...Object.keys(m)])) {
      const value = same(m[key], b[key])
        ? t[key]
        : same(t[key], b[key])
          ? m[key]
          : thread(t[key], m[key], b[key]);
      if (value !== undefined) out[key] = value;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  };
}

const rowsOf = (v: unknown) =>
  Array.isArray(v) ? (v as { text?: unknown; done?: unknown }[]) : [];

/** A checklist's rows as the side that wrote in them has them (here, when both did), each tick not changed on that side
 *  taking the other's. Rows have no id, so a row is its text, as its delta names it. */
export const mergeTicks: SharedFieldRule<unknown> = (theirs, mine, base) => {
  const words = (v: unknown) => (Array.isArray(v) ? rowsOf(v).map((row) => row.text) : v);
  return same(words(mine), words(base)) ? ticksOn(theirs, mine, base) : ticksOn(mine, theirs, base);
};

// `mine`'s rows, each tick it did not change as `theirs` has it.
const ticksOn: SharedFieldRule<unknown> = (mine, theirs, base) => {
  if (!Array.isArray(mine)) return mine;
  const [stored, was] = [rowsOf(theirs), rowsOf(base)];
  return rowsOf(mine).map((row, i) => {
    const at = <T extends { text?: unknown }>(rows: T[]) =>
      rows[i]?.text === row.text ? rows[i] : rows.find((r) => r.text === row.text);
    const [there, before] = [at(stored), at(was)];
    return there && before && before.done === row.done && there.done !== row.done
      ? { ...row, done: there.done }
      : row;
  });
};

/** What the merge of a tab's dot vote reads: its round, whether casting is open, and each element's dots, one voter id
 *  per dot. */
type SharedVote = {
  round?: string;
  active: boolean;
  votes: Record<string, string[]>;
};

/** A tab's vote changed on both sides of a gap, merged by voter: everyone's dots are everyone's, so neither side's map
 *  replaces the other's. For each element and voter, the side that changed the count since the save baseline decides;
 *  when both did, the one that changed it more (a dot both have seen is one dot, not two). Everything else about the
 *  vote takes the side that changed it. A round that ended there takes no late dot from here; two rounds are never
 *  mixed: a round started on either side stands, and one cleared there stays cleared. Undefined is no vote. */
export function mergeVote<V extends SharedVote>(
  theirs: V | undefined,
  mine: V | undefined,
  base: V | undefined,
): V | undefined {
  if (same(mine, base)) return theirs;
  if (same(theirs, base)) return mine;
  // Whether what changed here is of the round the baseline had, rather than one started here.
  const ofBase = !!base && (!mine || mine.round === base.round);
  if (!mine) return theirs && theirs.round !== base?.round ? theirs : undefined;
  if (!theirs || theirs.round !== mine.round) return ofBase ? theirs : mine;
  const [t, m, b] = [theirs as Bag, mine as Bag, (base?.round === mine.round ? base : {}) as Bag];
  const out: Bag = { ...t };
  for (const field of new Set([...Object.keys(m), ...Object.keys(b)])) {
    if (field === 'votes' || same(m[field], b[field])) continue;
    if (m[field] === undefined) delete out[field];
    else out[field] = m[field];
  }
  const votes = theirs.active
    ? mergeDots(theirs.votes, mine.votes, (b.votes ?? {}) as SharedVote['votes'])
    : theirs.votes;
  return { ...out, votes } as V;
}

function mergeDots(
  theirs: SharedVote['votes'],
  mine: SharedVote['votes'],
  base: SharedVote['votes'],
): SharedVote['votes'] {
  // An element id is any text, so a key is read only when the map holds it itself (vote-rules.ts `dotsOn`).
  const dots = (votes: SharedVote['votes'], key: string): string[] =>
    Object.hasOwn(votes, key) && Array.isArray(votes[key]) ? votes[key] : [];
  const out = new Map(Object.entries(theirs));
  for (const key of new Set([...Object.keys(mine), ...Object.keys(base)])) {
    const [there, here, was] = [dots(theirs, key), dots(mine, key), dots(base, key)];
    if (same(here, was)) continue;
    const list = [...there];
    for (const voter of new Set([...here, ...was])) {
      const count = (ids: string[]) => ids.filter((id) => id === voter).length;
      const [t, m, b] = [count(there), count(here), count(was)];
      if (Math.abs(m - b) <= Math.abs(t - b)) continue;
      for (let n = t; n < m; n += 1) list.push(voter);
      // The dots that come off are the last put on, as a retraction takes them.
      for (let n = t; n > m; n -= 1) list.splice(list.lastIndexOf(voter), 1);
    }
    out.set(key, list);
  }
  return Object.fromEntries(out);
}
