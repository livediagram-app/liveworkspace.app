// Moving an item to another folder or space for an API client (the one MCP's move_item, any script with an `lwt_` token):
// `GET /api/<collection>/:id/move?team=` says what a move would do, `POST /api/<collection>/:id/move` `{folderId?, teamId?}`
// makes it (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Moving a folder to another space";
// liveworkspace/docs/specs/021-mcp/mcp.md "Folders and moving"). The index decides who may, in the PATCH the Explorer's
// own move makes; this only reads what the Explorer's Move Folder step tells a person, for one item.
//
// Without a `teamId` the item stays in its space: the index refuses a folder of any other, so a client that left the
// space out can never change who sees the item. An item that is archived or in the Trash is refused, since the index
// reads a move of an archived one as bringing it back.

import { otherSpaces, ownSpaceIdOf, type OwnClaim } from '@liveworkspace/api-schema/own-space';
import type { IndexClient, Item, UpdateItemInput } from '@liveworkspace/index-client';
import { indexRefusal } from './lists';

export type MoveDoor = 'plan' | 'move';

/** Which door a request is: `GET` or `POST /api/<collection>/:id/move`, else null. */
export function moveDoorOf(segments: readonly string[], method: string): MoveDoor | null {
  if (segments.length !== 4 || !segments[2] || segments[3] !== 'move') return null;
  return method === 'GET' ? 'plan' : method === 'POST' ? 'move' : null;
}

/** Some people, by name: how many, and the first names that are known. */
export type MovePeople = { count: number; names: string[] };

export const MOVE_NAMES_MAX = 6;

export type ItemMovePlan = {
  id: string;
  name: string;
  // Where it is now: `teamId` null is the caller's own space, `folderId` null its top.
  from: { teamId: string | null; folderId: string | null };
  to: { teamId: string | null };
  // False: it stays among the same people, and everything below is empty.
  changesSpace: boolean;
  // Who opens it after and not before, and before and not after. Null while accounts can't say.
  gains: MovePeople | null;
  loses: MovePeople | null;
  // It has a share link, which keeps working; it has a Community post, which stops showing in a space whose
  // organisation has Community publishing off.
  linked: boolean;
  posted: boolean;
  // What all of this came to, in one short word: anything above differs, and it differs.
  version: string;
};

type Person = { userId: string | null; name: string | null; status: string };

export type MoveDeps = {
  client: IndexClient;
  door: MoveDoor;
  itemId: string;
  // The plan's `?team=`: a team's id, or `personal`. Absent: the space it is in.
  team: string | null;
  // The move's body.
  body: Record<string, unknown>;
  // The caller, and the spaces their token claims.
  personId: string;
  teams: readonly OwnClaim[] | null | undefined;
  // The people in a space as accounts has them now; null when it can't say.
  peopleOf: (spaceId: string) => Promise<readonly Person[] | null>;
};

export type MoveAnswer =
  { move: ItemMovePlan } | { item: Item } | { error: string; status: number; domains?: string[] };

const refusedWith = (status: number, error: string) => ({ status, error });

const placeId = (v: unknown): v is string | null | undefined =>
  v === undefined || v === null || (typeof v === 'string' && v !== '');

/** Through the door: the plan, the item as it is once moved, or a refusal with its status. */
export async function throughMoveDoor(deps: MoveDeps): Promise<MoveAnswer> {
  const { client, door, itemId, body, team } = deps;
  if (door === 'plan' && team === '') return refusedWith(400, 'invalid_team');
  // A body naming no place is refused, never read as the top of the space.
  const named = body.folderId !== undefined || body.teamId !== undefined;
  if (door === 'move' && (!named || !placeId(body.folderId) || !placeId(body.teamId)))
    return refusedWith(400, 'invalid_body');
  try {
    const { item } = await client.getItem(itemId);
    if (item.trashedAt !== null) return refusedWith(409, 'trashed');
    if (item.archivedAt) return refusedWith(409, 'archived');
    // Reached through a link alone: filing it belongs to its space.
    if (item.sharedVia !== null) return refusedWith(403, 'forbidden');
    if (door === 'plan') return await planOf(deps, item);
    const { folderId, teamId } = body as { folderId?: string | null; teamId?: string | null };
    const input: UpdateItemInput = {
      folderId: folderId ?? null,
      // `personal` is the caller's own space, as in every list.
      ...(teamId === undefined ? {} : { teamId: teamId === 'personal' ? null : teamId }),
    };
    return { item: (await client.updateItem(itemId, input)).item };
  } catch (err) {
    return indexRefusal(err);
  }
}

async function planOf(deps: MoveDeps, item: Item): Promise<MoveAnswer> {
  const { client, team, personId, teams, peopleOf } = deps;
  const own = ownSpaceIdOf(personId, teams);
  const seen = (space: string | null) => (space === 'personal' || space === own ? null : space);
  const from = seen(item.teamId);
  const to = team === null ? from : seen(team);
  const base = {
    id: item.id,
    name: item.title,
    from: { teamId: from, folderId: item.folderId },
    to: { teamId: to },
  };
  const none: MovePeople = { count: 0, names: [] };
  if (from === to)
    return {
      move: {
        ...base,
        changesSpace: false,
        gains: none,
        loses: none,
        linked: false,
        posted: false,
        version: '',
      },
    };
  const [before, after, shares] = await Promise.all([
    peopleOf(from ?? own),
    peopleOf(to ?? own),
    client.listShareLinks(item.id),
  ]);
  const inIt = (people: readonly Person[] | null) =>
    people &&
    new Map(
      people.flatMap((p) =>
        p.userId !== null && p.status === 'joined' ? [[p.userId, p.name] as const] : [],
      ),
    );
  const was = inIt(before);
  const will = inIt(after);
  // Somebody outside the space it would go to learns nothing of who is in it. While accounts can't say who is, only
  // the spaces the token claims are answered for; the move itself is the index's to refuse.
  const mayGo =
    to === null || (will ? will.has(personId) : otherSpaces(teams).some((t) => t.id === to));
  if (!mayGo) return refusedWith(403, 'not_team_member');
  const only = (a: Map<string, string | null>, b: Map<string, string | null>) =>
    [...a].filter(([id]) => id !== personId && !b.has(id)).sort(([x], [y]) => (x < y ? -1 : 1));
  const gained = was && will ? only(will, was) : null;
  const lost = was && will ? only(was, will) : null;
  const named = (people: [string, string | null][] | null): MovePeople | null =>
    people && {
      count: people.length,
      names: people.flatMap(([, name]) => (name ? [name] : [])).slice(0, MOVE_NAMES_MAX),
    };
  const now = Date.now();
  const live = shares.links.filter((l) => l.expiresAt === null || l.expiresAt > now);
  const facts = {
    gains: named(gained),
    loses: named(lost),
    linked: live.some((l) => !l.public),
    posted: live.some((l) => l.public === true),
  };
  const version = await versionOf([
    item.id,
    from,
    to,
    gained?.map(([id]) => id) ?? null,
    lost?.map(([id]) => id) ?? null,
    facts.linked,
    facts.posted,
  ]);
  return { move: { ...base, changesSpace: true, ...facts, version } };
}

async function versionOf(facts: unknown): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(facts)),
  );
  return [...new Uint8Array(digest).slice(0, 6)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
