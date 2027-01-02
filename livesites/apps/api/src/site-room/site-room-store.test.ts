import { describeStoredEmbedPictures } from '@liveworkspace/api-core/testing/embed-pictures-suite';
import { itemStoreKit, type StoredItem } from '@liveworkspace/api-core/testing/item-store-kit';
import { describeItemInternal } from '@liveworkspace/api-core/testing/item-internal-suite';
import { describeItemSpeed } from '@liveworkspace/api-core/testing/item-speed-suite';
import { describeItemStore } from '@liveworkspace/api-core/testing/item-store-suite';
import { describeTabSharing } from '@liveworkspace/api-core/testing/tab-sharing-suite';
import { clearGrantCacheForTests, setGrantVerifierForTests } from '../index-service';
import { SiteRoom, MAINTENANCE_EVERY_MS } from './site-room';
import { describe, expect, it, vi } from 'vitest';
import worker from '../index';
import { sqliteD1 } from '../test-sqlite-d1';
import { mediaServiceFor } from '../test-media-service';
import { mediaImages } from '../db/test-image-fixtures';
import { mediaOwner } from '../media';
import type { Env } from '../types';
import { DRAIN_TABS } from './site-outbox';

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
  item: 'site',
  namespace: 'SITE_ROOM',
  makeRoom: (state, env) => new SiteRoom(state as DurableObjectState, env as Env),
  worker,
  database: () => ({ sql: sqliteD1().sql }),
  setGrantVerifier: setGrantVerifierForTests,
  clearGrantCache: clearGrantCacheForTests,
  strangersHold: 'view',
  shape: 'square',
});
const { create, world } = kit;

describeStoredEmbedPictures(kit, { embeds: true });
const media = { serviceFor: mediaServiceFor, images: mediaImages, owner: mediaOwner };

describeItemStore(kit, {
  media,
  pushesCards: false,
  inbox: true,
  notesWriter: false,
  tabKind: 'pages',
  presents: false,
  keptVersions: null,
  keepsDeleted: true,
  filed: { app: 'livesites', template: 'blank-wireframe-browser' },
  MAINTENANCE_EVERY_MS,
});
describeItemSpeed(kit, {
  media,
  drains: { pushes: Math.ceil(200 / DRAIN_TABS), atMost: DRAIN_TABS + 2 },
});
describeItemInternal(kit, {
  keepsVersions: false,
  countsVisits: false,
  keepsReaders: false,
  threadsNameTab: true,
});
describeTabSharing(kit, { media, sharedBy: 'editors', components: true });

describe("the site's owner and team, from the index's grant", () => {
  const grantNaming = (owner: string | undefined, team: string | null) =>
    `G.${btoa(JSON.stringify({ item: 'A', sub: 'user_merged', level: 'edit', tab: null, team, owner, exp: 9e9 }))}`;
  const head = (held: StoredItem) => held.db.prepare('SELECT owner_id, team_id FROM site').get();

  it("takes them from a session's renewed grant too", async () => {
    const w = world();
    await create(w, 'A');
    const siteItem = w.items.get('A')!;
    let attachment: unknown = null;
    const ws = {
      send: () => {},
      close: () => {},
      serializeAttachment: (value: unknown) => void (attachment = value),
      deserializeAttachment: () => attachment,
    } as unknown as WebSocket;
    siteItem.room.acceptSession(ws, 'edit', null, null, null, null, null, 'A', Date.now() + 60_000);
    await siteItem.room.renewGrant(ws, grantNaming('user_merged', 'team_1'));
    expect(head(siteItem)).toEqual({ owner_id: 'user_merged', team_id: 'team_1' });
    expect((attachment as { grantExp: number }).grantExp).toBe(9e9 * 1000);
  });
});

// docs/specs/040-publishing/site-dashboard.md "What is kept".
describe("the site's counts", () => {
  const page = () => ({
    day: new Date().toISOString().slice(0, 10),
    page: '/',
    views: 2,
    visits: 1,
    from: { 'news.example': 1 },
  });
  const enquiry = (id: string) => ({
    id,
    section: 'contact1',
    page: 'Order',
    answers: [{ id: 'f', label: 'Message', kind: 'textarea', value: 'Hello' }],
  });
  const views = (held: StoredItem) => held.db.prepare('SELECT views FROM visit_pages').all();

  it('add up in its own storage, and are never an edit of it', async () => {
    const w = world();
    await create(w, 'A');
    const held = w.items.get('A')!;
    const room = held.room;
    const before = held.db.prepare('SELECT COUNT(*) AS n FROM outbox').get();
    const writes = room.writes;
    await room.recordVisits('A', [page()]);
    await room.recordVisits('A', [page()]);
    await room.takeEnquiry('A', enquiry('m1'));
    expect(views(held)).toEqual([{ views: 4 }]);
    expect(room.writes).toBe(writes);
    expect(held.db.prepare('SELECT COUNT(*) AS n FROM outbox').get()).toEqual(before);
    const tables = await room.exportTables('A');
    expect(tables).toMatchObject({
      status: 'ok',
      tables: [{ name: 'Visits' }, { name: 'Referring Websites' }],
    });
  });

  it("go with the site: one that arrives after it was deleted doesn't bring it back", async () => {
    const w = world();
    await create(w, 'A');
    const held = w.items.get('A')!;
    const room = held.room;
    await room.recordVisits('A', [page()]);
    await room.takeEnquiry('A', enquiry('m1'));
    await room.purge('A');
    await room.recordVisits('A', [page()]);
    // An answer that arrives after it is kept nowhere, so its visitor isn't thanked.
    expect(await room.takeEnquiry('A', enquiry('m2'))).toBe('gone');
    expect(await room.enquiryKept('A', 'm1')).toBe(false);
    expect(await room.exportTables('A')).toEqual({ status: 'not_found' });
    expect(
      held.db.prepare("SELECT name FROM sqlite_master WHERE name = 'visit_pages'").all(),
    ).toEqual([]);
  });

  it('forget what a person had seen when their account closes', async () => {
    const w = world();
    await create(w, 'A');
    const held = w.items.get('A')!;
    const room = held.room;
    await room.takeEnquiry('A', enquiry('m1'));
    room.enquiries.store.replied('m1', 'user_gone', 1);
    room.visits.markSeen('user_gone', 'contact1');
    room.visits.markSeen('user_here', 'contact1');
    await room.anonymise('A', 'user_gone', []);
    expect(held.db.prepare('SELECT person FROM answers_seen').all()).toEqual([
      { person: 'user_here' },
    ]);
    expect(held.db.prepare('SELECT replied_at, replied_by FROM enquiries').all()).toEqual([
      { replied_at: 1, replied_by: null },
    ]);
  });
});
