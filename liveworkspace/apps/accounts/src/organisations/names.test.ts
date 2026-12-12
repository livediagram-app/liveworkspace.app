import { describe, expect, it } from 'vitest';
import { cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { addUser, testD1 } from '../test-d1.ts';
import {
  findOrganisationByName,
  keyOrganisationNames,
  organisationNameKey,
  searchOrganisations,
  suffixedName,
} from './names.ts';
import { readOrganisationInbox } from './notices.ts';

// The name's key and the keying pass (liveworkspace/docs/specs/003-accounts/organisations.md "Organisation names are
// unique").

describe('organisationNameKey', () => {
  it('ignores case, accents, invisible characters and extra spaces', () => {
    const key = 'just eat takeaway';
    for (const name of [
      'Just Eat Takeaway',
      '  just   EAT takeaway ',
      'Júst Éat Takeaway',
      'Just\u00a0Eat\tTakeaway',
      'Just Eat Take\u200baway',
    ]) {
      expect(organisationNameKey(name)).toBe(key);
    }
    expect(organisationNameKey('Ｊｕｓｔ')).toBe('just');
    expect(organisationNameKey('   ')).toBe('');
    expect(organisationNameKey('Just Eat')).not.toBe(key);
  });

  it('keys a plain-ASCII name as the migration’s SQL does', () => {
    const { sql } = testD1();
    for (const name of ['Acme  Ltd', ' Northwind ', 'A   B    C', 'MiXeD CaSe 42!']) {
      const row = sql
        .prepare(
          `SELECT lower(trim(replace(replace(replace(replace(replace(replace(replace(?,
             '  ', ' '), '  ', ' '), '  ', ' '), '  ', ' '), '  ', ' '), '  ', ' '), '  ', ' '))) AS k`,
        )
        .get(name) as { k: string };
      expect(row.k).toBe(organisationNameKey(name));
    }
  });

  it('stays linear on a long run of spaces and marks', () => {
    const long = `a${' '.repeat(50_000)}b${'\u0301'.repeat(50_000)}`;
    expect(cpuMsOf(() => organisationNameKey(long))).toBeLessThan(500);
    expect(organisationNameKey(long)).toBe('a b');
  });
});

describe('suffixedName', () => {
  it('fits 80 characters, cut between whole characters', () => {
    expect(suffixedName('Acme', 2)).toBe('Acme (2)');
    const long = suffixedName('x'.repeat(80), 12);
    expect(long).toHaveLength(80);
    expect(long.endsWith(' (12)')).toBe(true);
  });
});

describe('keyOrganisationNames', () => {
  function setUp() {
    const d1 = testD1();
    addUser(d1.sql, { id: 'user_a', name: 'Ada', email: 'ada@example.com' });
    addUser(d1.sql, { id: 'user_b', name: 'Bea', email: 'bea@example.com' });
    const org = (id: string, name: string, at: number, key: string | null = null) =>
      d1.sql
        .prepare(
          'INSERT INTO organisation (id, name, nameKey, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)',
        )
        .run(id, name, key, at, at);
    return { ...d1, org };
  }

  it('keys a free name, and renames one that clashes to the first free "(n)", telling its admins', async () => {
    const { db, sql, org } = setUp();
    org('org_1', 'Café Nord', 10, 'cafe nord');
    org('org_2', 'Cafe Nord (2)', 11, 'cafe nord (2)');
    org('org_3', 'CAFÉ NORD', 20);
    org('org_4', 'Ünique', 30);
    sql
      .prepare(
        'INSERT INTO organisation_admin (organisationId, userId, createdAt) VALUES (?, ?, 1)',
      )
      .run('org_3', 'user_b');
    expect(await keyOrganisationNames(db, 1_000)).toEqual({ keyed: 1, renamed: 1 });
    const rows = sql.prepare('SELECT id, name, nameKey FROM organisation ORDER BY id').all();
    expect(rows).toEqual([
      { id: 'org_1', name: 'Café Nord', nameKey: 'cafe nord' },
      { id: 'org_2', name: 'Cafe Nord (2)', nameKey: 'cafe nord (2)' },
      { id: 'org_3', name: 'CAFÉ NORD (3)', nameKey: 'cafe nord (3)' },
      { id: 'org_4', name: 'Ünique', nameKey: 'unique' },
    ]);
    // Its admins hear of it, and its audit log has it.
    expect((await readOrganisationInbox(db, 'user_b', 1_000)).notices).toEqual([
      expect.objectContaining({
        kind: 'renamed_duplicate',
        organisationId: 'org_3',
        organisationName: 'CAFÉ NORD (3)',
        previousName: 'CAFÉ NORD',
      }),
    ]);
    const event = sql.prepare('SELECT body FROM index_events_outbox').get() as { body: string };
    expect(JSON.parse(event.body)).toMatchObject({
      type: 'organisation_changed',
      title: 'CAFÉ NORD (3)',
      detail: { teamId: 'org_3', change: 'renamed', from: 'CAFÉ NORD', reason: 'duplicate_name' },
    });
    // Nothing left: a second pass does nothing.
    expect(await keyOrganisationNames(db, 2_000)).toEqual({ keyed: 0, renamed: 0 });
  });

  it('leaves deleted organisations alone', async () => {
    const { db, sql, org } = setUp();
    org('org_1', 'Acme', 10, 'acme');
    sql
      .prepare(
        'INSERT INTO organisation (id, name, createdAt, updatedAt, deletedAt) VALUES (?, ?, 1, 1, 2)',
      )
      .run('org_gone', 'Acme');
    expect(await keyOrganisationNames(db)).toEqual({ keyed: 0, renamed: 0 });
  });

  it('is what a search or a lookup runs first, so an unkeyed name is found', async () => {
    const { db, org } = setUp();
    org('org_1', 'Société Générale', 10);
    expect((await searchOrganisations(db, 'societe')).matches).toEqual([
      { id: 'org_1', name: 'Société Générale' },
    ]);
    expect(await findOrganisationByName(db, 'SOCIETE generale')).toEqual({
      id: 'org_1',
      name: 'Société Générale',
    });
  });
});
