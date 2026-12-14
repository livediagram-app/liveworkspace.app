// Organisation names are unique (liveworkspace/docs/specs/003-accounts/organisations.md "Organisation names are
// unique"): the name's key, compared ignoring case, accents and extra spaces; finding an organisation by its name or
// the start of one of its words; and the keying pass that keys what the migration couldn't (or an older Worker left
// unkeyed), renaming one that clashes.

import { clipText } from '@liveworkspace/api-kit/typed-text';
import type { Result } from '../teams/shared.ts';
import { ORGANISATION_NAME_MAX, organisationEvent } from './shared.ts';
import { noticeToAdmins } from './notices.ts';

// Searches answer this many names at most, and need a key this long.
export const SEARCH_MATCHES = 8;
export const SEARCH_MIN = 3;
// Unkeyed organisations one pass keys at most, and "(n)" suffixes tried before a random one.
const KEY_BATCH = 50;
const SUFFIX_TRIES = 50;

const MARKS = /\p{M}/gu;
// Invisible formatting characters (zero-width spaces and joiners, soft hyphens): "Ac\u200Bme" is "Acme".
const INVISIBLE = /\p{Cf}/gu;

/** The name's key: NFKD with its marks dropped (é is e), invisible characters dropped, lower case, every run of
 *  spaces one space, none at the ends. For a plain-ASCII name, the migration's SQL gives the same. */
export function organisationNameKey(name: string): string {
  const folded = name.normalize('NFKD').replace(MARKS, '').replace(INVISIBLE, '').toLowerCase();
  let key = '';
  let space = false;
  for (const ch of folded) {
    if (/\s/u.test(ch)) {
      space = key.length > 0;
      continue;
    }
    if (space) key += ' ';
    space = false;
    key += ch;
  }
  return key;
}

export interface NamedOrganisation {
  id: string;
  name: string;
}

/** The live organisation whose name is `name` (by key), or null. */
export async function findOrganisationByName(
  db: D1Database,
  name: string,
): Promise<NamedOrganisation | null> {
  const key = organisationNameKey(name);
  if (!key) return null;
  return db
    .prepare(
      `SELECT id, name FROM organisation
       WHERE nameKey = ? AND deletedAt IS NULL AND nameKey IS NOT NULL`,
    )
    .bind(key)
    .first<NamedOrganisation>();
}

/**
 * What a name typed into Change Organisation's search finds: the organisation it names exactly (any length), and, from
 * SEARCH_MIN characters, up to SEARCH_MATCHES whose name starts with it or has a word that does. Names and ids only.
 */
export async function searchOrganisations(
  db: D1Database,
  query: string,
): Promise<{ exact: NamedOrganisation | null; matches: NamedOrganisation[] }> {
  const key = organisationNameKey(clipText(query, ORGANISATION_NAME_MAX));
  if (!key) return { exact: null, matches: [] };
  await keyOrganisationNames(db);
  const exact = await findOrganisationByName(db, key);
  if (key.length < SEARCH_MIN) return { exact, matches: [] };
  // instr, not LIKE: a typed % or _ is a letter here. One scan of the live keyed names, bounded by the limit.
  const { results } = await db
    .prepare(
      `SELECT id, name FROM organisation
       WHERE deletedAt IS NULL AND nameKey IS NOT NULL
         AND (substr(nameKey, 1, length(?1)) = ?1 OR instr(nameKey, ' ' || ?1) > 0)
       ORDER BY substr(nameKey, 1, length(?1)) = ?1 DESC, nameKey, id LIMIT ?2`,
    )
    .bind(key, SEARCH_MATCHES)
    .all<NamedOrganisation>();
  return { exact, matches: results };
}

/** The refusal for a name another organisation holds: only that it exists, and its name and id to ask it. */
export function nameTaken(org: NamedOrganisation): Result<never> {
  return {
    ok: false,
    status: 409,
    error: 'organisation_name_taken',
    extra: { organisation: { id: org.id, name: org.name } },
  };
}

/** "<name> (n)" cut to fit, between whole characters. */
export function suffixedName(name: string, n: number | string): string {
  const suffix = ` (${n})`;
  return `${clipText(name, ORGANISATION_NAME_MAX - suffix.length).trimEnd()}${suffix}`;
}

/**
 * Keys every live organisation not yet keyed, oldest first, up to KEY_BATCH a call: its own name when that is free,
 * else the first free "<name> (n)", the rename told to its admins and written to its audit log. Cheap when there is
 * nothing to do (one read on a partial index), so every name check calls it first.
 */
export async function keyOrganisationNames(
  db: D1Database,
  now = Date.now(),
): Promise<{ keyed: number; renamed: number }> {
  const { results } = await db
    .prepare(
      `SELECT id, name FROM organisation WHERE deletedAt IS NULL AND nameKey IS NULL
       ORDER BY createdAt, id LIMIT ?`,
    )
    .bind(KEY_BATCH)
    .all<NamedOrganisation>();
  let keyed = 0;
  let renamed = 0;
  for (const org of results) {
    const own = organisationNameKey(org.name);
    if (await setKey(db, org.id, own)) {
      keyed += 1;
      continue;
    }
    const name = await freeName(db, org.name);
    let changed: D1Result | undefined;
    try {
      [changed] = await db.batch([
        db
          .prepare(
            `UPDATE organisation SET name = ?, nameKey = ?, updatedAt = ?
           WHERE id = ? AND nameKey IS NULL AND deletedAt IS NULL`,
          )
          .bind(name, organisationNameKey(name), now, org.id),
        ...noticeToAdmins(db, {
          organisationId: org.id,
          kind: 'renamed_duplicate',
          organisationName: name,
          previousName: org.name,
          at: now,
          guard: {
            sql: 'EXISTS (SELECT 1 FROM organisation WHERE id = ? AND name = ? AND updatedAt = ?)',
            args: [org.id, name, now],
          },
        }),
        organisationEvent(
          db,
          {
            organisationId: org.id,
            organisationName: name,
            change: 'renamed',
            actor: null,
            at: now,
            detail: { from: org.name, reason: 'duplicate_name' },
          },
          {
            sql: 'EXISTS (SELECT 1 FROM organisation WHERE id = ? AND name = ? AND updatedAt = ?)',
            args: [org.id, name, now],
          },
        ),
      ]);
    } catch (err) {
      // Someone took that name between the check and the write: the next pass tries again.
      if (/UNIQUE constraint failed/i.test(String(err))) continue;
      throw err;
    }
    if (changed?.meta.changes) renamed += 1;
  }
  return { keyed, renamed };
}

/** Sets an unkeyed organisation's key; false when another live one holds it. */
async function setKey(db: D1Database, id: string, key: string): Promise<boolean> {
  try {
    await db
      .prepare('UPDATE organisation SET nameKey = ? WHERE id = ? AND nameKey IS NULL')
      .bind(key, id)
      .run();
    return true;
  } catch (err) {
    if (/UNIQUE constraint failed/i.test(String(err))) return false;
    throw err;
  }
}

/** The first "<name> (n)" no live organisation holds, from 2; past SUFFIX_TRIES, one with a random tail. */
async function freeName(db: D1Database, name: string): Promise<string> {
  for (let n = 2; n < 2 + SUFFIX_TRIES; n++) {
    const candidate = suffixedName(name, n);
    if (!(await findOrganisationByName(db, candidate))) return candidate;
  }
  return suffixedName(name, crypto.randomUUID().slice(0, 6));
}
