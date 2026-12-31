import { describe, expect, it, vi } from 'vitest';
import { sqlItemHeadSync, type ItemHeadRow } from './head';

// A row store answering the two statements the head makes.
function rowStore(row: { owner_id: string | null; team_id: string | null } | null) {
  const runs: unknown[][] = [];
  const sql = {
    exec: (query: string, ...bindings: unknown[]) => {
      runs.push([query, ...bindings]);
      if (query.startsWith('UPDATE') && row) {
        row.owner_id = bindings[0] as string;
        row.team_id = bindings[1] as string | null;
      }
      return { toArray: () => (query.startsWith('SELECT') && row ? [{ ...row }] : []) };
    },
  };
  return { sql: sql as unknown as SqlStorage, runs };
}

describe('the item head', () => {
  it("takes a grant's owner and team into the item's row, with what it read before", async () => {
    const { sql, runs } = rowStore({ owner_id: 'user_a', team_id: null });
    const taken = vi.fn();
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const row: ItemHeadRow<string> = {
      sql: () => sql,
      table: 'design',
      itemId: () => 'D',
      ensureSchema: vi.fn(),
      before: () => 'was',
      leaving: vi.fn(async () => {}),
      taken,
    };
    const head = sqlItemHeadSync(row);
    expect(await head.sync({ owner: 'user_b', team: 'team_1' })).toEqual({
      ownerId: 'user_b',
      teamId: 'team_1',
    });
    expect(taken).toHaveBeenCalledWith({ ownerId: 'user_b', teamId: 'team_1' }, 'was');
    expect(runs.at(-1)).toEqual([
      'UPDATE design SET owner_id = ?, team_id = ? WHERE id = ?',
      'user_b',
      'team_1',
      'D',
    ]);
    expect(row.ensureSchema).toHaveBeenCalled();
    // It was in no team, so there was none to leave.
    expect(row.leaving).not.toHaveBeenCalled();
  });

  it('lets the item keep what it must from the team it is leaving, before the row says it left', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const stored = { owner_id: 'user_a', team_id: 'team_1' as string | null };
    const { sql } = rowStore(stored);
    const seen: unknown[] = [];
    let fail = true;
    const head = sqlItemHeadSync({
      sql: () => sql,
      table: 'document',
      itemId: () => 'D',
      ensureSchema: () => {},
      leaving: async (left, next) => {
        seen.push([left, next, stored.team_id]);
        if (fail) throw new Error('unreached');
      },
      taken: () => {},
    });
    const away = { owner: 'user_a', team: null };
    // One that fails leaves the row as it was, and the next grant tries again.
    await expect(head.sync(away)).rejects.toThrow('unreached');
    expect(stored.team_id).toBe('team_1');
    fail = false;
    await head.sync(away);
    expect(stored.team_id).toBeNull();
    const asked = ['team_1', { ownerId: 'user_a', teamId: null }, 'team_1'];
    expect(seen).toEqual([asked, asked]);
    // A new owner in the same team leaves nothing, and neither does a grant that agrees.
    stored.team_id = 'team_2';
    head.forget();
    await head.sync({ owner: 'user_b', team: 'team_2' });
    await head.sync({ owner: 'user_b', team: 'team_2' });
    expect(seen).toHaveLength(2);
  });

  it('takes the name of the space it is in already without anything following, and follows a real move', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const stored = { owner_id: 'user_a', team_id: null as string | null };
    const calls = { before: vi.fn(), leaving: vi.fn(async () => {}), taken: vi.fn() };
    const head = sqlItemHeadSync({
      sql: () => rowStore(stored).sql,
      table: 'document',
      itemId: () => 'D',
      ensureSchema: () => {},
      ...calls,
    });
    await head.sync({ owner: 'user_a', team: 'my_user_a' });
    expect(stored.team_id).toBe('my_user_a');
    await head.sync({ owner: 'user_a', team: null });
    expect(stored.team_id).toBe('my_user_a');
    for (const call of Object.values(calls)) expect(call).not.toHaveBeenCalled();
    await head.sync({ owner: 'user_a', team: 'team_1' });
    expect(calls.leaving).toHaveBeenCalledWith('my_user_a', {
      ownerId: 'user_a',
      teamId: 'team_1',
    });
    expect(calls.taken).toHaveBeenCalledTimes(1);
  });

  it('reads no head for an item with no id, no schema, or no row, and an owner never stamped as empty', async () => {
    const taken = vi.fn();
    const base = { table: 'document', ensureSchema: () => {}, leaving: async () => {}, taken };
    expect(
      await sqlItemHeadSync({ ...base, sql: () => rowStore(null).sql, itemId: () => null }).sync({
        owner: 'u',
        team: null,
      }),
    ).toBeNull();
    expect(
      await sqlItemHeadSync({
        ...base,
        sql: () => rowStore(null).sql,
        itemId: () => 'D',
        stored: () => false,
      }).sync({ owner: 'u', team: null }),
    ).toBeNull();
    expect(
      await sqlItemHeadSync({
        ...base,
        sql: () => rowStore(null).sql,
        itemId: () => 'D',
        stored: () => true,
      }).sync({ owner: 'u', team: null }),
    ).toBeNull();
    const blank = rowStore({ owner_id: null, team_id: null });
    vi.spyOn(console, 'info').mockImplementation(() => {});
    expect(
      await sqlItemHeadSync({ ...base, sql: () => blank.sql, itemId: () => 'D' }).sync({
        owner: 'u',
        team: null,
      }),
    ).toEqual({
      ownerId: 'u',
      teamId: null,
    });
    expect(taken).toHaveBeenCalledWith({ ownerId: 'u', teamId: null }, undefined);
  });
});
