// Who is asking the Library, and what they may see and tidy (liveworkspace/docs/specs/006-media/libraries.md "Who may do
// what"): their own Library, which is their own space's once that is converted (media.md "A person's own space"), and the
// Library of each other space they are in. What one person alone sees in a space is theirs, its admins included.

import {
  canTidyScope,
  canUseScope,
  teamOfGalleryOwner,
  type LibraryActor,
  type LibraryScope,
  type LibraryTeam,
} from '@liveworkspace/media';
import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import type { Env } from '../env';
import { galleryNamed, type Gallery } from '../own-space/gallery';

export type Reader = {
  /** Their media owner. */
  owner: string;
  /** Their own gallery. */
  own: Gallery;
  /** The space their own Library is, or null for a guest, who has none. */
  ownSpace: string | null;
  /** The other spaces they are in whose Library is open to them: where they may save. */
  teams: LibraryTeam[];
  /** Every space whose items they are shown. */
  spaces: string[];
  /** Whether they are an admin of their own space: they tidy what everyone in it sees. */
  ownAdmin: boolean;
};

type Row = { scope: LibraryScope; scope_id: string; private_to: string | null };

/** The scope and id a new item of a person's own takes, from their own gallery. */
export function scopeOfGallery(own: Gallery): { scope: LibraryScope; scopeId: string } {
  const space = teamOfGalleryOwner(own.into);
  return space === null
    ? { scope: 'personal', scopeId: own.into }
    : { scope: 'team', scopeId: space };
}

// Those of `spaces` that are somebody's My Work still, not converted: its Library is that person's alone.
async function unconverted(env: Env, spaces: readonly string[]): Promise<Set<string>> {
  const people = spaces.flatMap((id) => myWorkOwner(id) ?? []);
  if (people.length === 0) return new Set();
  const { results } = await env.MEDIA_DB.prepare(
    `SELECT person_id AS id FROM json_each(?) j CROSS JOIN own_spaces o ON o.person_id = j.value
      WHERE o.converted_at IS NOT NULL`,
  )
    .bind(JSON.stringify(people))
    .all<{ id: string }>();
  const done = new Set(results.map((r) => r.id));
  return new Set(
    spaces.filter((id) => {
      const person = myWorkOwner(id);
      return person !== null && !done.has(person);
    }),
  );
}

export async function readerOf(env: Env, actor: LibraryActor): Promise<Reader> {
  const own = await galleryNamed(env, actor.owner);
  const ownSpace = teamOfGalleryOwner(own.space);
  const others = actor.teams.filter((t) => t.id !== ownSpace);
  const closed = await unconverted(
    env,
    others.map((t) => t.id),
  );
  const teams = others
    .filter((t) => !t.own && !closed.has(t.id))
    .map(({ id, name, role }) => ({ id, name, role }));
  const claimed = actor.teams.find((t) => t.id === ownSpace);
  return {
    owner: actor.owner,
    own,
    ownSpace,
    teams,
    // What is in the space made for somebody not converted is shown to everyone in it, though nobody saves there.
    spaces: [...(ownSpace ? [ownSpace] : []), ...others.map((t) => t.id)],
    ownAdmin: !own.converted || claimed?.role === 'admin',
  };
}

const isTheirs = (reader: Reader, row: Row): boolean =>
  row.scope === 'personal'
    ? canUseScope(reader, 'personal', row.scope_id)
    : row.private_to === reader.owner;

/** Whether an item is Personal to its reader: theirs alone, or in their own space. */
export const isOwnTo = (reader: Reader, row: Row): boolean =>
  isTheirs(reader, row) || (row.scope === 'team' && row.scope_id === reader.ownSpace);

/** Whether they see an item, and so may place it. */
export const sees = (reader: Reader, row: Row): boolean =>
  isTheirs(reader, row) ||
  (row.scope === 'team' && !row.private_to && reader.spaces.includes(row.scope_id));

/** Whether they may rename or delete an item they see. */
export const mayTidy = (reader: Reader, row: Row): boolean =>
  isTheirs(reader, row) ||
  (row.scope === 'team' &&
    (row.scope_id === reader.ownSpace
      ? reader.ownAdmin
      : canTidyScope(reader, 'team', row.scope_id)));
