// Whose plan a published Contact form may add a card to (docs/specs/015-api/api.md "Internal"), through liveworkspace's
// REAL index (liveworkspace/apps/index, on an in-memory SQLite): only accounts is a stand-in, and it says who is in
// which team at that moment. The index trusts the teams an app names for a person, so a caller that names none is
// refused a team's plan here as it is in production; a mocked grant would hide that.
import indexWorker from '@liveworkspace/index-service';
import { testDb } from '@liveworkspace/index-service/testing';
import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearGrantCacheForTests, indexFor } from '../index-service';
import {
  ACCOUNTS_ON,
  ACCOUNTS_URL,
  INDEX_ON,
  stubAccounts,
  type FakeAccounts,
} from '../test-accounts';
import type { Env } from '../types';

const siteContact = vi.fn();
vi.mock('../plan-client', () => ({ planRoom: () => ({ siteContact }) }));

const { handleSiteContact } = await import('./contact-route');

const ADA = 'user_ada';
const BEA = 'user_bea';
let env: Env;
let accounts: FakeAccounts;
let indexSql: ReturnType<typeof testDb>['sql'];

const joined = (userId: string) => ({
  id: `m_${userId}`,
  userId,
  email: `${userId}@example.test`,
  name: null,
  role: 'member' as const,
  status: 'joined' as const,
});

/** A plan the index holds, made by its owner in this space (their own without one). */
async function planIn(owner: string, teamId?: string): Promise<string> {
  const client = indexFor(env, {
    kind: 'delegate',
    personId: owner,
    teams: teamId ? [teamId] : [],
  })!;
  const { item } = await client.createItem({ app: 'liveplanner', title: 'Leads', teamId });
  return item.id;
}

const send = (owner: string, planId: string, check = false) =>
  handleSiteContact(
    new Request('https://planner.internal/api/internal/site-contact', {
      method: 'POST',
      headers: { Authorization: 'Bearer k-live', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        owner,
        planId,
        typeId: 'lead',
        status: 'new',
        title: 'Ada',
        siteId: 's1',
        siteName: 'Bakery',
        ...(check ? { check: true } : {}),
      }),
    }),
    env,
  );

beforeEach(() => {
  accounts = stubAccounts();
  siteContact.mockReset().mockResolvedValue('made');
  clearGrantCacheForTests();
  const index = testDb({
    ACCOUNTS_URL,
    INDEX_AUDIENCES: 'https://liveplanner.test/api',
    INDEX_KEY_LIVEPLANNER: INDEX_ON.INDEX_KEY,
  });
  indexSql = index.sql;
  const ctx = {
    waitUntil: () => {},
    passThroughOnException: () => {},
  } as unknown as ExecutionContext;
  env = {
    ...ACCOUNTS_ON,
    ...INDEX_ON,
    LIVEPLANNER_KEY_LIVESITES: 'k-live',
    INDEX: {
      fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
        indexWorker.fetch(new Request(input, init), index.env, ctx),
    },
  } as unknown as Env;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a Contact form's plan, through the real index", () => {
  it("takes a card on a team's plan from someone in the team, and the editor's check says so", async () => {
    accounts.teams.set('team_1', [joined(ADA), joined(BEA)]);
    const planId = await planIn(ADA, 'team_1');
    // The maker and a teammate alike: the plan is the team's.
    for (const chooser of [ADA, BEA]) {
      expect((await send(chooser, planId, true)).status).toBe(200);
      expect((await send(chooser, planId)).status).toBe(201);
    }
    expect(siteContact).toHaveBeenCalledTimes(2);
  });

  it('refuses them from the next message once they leave or are removed, its maker included', async () => {
    accounts.teams.set('team_1', [joined(ADA), joined(BEA)]);
    const planId = await planIn(ADA, 'team_1');
    expect((await send(ADA, planId)).status).toBe(201);
    accounts.teams.set('team_1', [joined(BEA)]);
    const refused = await send(ADA, planId);
    expect(refused.status).toBe(403);
    expect(await refused.json()).toEqual({ error: 'not_editor' });
    expect((await send(ADA, planId, true)).status).toBe(403);
    expect(siteContact).toHaveBeenCalledTimes(1);
  });

  it("says no card was made, never that they can't edit, when accounts or the index doesn't answer", async () => {
    accounts.teams.set('team_1', [joined(ADA)]);
    const planId = await planIn(ADA, 'team_1');
    const notChecked = async (check = false) => {
      const res = await send(ADA, planId, check);
      expect([res.status, await res.json()]).toEqual([503, { error: 'not_checked' }]);
    };
    accounts.failWith = 500;
    await notChecked();
    await notChecked(true);
    accounts.failWith = null;
    env.INDEX = {
      fetch: async () => new Response(null, { status: 503 }),
    } as unknown as Env['INDEX'];
    await notChecked();
    await notChecked(true);
    expect(siteContact).not.toHaveBeenCalled();
  });

  it('still takes a card on a plan they edit without any team while accounts is out of reach', async () => {
    const planId = await planIn(ADA);
    accounts.failWith = 500;
    expect((await send(ADA, planId)).status).toBe(201);
    // Someone else may only reach it through a team accounts can't name just now: never a no.
    const other = await send(BEA, planId);
    expect([other.status, await other.json()]).toEqual([503, { error: 'not_checked' }]);
    expect(siteContact).toHaveBeenCalledTimes(1);
  });

  it('takes no card for a member once the plan is in the Trash', async () => {
    accounts.teams.set('team_1', [joined(ADA)]);
    const planId = await planIn(ADA, 'team_1');
    await indexFor(env, { kind: 'delegate', personId: ADA, teams: ['team_1'] })!.deleteItem(planId);
    expect((await send(ADA, planId)).status).toBe(403);
  });

  it('asks accounts for no teams for a guest, who has none', async () => {
    expect((await send('guest_00000000-0000-4000-8000-000000000000', 'p1')).status).toBe(403);
    expect(accounts.calls).toEqual([]);
  });

  it('takes a card on a personal plan from its owner alone', async () => {
    const planId = await planIn(ADA);
    expect((await send(ADA, planId)).status).toBe(201);
    expect((await send(BEA, planId)).status).toBe(403);
  });

  it('takes a card on a plan in a My Work shared with them, until they are taken out of it', async () => {
    const planId = await planIn(ADA);
    accounts.teams.set(myWorkId(ADA), [joined(BEA)]);
    expect((await send(BEA, planId, true)).status).toBe(200);
    expect((await send(BEA, planId)).status).toBe(201);
    accounts.teams.set(myWorkId(ADA), []);
    expect((await send(BEA, planId)).status).toBe(403);
  });

  // liveworkspace/docs/specs/003-accounts/own-space.md: converted, it is a space like any other.
  it('takes a card on a plan in a converted own space from whoever is in it, its maker only while they are', async () => {
    const space = myWorkId(ADA);
    const ownIs = (id: string) =>
      indexSql
        .prepare(
          `INSERT INTO own_spaces (person_id, space_id, converted_at) VALUES (?, ?, 1)
           ON CONFLICT (person_id) DO UPDATE SET space_id = excluded.space_id`,
        )
        .run(ADA, id);
    ownIs(space);
    accounts.teams.set(space, [joined(ADA), joined(BEA)]);
    const planId = await planIn(ADA);
    expect(indexSql.prepare('SELECT team_id FROM items WHERE id = ?').get(planId)).toEqual({
      team_id: space,
    });
    for (const chooser of [ADA, BEA]) expect((await send(chooser, planId)).status).toBe(201);
    // It is hers without accounts naming it.
    accounts.failWith = 500;
    expect((await send(ADA, planId)).status).toBe(201);
    accounts.failWith = null;
    // Taken out of it, she has another of her own.
    ownIs('team_new');
    accounts.teams.set(space, [joined(BEA)]);
    accounts.teams.set('team_new', [joined(ADA)]);
    expect((await send(ADA, planId)).status).toBe(403);
    expect((await send(BEA, planId)).status).toBe(201);
  });
});
