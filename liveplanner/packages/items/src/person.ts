// The public id of a person on items (docs/specs/026-plan/blueprints/item-store.md "Security and
// trust"). A guest's owner id is their credential (docs/specs/014-identity/auth-and-guest-access.md),
// so items never carry it: authors and voters are keyed by a one-way hash every client can compute
// for itself (to find its own votes and its own face-down cards) and nobody can reverse.

import { sha256, sha256Fallback } from '@liveworkspace/model-core/sha256';
import { isItemPerson, type ItemFieldValue, type ItemFields } from './item';

const PREFIX = 'liveplanner-item-person:';

export async function itemPersonId(ownerId: string): Promise<string> {
  return idOf(await sha256(preimage(ownerId)));
}

const preimage = (ownerId: string) => new TextEncoder().encode(PREFIX + ownerId);
const idOf = (digest: Uint8Array): string =>
  Array.from(digest.slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');

// An account's or a guest's own id, as liveworkspace writes them.
const OWNER_ID = /^(?:user|guest)_/;

/** A person's id as a card may hold and answer it: an account's or a guest's own id becomes the one `itemPersonId`
 *  makes of it, so the card names the same person and hands nobody's id out
 *  (docs/specs/013-workspace/share-roles.md "Ids a Viewer sees"); any other id is as it is. At once, since a field's
 *  check and a stored row's read cannot wait for Web Crypto. */
export function publicPersonId(id: string): string {
  return OWNER_ID.test(id) ? idOf(sha256Fallback(preimage(id))) : id;
}

function publicValue(value: ItemFieldValue): ItemFieldValue {
  if (Array.isArray(value)) {
    if (!value.some(isItemPerson)) return value;
    return value.map((v) => publicValue(v as ItemFieldValue)) as ItemFieldValue;
  }
  if (isItemPerson(value)) {
    const id = publicPersonId(value.id);
    return id === value.id ? value : { ...value, id };
  }
  return typeof value === 'object' && value !== null
    ? (publicKeys(value as Record<string, unknown>) as ItemFieldValue)
    : value;
}

// A Votes field's dots by voter, and a Time Spent field's `people` and the `by` of its rows.
function publicKeys(value: Record<string, unknown>): Record<string, unknown> {
  const { people } = value;
  if (typeof people === 'object' && people !== null) {
    const rows = (list: unknown) =>
      Array.isArray(list)
        ? list.map((r: { by?: unknown }) =>
            typeof r?.by === 'string' ? { ...r, by: publicPersonId(r.by) } : r,
          )
        : list;
    return {
      ...value,
      people: publicKeys(people as Record<string, unknown>),
      entries: rows(value.entries),
      running: rows(value.running),
    };
  }
  if (!Object.keys(value).some((key) => OWNER_ID.test(key))) return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [publicPersonId(k), v]));
}

/** Stored fields with every person in them under `publicPersonId`: what a card from before its writes were checked
 *  reads as. The same fields back when they name nobody by an owner id. */
export function withPublicPeople(fields: ItemFields): ItemFields {
  let out: ItemFields | null = null;
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    const next = publicValue(value);
    if (next !== value) (out ??= { ...fields })[key] = next;
  }
  return out ?? fields;
}

/** Whether stored JSON may name a person by an owner id: a cheap look, before any walk. */
export const mayHoldOwnerIds = (json: string): boolean =>
  json.includes('"user_') || json.includes('"guest_');

// Whether a person id is one itemPersonId made, so a liveworkspace identity's (docs/specs/026-plan/items.md
// "Accounts are marked"): never a custom assignee's `n-` slug or a template's `example-` person.
const PERSON_ID = /^[0-9a-f]{24}$/;
export const isIdentityPersonId = (id: string): boolean => PERSON_ID.test(id);

// A team's member as people on cards name them (docs/specs/026-plan/items.md "Who may do what"): only someone who
// joined, with an account; named by their name, else their address's local part, and coloured by `colour` (the one
// Automatic rule, @liveworkspace/settings/presence, which this package does not take in). The editor's assignee picker
// and the api's import matching (tracker-import.md "Agents") both make them so, so a match is the same person.
export async function teamMemberPersonOf(
  member: { userId: string | null; email?: string | null; name: string | null; status: string },
  colour: (name: string) => string,
): Promise<{ id: string; name: string; color: string } | null> {
  if (member.status !== 'joined' || !member.userId) return null;
  const name = member.name ?? member.email?.split('@')[0] ?? null;
  if (!name) return null;
  return { id: await itemPersonId(member.userId), name, color: colour(name) };
}
