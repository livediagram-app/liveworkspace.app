// The delta save (livediagram's docs/specs/006-document/delta-saves.md): an Editor's tab save sent as the element ops
// since a base copy the api stores, instead of the whole tab. The api rebuilds the whole tab from its stored copy and
// the ops, and stores it only when a digest proves the rebuild is exactly the tab the editor holds; anything else is
// refused `409 delta_refused`, and the editor saves the tab whole. The envelope is every product's; the ops are each
// product's own `diffToElementOps` and `applyElementOps`, which share these four shapes.

import { truncateName } from '@liveworkspace/model-core/names';
import { sha256Hex, sha256HexSync } from './sha256';

/** The path segment after the tab id: `POST /api/<items>/<id>/tabs/<tabId>/delta`. */
export const TAB_DELTA_SEGMENT = 'delta';

/** The most ops one delta carries. A diff past it saves little and costs the api an apply. Safe range: 100 to 2,000. */
export const TAB_DELTA_MAX_OPS = 500;

/** The largest share of the elements' JSON a delta body may be before the editor sends the tab whole instead. Safe
 *  range: 0.25 to 0.9. */
export const TAB_DELTA_MAX_SHARE = 0.5;

/** The error a refused delta answers, beside its `reason`. */
export const TAB_DELTA_REFUSED = 'delta_refused';

/** The revision an editor's save was made over, on the whole save and the delta (delta-saves.md "A save over a newer
 *  copy"): the api refuses the save `409 stale_base` when the stored tab is newer, rather than write over what
 *  someone else saved. Absent (an unload flush, an editor from before it), the save is stored as sent. */
export const TAB_BASE_REV_HEADER = 'X-Tab-Base-Rev';

/** What the save a closing page follows sent, as `tabSaveDigest` (delta-saves.md "A save nobody answered"). A page that
 *  closes with a save still out names the revision that save will make, in `TAB_BASE_REV_HEADER`; someone else's save
 *  can have made it instead, so the api compares the tab stored there with this. Absent (every other save, an editor
 *  from before it), the revision alone is checked. */
export const TAB_BASE_DIGEST_HEADER = 'X-Tab-Base-Digest';

/** The error a save made over an older copy answers. */
export const TAB_STALE_BASE = 'stale_base';

/** Whether the stored tab moved past the revision `header` names. An absent or unreadable header never refuses. */
export function saveIsStale(header: string | null, storedRev: number | undefined): boolean {
  if (header === null || storedRev === undefined || !/^\d{1,15}$/.test(header)) return false;
  return storedRev > Number(header);
}

/** Whether the revision a closing save names was made by another save than the one it follows. Only a stored tab at
 *  exactly that revision is digested: an older one is the closing save arriving first, a newer one `saveIsStale`. An
 *  absent or unreadable header never refuses. */
export async function baseIsAnotherSave(
  headers: Pick<Headers, 'get'>,
  stored: { rev: number } | null,
): Promise<boolean> {
  const digest = headers.get(TAB_BASE_DIGEST_HEADER);
  if (digest === null || !DIGEST.test(digest)) return false;
  if (!stored || headers.get(TAB_BASE_REV_HEADER) !== String(stored.rev)) return false;
  return (await digestOfJson(savedTabJson(stored))) !== digest;
}

// What the api says of a tab whatever a save sends: its row's fields, its folder and connection (the link's), and a
// page's knowledge record. Nobody's whole-tab save writes them, so none is lost by leaving them out.
const ROW_FIELDS: ReadonlySet<string> = new Set([
  ...['id', 'documentId', 'projectId', 'designId', 'siteId', 'rev', 'orderIndex', 'updatedAt'],
  ...['folder', 'folderColor', 'connection', 'targetName', 'knowledge'],
]);
// The same of a comment or an assignment, anywhere in the tab: who wrote it, when it was edited, whether it waits for
// Save and whether anyone was told.
const COMMENT_FIELDS: ReadonlySet<string> = new Set([
  ...['authorId', 'authorName', 'authorColor', 'tokenId', 'roomCredited'],
  ...['editedAt', 'waits', 'told'],
]);

// JSON with every object's keys in order and `without` left out: the api may store an object with its keys moved.
function sortedJson(value: unknown, without: ReadonlySet<string>): string {
  if (typeof value !== 'object' || value === null) return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map((v) => sortedJson(v, without)).join()}]`;
  const held = value as Record<string, unknown>;
  const parts: string[] = [];
  for (const key of Object.keys(held).sort()) {
    if (held[key] === undefined || without.has(key)) continue;
    parts.push(`${JSON.stringify(key)}:${sortedJson(held[key], without)}`);
  }
  return `{${parts.join()}}`;
}

// A tab's elements and its own fields, the name as the api shortens it.
function savedTabJson(tab: object): string {
  const own = Object.entries(tab).filter(([key]) => !ROW_FIELDS.has(key));
  const { name, ...rest } = Object.fromEntries(own) as Record<string, unknown>;
  return sortedJson(
    { ...rest, name: typeof name === 'string' ? truncateName(name) : name },
    COMMENT_FIELDS,
  );
}

/** SHA-256, lowercase hex, of a tab as a save sends it, equal for the tab the api stores from that save: what the api
 *  itself sets is left out. At once, for the page that is going. */
export function tabSaveDigest(tab: object): string {
  return sha256HexSync(new TextEncoder().encode(savedTabJson(tab)));
}

export type TabDeltaRefusal = 'too_many_ops' | 'no_base' | 'stale_base' | 'digest_mismatch';

export type TabDeltaOp<E> =
  | { kind: 'add'; element: E; at: number }
  | { kind: 'update'; element: E }
  | { kind: 'remove'; id: string }
  | { kind: 'reorder'; ids: string[] };

export type TabDeltaBody<E> = {
  // The revision the base copy is.
  baseRev: number;
  // elementsDigest of the editor's current elements, as it would send them whole.
  digest: string;
  ops: TabDeltaOp<E>[];
  // Every other field of the tab, as a whole save sends it.
  tab: Record<string, unknown>;
};

type AnyElement = Record<string, unknown> & { id: string };

const DIGEST = /^[0-9a-f]{64}$/;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isWhole = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;

const isElement = (v: unknown): v is AnyElement => isObject(v) && typeof v.id === 'string';

function isOp(v: unknown): v is TabDeltaOp<AnyElement> {
  if (!isObject(v)) return false;
  switch (v.kind) {
    case 'add':
      return isElement(v.element) && isWhole(v.at);
    case 'update':
      return isElement(v.element);
    case 'remove':
      return typeof v.id === 'string';
    case 'reorder':
      return Array.isArray(v.ids) && v.ids.every((id) => typeof id === 'string');
    default:
      return false;
  }
}

/** The delta body, or the message of the `400` it answers. A `tab.elements` is dropped: the elements come from the
 *  ops. The ops' elements are checked only for an id here; the rebuilt tab meets the product's schema gate. */
export function parseTabDelta(body: unknown): TabDeltaBody<AnyElement> | string {
  if (!isObject(body)) return 'expected a JSON object';
  if (!isWhole(body.baseRev)) return 'invalid baseRev';
  if (typeof body.digest !== 'string' || !DIGEST.test(body.digest)) return 'invalid digest';
  if (!Array.isArray(body.ops) || !body.ops.every(isOp)) return 'invalid ops';
  if (!isObject(body.tab)) return 'invalid tab';
  const { elements: _elements, ...tab } = body.tab;
  void _elements;
  return { baseRev: body.baseRev, digest: body.digest, ops: body.ops, tab };
}

/** SHA-256, lowercase hex, of the elements' JSON: what both ends compare to prove a rebuild. */
export function elementsDigest(elements: readonly unknown[]): Promise<string> {
  return digestOfJson(JSON.stringify(elements));
}

/** elementsDigest at once, for the unload flush, which cannot wait for Web Crypto. */
export function elementsDigestSync(elements: readonly unknown[]): string {
  return sha256HexSync(new TextEncoder().encode(JSON.stringify(elements)));
}

function digestOfJson(json: string): Promise<string> {
  return sha256Hex(new TextEncoder().encode(json));
}

type DeltaPlanArgs<E extends { id: string }> = {
  base: { rev: number; elements: E[] } | null;
  tab: { elements: E[] };
  diff: (before: E[], after: E[]) => TabDeltaOp<E>[];
};

/** A delta to send: its body, the digest of the current elements, its op count, and the ids of the elements it
 *  adds or updates (`changed`) and removes (`removed`), which a draft keeps to tell whether it landed. */
export type TabDeltaPlan = {
  body: string;
  digest: string;
  ops: number;
  changed: string[];
  removed: string[];
};

// The ids a diff adds or updates, and the ids it removes; a reorder names no element of its own.
function idsOf<E extends { id: string }>(
  ops: readonly TabDeltaOp<E>[],
): { changed: string[]; removed: string[] } {
  const changed: string[] = [];
  const removed: string[] = [];
  for (const op of ops) {
    if (op.kind === 'remove') removed.push(op.id);
    else if (op.kind !== 'reorder') changed.push(op.element.id);
  }
  return { changed, removed };
}

// Everything but the digest: null to save whole, or the elements' JSON and the body for a digest.
function draftTabDelta<E extends { id: string }>(
  args: DeltaPlanArgs<E>,
): {
  elementsJson: string;
  ops: number;
  changed: string[];
  removed: string[];
  body: (digest: string) => string;
} | null {
  const { base, tab } = args;
  if (!base) return null;
  const ops = args.diff(base.elements, tab.elements);
  if (ops.length > TAB_DELTA_MAX_OPS) return null;
  const elementsJson = JSON.stringify(tab.elements);
  const { elements: _elements, ...fields } = tab;
  void _elements;
  // Sized with a stand-in digest of the same length, so the hash is taken only once a delta is worth sending.
  const body = (digest: string) => JSON.stringify({ baseRev: base.rev, digest, ops, tab: fields });
  if (body('0'.repeat(64)).length > elementsJson.length * TAB_DELTA_MAX_SHARE) return null;
  return { elementsJson, ops: ops.length, ...idsOf(ops), body };
}

/** The delta to send for `tab`, or null to save it whole: no base copy, more than TAB_DELTA_MAX_OPS ops, or a body
 *  longer than TAB_DELTA_MAX_SHARE of the elements' JSON. `tab` is the tab as the whole save would send it. */
export async function planTabDelta<E extends { id: string }>(
  args: DeltaPlanArgs<E>,
): Promise<TabDeltaPlan | null> {
  const draft = draftTabDelta(args);
  if (!draft) return null;
  const digest = await digestOfJson(draft.elementsJson);
  return planOf(draft, digest);
}

/** planTabDelta at once, for the unload flush, which cannot wait for Web Crypto: the same plan, its digest taken in
 *  plain code (the same SHA-256, byte for byte). */
export function planTabDeltaSync<E extends { id: string }>(
  args: DeltaPlanArgs<E>,
): TabDeltaPlan | null {
  const draft = draftTabDelta(args);
  if (!draft) return null;
  const digest = sha256HexSync(new TextEncoder().encode(draft.elementsJson));
  return planOf(draft, digest);
}

/** The room op an Editor sends once its save of a tab lands (delta-saves.md "A peer's save moves the base copy"): the
 *  revision it wrote and the digest of the elements now stored, after the save's element ops. A peer whose save
 *  baseline hashes to `digest` holds it as its base copy at `rev`. Changes no content; every product's room relays
 *  it as a mutation op, for its order. */
// `refetch` (livedesign/docs/specs/006-design/delta-saves.md "A save too large to relay"): the save's ops were too
// large for the room to relay, so every peer reads the tab again rather than wait for ops that never come.
export type TabSavedOp = {
  kind: 'tab-saved';
  tabId: string;
  rev: number;
  digest: string;
  refetch?: true;
};

/** The digest a `tab-saved` carries when the sender holds no copy to hash: matches no stored tab, so no peer adopts. */
export const ZERO_DIGEST = '0'.repeat(64);

/** The largest op frame an editor sends: the room's frame cap (api-kit ROOM_FRAME_MAX_CHARS, 256 K) less room for the
 *  envelope the room wraps a relayed op in. A larger op is dropped by the room unread, so it is never sent. */
export const ROOM_RELAY_MAX_CHARS = 255 * 1024;

/** Whether a received `tab-saved` op's fields are well formed: a tab id, a whole revision, a digest and `refetch`
 *  absent or true. */
export function tabSavedIsWellFormed(op: Record<string, unknown>): boolean {
  return (
    typeof op.tabId === 'string' &&
    isWhole(op.rev) &&
    typeof op.digest === 'string' &&
    DIGEST.test(op.digest) &&
    (op.refetch === undefined || op.refetch === true)
  );
}

function planOf(
  draft: NonNullable<ReturnType<typeof draftTabDelta>>,
  digest: string,
): TabDeltaPlan {
  return {
    body: draft.body(digest),
    digest,
    ops: draft.ops,
    changed: draft.changed,
    removed: draft.removed,
  };
}
