import { describeStoredEmbedPictures } from '@liveworkspace/api-core/testing/embed-pictures-suite';
import {
  itemStoreKit,
  OWNER,
  type StoredItem,
  as,
  auth,
} from '@liveworkspace/api-core/testing/item-store-kit';
import { describeItemInternal } from '@liveworkspace/api-core/testing/item-internal-suite';
import { describeItemSpeed } from '@liveworkspace/api-core/testing/item-speed-suite';
import { describeItemStore } from '@liveworkspace/api-core/testing/item-store-suite';
import { describeTabSharing } from '@liveworkspace/api-core/testing/tab-sharing-suite';
import { clearGrantCacheForTests, setGrantVerifierForTests } from '../index-service';
import { PlanRoom, MAINTENANCE_EVERY_MS } from './plan-room';
import { describe, expect, it, vi } from 'vitest';
import type { Element } from '@liveplanner/project';
import worker from '../index';
import { sqliteD1 } from '../test-sqlite-d1';
import type { Env } from '../types';
import { DRAIN_TABS } from './plan-outbox';
import { PURGED_KEY } from './plan-room-purged';
import { type Plan } from './test-plan-namespace';

// `Bearer guest:<id>` stands in for a verified guest token; any other bearer is the owner's.
vi.mock('../auth/accounts', () => ({
  getPersonIdentity: async (_env: unknown, request: Request) => {
    const bearer = request.headers.get('Authorization') ?? '';
    return {
      kind: 'guest',
      guestId: bearer.startsWith('Bearer guest:')
        ? bearer.slice('Bearer guest:'.length)
        : 'guest_owner',
    };
  },
  accountCredentials: () => null,
}));

const kit = itemStoreKit({
  item: 'project',
  store: 'plan',
  namespace: 'PLAN_ROOM',
  makeRoom: (state, env) => new PlanRoom(state as DurableObjectState, env as Env),
  worker,
  database: () => ({ sql: sqliteD1().sql }),
  setGrantVerifier: setGrantVerifierForTests,
  clearGrantCache: clearGrantCacheForTests,
  strangersHold: 'view',
  shape: 'square',
});
const { box, create, drain, link, two, world } = kit;

describeStoredEmbedPictures(kit, { embeds: false, dashboards: true });

describeItemStore(kit, {
  media: null,
  pushesCards: true,
  inbox: true,
  notesWriter: false,
  tabKind: 'diagram',
  presents: false,
  keptVersions: null,
  keepsDeleted: false,
  filed: null,
  MAINTENANCE_EVERY_MS,
});
describeItemSpeed(kit, {
  media: null,
  drains: { pushes: Math.ceil(201 / DRAIN_TABS), atMost: DRAIN_TABS + 2 },
});
describeItemInternal(kit, {
  keepsVersions: false,
  countsVisits: false,
  keepsReaders: false,
  threadsNameTab: false,
});
describeTabSharing(kit, { media: null, sharedBy: 'editors', components: false });

describe("the plan's owner and team, from the index's grant", () => {
  const grantNaming = (owner: string | undefined, team: string | null) =>
    `G.${btoa(JSON.stringify({ item: 'A', sub: 'user_merged', level: 'edit', tab: null, team, owner, exp: 9e9 }))}`;
  const head = (held: StoredItem<PlanRoom>) =>
    held.db.prepare('SELECT owner_id, team_id FROM plan').get();
  const cardsQueued = (held: StoredItem<PlanRoom>) =>
    held.db.prepare("SELECT 1 FROM outbox WHERE kind = 'tab' AND key = '~cards'").all().length;

  it("takes a guest's merge and a team move from the next request's grant, and re-pushes the cards", async () => {
    const w = world();
    await create(w, 'A');
    const plan = w.items.get('A')!;
    plan.db.exec('DELETE FROM outbox');

    const merged = await w.send('GET', '/api/projects/A/tabs/t1', undefined, {
      'X-Index-Grant': grantNaming('user_merged', null),
    });
    expect(merged.status).toBe(200);
    expect(head(plan)).toEqual({ owner_id: 'user_merged', team_id: null });
    expect(cardsQueued(plan)).toBe(1);

    await w.send('GET', '/api/projects/A/tabs/t1', undefined, {
      'X-Index-Grant': grantNaming('user_merged', 'team_1'),
    });
    expect(head(plan)).toEqual({ owner_id: 'user_merged', team_id: 'team_1' });
  });

  it('leaves the copy alone for a grant that names no owner, or says the same', async () => {
    const w = world();
    await create(w, 'A');
    const plan = w.items.get('A')!;
    plan.db.exec('DELETE FROM outbox');
    await w.send('GET', '/api/projects/A/tabs/t1', undefined, {
      'X-Index-Grant': grantNaming(undefined, 'team_1'),
    });
    await w.send('GET', '/api/projects/A/tabs/t1', undefined, {
      'X-Index-Grant': grantNaming('guest_owner', null),
    });
    expect(head(plan)).toEqual({ owner_id: 'guest_owner', team_id: null });
    expect(cardsQueued(plan)).toBe(0);
  });
});

describe('/api/internal/items (docs/specs/015-api/api.md "Internal")', () => {
  it('purges a plan: every row, its form links with it, and every session', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const w = world({ INDEX_KEY: 'index-key' });
    await create(w, 'A');
    const plan = w.items.get('A')!;
    plan.db.exec(
      `INSERT INTO form_links (code, project_id, tab_id, created_at) VALUES ('f1', 'A', 't1', 1)`,
    );
    const res = await w.send('DELETE', '/api/internal/items/A', undefined, auth);
    expect(res.status).toBe(200);
    expect(
      plan.db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'").get()!.n,
    ).toBe(0);
  });

  // Work Tracker 774: a grant the index signed before the purge (an editor holds one for ten minutes) started the
  // purged plan again, empty and Untitled, on its next open.
  it('answers a purged plan as missing to every grant signed before the purge, and starts nothing', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const w = world({ INDEX_KEY: 'index-key' });
    await create(w, 'A');
    const signedAt = Math.floor(Date.now() / 1000) - 60;
    const held = (person: string, level: string) => ({
      ...as(person),
      'X-Index-Grant': `G.${btoa(JSON.stringify({ item: 'A', sub: person, level, tab: null, team: null, owner: OWNER, iat: signedAt, exp: 9e9 }))}`,
    });
    expect((await w.send('DELETE', '/api/internal/items/A', undefined, auth)).status).toBe(200);
    const plan = w.items.get('A')!;
    const tables = () =>
      Number(
        plan.db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'").get()!.n,
      );
    // The owner (an Editor), a Participant and a Viewer all get the 404 an id that never existed gets.
    for (const [person, level] of [
      [OWNER, 'edit'],
      ['guest_pat', 'participate'],
      ['guest_vic', 'view'],
    ] as const) {
      const res = await w.send('GET', '/api/projects/A', undefined, held(person, level));
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: 'not_found' });
    }
    // No write lands under the deleted id either, and nothing is stored again.
    const put = await w.send(
      'PUT',
      '/api/projects/A/tabs/t1',
      { id: 't1', name: 'Board', elements: [box('z')] },
      held(OWNER, 'edit'),
    );
    expect(put.status).toBe(404);
    // Nor does a session: the upgrade is refused before the room takes it.
    const socket = await plan.room.fetch(
      new Request('https://room/ws', {
        headers: { Upgrade: 'websocket', 'X-Verified-Project': 'A', 'X-Verified-Role': 'edit' },
      }),
    );
    expect(socket.status).toBe(404);
    expect(tables()).toBe(0);
    // Woken again on the same storage, it still knows.
    plan.restart();
    expect((await w.send('GET', '/api/projects/A', undefined, held(OWNER, 'edit'))).status).toBe(
      404,
    );
    expect(tables()).toBe(0);
  });

  // No RPC door starts a purged room either: the reads answer missing or empty, anything that would store refuses.
  it('refuses every RPC door on a purged room and stores nothing, also once woken again', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const w = world({ INDEX_KEY: 'index-key' });
    await create(w, 'A');
    expect((await w.send('DELETE', '/api/internal/items/A', undefined, auth)).status).toBe(200);
    const plan = w.items.get('A')!;
    const tables = () =>
      Number(
        plan.db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'").get()!.n,
      );
    const doors = async (room: Plan['room']) => {
      await expect(room.outline('A')).rejects.toThrow('plan purged');
      await expect(room.item('A', 'card')).rejects.toThrow('plan purged');
      await expect(room.hasTab('A', 't1')).rejects.toThrow('plan purged');
      expect(await room.servesImage('A', 'img')).toBe(false);
      expect(await room.grantedImages('A', ['img'])).toEqual([]);
      expect(await room.threadsRelayed('A', { upserts: [{ id: 'th' }] } as never)).toEqual(['th']);
      expect(tables()).toBe(0);
    };
    await doors(plan.room);
    const woken = plan.restart();
    // The wake's restore (blockConcurrencyWhile in the runtime, which the stand-in does not hold doors behind).
    await new Promise((r) => setTimeout(r, 0));
    await doors(woken);
  });

  // docs/specs/006-project/offline-mode.md "Save to server": Sync Project puts a plan taken offline back under its
  // own id, which the index grants afresh after the purge.
  it('reads no purge mark on the open of a plan with content, even freshly woken', async () => {
    const w = world();
    await create(w, 'A');
    const room = w.items.get('A')!.restart();
    const get = vi.spyOn(room.state.storage, 'get');
    expect((await w.send('GET', '/api/projects/A')).status).toBe(200);
    expect((await w.send('GET', '/api/projects/A')).status).toBe(200);
    expect(get.mock.calls.map(([key]) => key)).not.toContain(PURGED_KEY);
  });

  it('starts a purged id again on a grant the index signed after the purge', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const w = world({ INDEX_KEY: 'index-key' });
    await create(w, 'A');
    expect((await w.send('DELETE', '/api/internal/items/A', undefined, auth)).status).toBe(200);
    const fresh = {
      'X-Index-Grant': `G.${btoa(JSON.stringify({ item: 'A', sub: OWNER, level: 'edit', tab: null, team: null, owner: OWNER, iat: Math.floor(Date.now() / 1000) + 1, exp: 9e9 }))}`,
    };
    const res = await w.send(
      'POST',
      '/api/projects',
      { id: 'A', name: 'Back', tabs: [{ id: 't1', name: 'Board', elements: [box('a')] }] },
      fresh,
    );
    expect(res.status).toBe(201);
    w.items.get('A')!.restart();
    const read = await w.send('GET', '/api/projects/A', undefined, fresh);
    expect(read.status).toBe(200);
    expect((await read.json<{ project: { name: string } }>()).project.name).toBe('Back');
  });

  // Work Tracker 830: grants carry the millisecond they were signed (iatMs), so the purge's own second no longer lets
  // a stale create through, and Sync Plan's delete then same-id upload, granted a moment after, still lands.
  it("refuses a create granted inside the purge's second but before it, and takes Sync Plan's upload after it", async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const w = world({ INDEX_KEY: 'index-key' });
    await create(w, 'A');
    expect((await w.send('DELETE', '/api/internal/items/A', undefined, auth)).status).toBe(200);
    const purgedAt = (await w.items.get('A')!.room.state.storage.get<number>(PURGED_KEY))!;
    const grantAt = (iatMs: number) => ({
      'X-Index-Grant': `G.${btoa(JSON.stringify({ item: 'A', sub: OWNER, level: 'edit', tab: null, team: null, owner: OWNER, iat: Math.floor(iatMs / 1000), iatMs, exp: 9e9 }))}`,
    });
    const upload = (headers: Record<string, string>) =>
      w.send(
        'POST',
        '/api/projects',
        { id: 'A', name: 'Back', tabs: [{ id: 't1', name: 'Board', elements: [box('a')] }] },
        headers,
      );
    // Signed a millisecond before the purge: refused, even as a create in the purge's own second.
    expect((await upload(grantAt(purgedAt - 1))).status).toBe(404);
    // The upload Sync Plan sends next, granted once the index holds the plan again.
    const fresh = grantAt(purgedAt + 1);
    expect((await upload(fresh)).status).toBe(201);
    w.items.get('A')!.restart();
    const read = await w.send('GET', '/api/projects/A', undefined, fresh);
    expect(read.status).toBe(200);
    expect((await read.json<{ project: { name: string } }>()).project.name).toBe('Back');
  });
});

// A tab shared between plans (docs/specs/006-project/tab-project-many-to-many.md): each holder keeps a copy under the same tab id,
// and a write in one reaches the others when its room drains (plan-room/tab-shares.ts).
describe('a tab shared between plans', () => {
  it('records the sheet references a body makes in each plan holding it', async () => {
    const w = await two();
    const sheet = (id: string, sheetId: string) =>
      ({ ...box(id), shape: 'plan-sheet', planSheet: { sheetId } }) as unknown as Element;
    await new Promise((r) => setTimeout(r, 2));
    const put = (elements: Element[]) =>
      w.send('PUT', '/api/projects/A/tabs/t1', { id: 't1', name: 'Board', elements });
    expect((await put([sheet('s', 'sheet-1')])).status).toBe(200);
    expect((await link(w, 'B', 't1', 'A')).status).toBe(200);
    const refsOfB = () =>
      w.items
        .get('B')!
        .db.prepare("SELECT sheet_id FROM sheet_refs WHERE tab_id = 't1' ORDER BY sheet_id")
        .all()
        .map((r) => r.sheet_id);
    expect(refsOfB()).toEqual(['sheet-1']);
    await drain(w, 'A', 'B');
    await new Promise((r) => setTimeout(r, 2));
    expect((await put([sheet('s', 'sheet-2')])).status).toBe(200);
    await drain(w, 'A');
    expect(refsOfB()).toEqual(['sheet-2']);
  });
});
