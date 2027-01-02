import { describeStoredEmbedPictures } from '@liveworkspace/api-core/testing/embed-pictures-suite';
import { itemStoreKit, type StoredItem } from '@liveworkspace/api-core/testing/item-store-kit';
import { describeItemInternal } from '@liveworkspace/api-core/testing/item-internal-suite';
import { describeItemSpeed } from '@liveworkspace/api-core/testing/item-speed-suite';
import { describeItemStore } from '@liveworkspace/api-core/testing/item-store-suite';
import { describeTabSharing } from '@liveworkspace/api-core/testing/tab-sharing-suite';
import { clearGrantCacheForTests, setGrantVerifierForTests } from '../index-service';
import { DesignRoom, MAINTENANCE_EVERY_MS } from './design-room';
import { describe, expect, it, vi } from 'vitest';
import worker from '../index';
import { sqliteD1 } from '../test-sqlite-d1';
import { mediaServiceFor } from '../test-media-service';
import { mediaImages } from '../db/test-image-fixtures';
import { mediaOwner } from '../media';
import type { Env } from '../types';
import { DRAIN_TABS } from './design-outbox';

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
  item: 'design',
  namespace: 'DESIGN_ROOM',
  makeRoom: (state, env) => new DesignRoom(state as DurableObjectState, env as Env),
  worker,
  database: () => ({ sql: sqliteD1().sql }),
  setGrantVerifier: setGrantVerifierForTests,
  clearGrantCache: clearGrantCacheForTests,
  strangersHold: 'view',
  shape: 'square',
});
const { box, create, drain, link, two, world } = kit;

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
  filed: { app: 'livedesign', template: 'blank-logo' },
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

describe("the design's owner and team, from the index's grant", () => {
  const grantNaming = (owner: string | undefined, team: string | null) =>
    `G.${btoa(JSON.stringify({ item: 'A', sub: 'user_merged', level: 'edit', tab: null, team, owner, exp: 9e9 }))}`;
  const head = (held: StoredItem) => held.db.prepare('SELECT owner_id, team_id FROM design').get();

  it("takes them from a session's renewed grant too", async () => {
    const w = world();
    await create(w, 'A');
    const design = w.items.get('A')!;
    let attachment: unknown = null;
    const ws = {
      send: () => {},
      close: () => {},
      serializeAttachment: (value: unknown) => void (attachment = value),
      deserializeAttachment: () => attachment,
    } as unknown as WebSocket;
    design.room.acceptSession(ws, 'edit', null, null, null, null, null, 'A', Date.now() + 60_000);
    await design.room.renewGrant(ws, grantNaming('user_merged', 'team_1'));
    expect(head(design)).toEqual({ owner_id: 'user_merged', team_id: 'team_1' });
    expect((attachment as { grantExp: number }).grantExp).toBe(9e9 * 1000);
  });
});

// A tab shared between designs (docs/specs/006-design/tab-design-many-to-many.md): each holder keeps a copy under the same tab id,
// and a write in one reaches the others when its room drains (design-room/tab-shares.ts).
describe('a tab shared between designs', () => {
  it('carries the photo blobs the tab names and its sender holds, and those an edit adds', async () => {
    const w = await two();
    const held = 'h'.repeat(22);
    const later = 'l'.repeat(22);
    const strange = 's'.repeat(22);
    const a = w.items.get('A')!;
    const ref = (blob: string) =>
      a.db
        .prepare(
          "INSERT INTO photo_blob_refs (tab_id, blob_id, created_at, content_type, byte_size) VALUES ('t1', ?, 1, 'image/webp', 10)",
        )
        .run(blob);
    const withPhoto = (preview: string) => ({
      id: 't1',
      name: 'Board',
      elements: [box('a', 'From A')],
      photos: { pg1: { width: 10, height: 10, layers: [], preview } },
    });
    // A's tab names a blob it holds; it also holds one the tab no longer names.
    ref(held);
    ref(strange);
    expect((await w.send('PUT', '/api/designs/A/tabs/t1', withPhoto(held))).status).toBe(200);
    expect((await link(w, 'B', 't1', 'A')).status).toBe(200);
    const blobsOfB = () =>
      w.items
        .get('B')!
        .db.prepare("SELECT blob_id FROM photo_blob_refs WHERE tab_id = 't1' ORDER BY blob_id")
        .all()
        .map((r) => r.blob_id);
    expect(blobsOfB()).toEqual([held]);
    // An edit in A naming a blob A was just sent reaches B with its ref.
    ref(later);
    await drain(w, 'A', 'B');
    await new Promise((r) => setTimeout(r, 2));
    expect((await w.send('PUT', '/api/designs/A/tabs/t1', withPhoto(later))).status).toBe(200);
    await drain(w, 'A');
    expect(blobsOfB()).toEqual([held, later]);
  });
});
