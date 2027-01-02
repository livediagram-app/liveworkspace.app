import { describeStoredEmbedPictures } from '@liveworkspace/api-core/testing/embed-pictures-suite';
import { itemStoreKit } from '@liveworkspace/api-core/testing/item-store-kit';
import { describeItemInternal } from '@liveworkspace/api-core/testing/item-internal-suite';
import { describeItemSpeed } from '@liveworkspace/api-core/testing/item-speed-suite';
import { describeItemStore } from '@liveworkspace/api-core/testing/item-store-suite';
import { describeTabSharing } from '@liveworkspace/api-core/testing/tab-sharing-suite';
import { clearGrantCacheForTests, setGrantVerifierForTests } from '../index-service';
import { DocumentRoom, MAINTENANCE_EVERY_MS } from './document-room';
import { describe, expect, it, vi } from 'vitest';
import worker from '../index';
import { sqliteD1 } from '../test-sqlite-d1';
import { mediaServiceFor } from '../test-media-service';
import { mediaImages } from '../db/test-image-fixtures';
import { mediaOwner } from '../media';
import type { Env } from '../types';
import { DRAIN_TABS } from './document-outbox';
import {
  READER_FREE_MS,
  READER_VIEWS_KEEP_MS,
  VERSION_AUTO_MAX_AGE_MS,
  VERSION_IDLE_MS,
} from '@livedocuments/api-schema';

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
  item: 'document',
  namespace: 'DOCUMENT_ROOM',
  makeRoom: (state, env) => new DocumentRoom(state as DurableObjectState, env as Env),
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
  tabKind: null,
  presents: true,
  keptVersions: { idleMs: VERSION_IDLE_MS, maxAgeMs: VERSION_AUTO_MAX_AGE_MS },
  keepsDeleted: true,
  filed: null,
  MAINTENANCE_EVERY_MS,
});
describeItemSpeed(kit, {
  media,
  drains: { pushes: Math.ceil(200 / DRAIN_TABS), atMost: DRAIN_TABS + 2 },
});
describeItemInternal(kit, {
  keepsVersions: true,
  countsVisits: false,
  keepsReaders: true,
  threadsNameTab: true,
});
describeTabSharing(kit, { media, sharedBy: 'editors', components: false });

describe("a document's content lives in its own Durable Object", () => {
  // Reader Insights (docs/specs/012-collaboration/reader-insights.md "Keeping"; blueprint RI4): an open past its expiry
  // (180 days, or 7 for one recorded on Free) goes with its pages at the daily upkeep; one inside it stays.
  it('lets Reader Insights opens past their expiry go at its daily upkeep (180 days, 7 on Free), with their pages', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const w = world();
    await create(w, 'A');
    const document = w.items.get('A')!;
    const open = (id: string, openedAt: number, pro = 1) => {
      document.db
        .prepare(
          `INSERT INTO reader_views (id, kind, opened_at, seen_at, ended, pro) VALUES (?, 'anonymous', ?, ?, 0, ?)`,
        )
        .run(id, openedAt, openedAt, pro);
      document.db
        .prepare(
          `INSERT INTO reader_view_pages (view_id, tab_id, page_id, ms) VALUES (?, 't1', 'p1', 5000)`,
        )
        .run(id);
    };
    const upkeepAt = Date.now() + MAINTENANCE_EVERY_MS + 1;
    open('rv_old', upkeepAt - READER_VIEWS_KEEP_MS - 1);
    open('rv_new', upkeepAt - READER_VIEWS_KEEP_MS + 60_000);
    // Work Tracker 1971: one recorded on Free goes after its 7 days; one inside them stays.
    open('rv_free_old', upkeepAt - READER_FREE_MS - 1, 0);
    open('rv_free_new', upkeepAt - READER_FREE_MS + 60_000, 0);
    vi.setSystemTime(upkeepAt);
    await document.room.alarm();
    expect(document.db.prepare('SELECT id FROM reader_views ORDER BY id').all()).toEqual([
      { id: 'rv_free_new' },
      { id: 'rv_new' },
    ]);
    expect(
      document.db.prepare('SELECT view_id FROM reader_view_pages ORDER BY view_id').all(),
    ).toEqual([{ view_id: 'rv_free_new' }, { view_id: 'rv_new' }]);
  });
});
