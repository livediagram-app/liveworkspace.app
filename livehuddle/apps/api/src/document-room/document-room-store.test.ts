import { describeStoredEmbedPictures } from '@liveworkspace/api-core/testing/embed-pictures-suite';
import { itemStoreKit, count } from '@liveworkspace/api-core/testing/item-store-kit';
import { describeItemInternal } from '@liveworkspace/api-core/testing/item-internal-suite';
import { describeItemSpeed } from '@liveworkspace/api-core/testing/item-speed-suite';
import { describeItemStore } from '@liveworkspace/api-core/testing/item-store-suite';
import { describeTabSharing } from '@liveworkspace/api-core/testing/tab-sharing-suite';
import { clearGrantCacheForTests, setGrantVerifierForTests } from '../index-service';
import { DocumentRoom, MAINTENANCE_EVERY_MS } from './document-room';
import { describe, expect, it, vi } from 'vitest';
import type { Element } from '@livehuddle/document';
import worker from '../index';
import { sqliteD1 } from '../test-sqlite-d1';
import { mediaServiceFor } from '../test-media-service';
import { mediaImages } from '../db/test-image-fixtures';
import { mediaOwner } from '../media';
import type { Env } from '../types';

// `Bearer guest:<id>` stands in for a verified guest token.
vi.mock('../auth/accounts', () => ({
  getPersonIdentity: async (_env: unknown, request: Request) => {
    const bearer = request.headers.get('Authorization') ?? '';
    return bearer.startsWith('Bearer guest:')
      ? { kind: 'guest', guestId: bearer.slice('Bearer guest:'.length) }
      : null;
  },
  accountCredentials: () => null,
}));

const kit = itemStoreKit({
  item: 'document',
  namespace: 'DOCUMENT_ROOM',
  makeRoom: (state, env) => new DocumentRoom(state as DurableObjectState, env as Env),
  worker,
  database: () => {
    const { sql, env } = sqliteD1();
    return { sql, env: { PERSON_STORE: (env as unknown as Env).PERSON_STORE } };
  },
  setGrantVerifier: setGrantVerifierForTests,
  clearGrantCache: clearGrantCacheForTests,
  strangersHold: 'edit',
  shape: 'signpost',
});
const { box, create, indexCalls, world } = kit;

describeStoredEmbedPictures(kit, { embeds: false });
const media = { serviceFor: mediaServiceFor, images: mediaImages, owner: mediaOwner };

describeItemStore(kit, {
  media,
  pushesCards: false,
  inbox: false,
  notesWriter: false,
  tabKind: 'workshop',
  presents: false,
  keptVersions: null,
  keepsDeleted: true,
  filed: null,
  MAINTENANCE_EVERY_MS,
});
describeItemSpeed(kit, { media, drains: { pushes: 1, atMost: 2 } });
describeItemInternal(kit, {
  keepsVersions: false,
  countsVisits: true,
  keepsReaders: false,
  threadsNameTab: true,
});
describeTabSharing(kit, { media, sharedBy: 'owner', components: false });

describe("a document's content lives in its own Durable Object", () => {
  // livehuddle has no Inbox (not-in-livehuddle.md "Comments, actions, links and notes"): the tab's collab key is
  // settled without a push.
  it('pushes its summary and who edited to the index from its outbox, never on the save itself, and no Inbox rows', async () => {
    const w = world({ INDEX_KEY: 'index-key' });
    await create(w, 'A', [{ id: 't1', name: 'Board', elements: [] }]);
    const action = {
      ...box('act'),
      action: {
        id: 'act-1',
        name: 'Do it',
        description: '',
        assignee: { userId: 'owner', name: 'Owner' },
        teamId: null,
        assignerId: 'owner',
        assignerName: 'Owner',
        status: 'open',
        createdAt: 1,
        updatedAt: 1,
      },
    } as unknown as Element;
    indexCalls.length = 0;
    await w.send('PUT', '/api/documents/A/tabs/t1', {
      id: 't1',
      name: 'Board',
      elements: [action],
    });
    const document = w.items.get('A')!;
    expect(count(document.db, 'outbox')).toBeGreaterThan(0);
    expect(indexCalls).toEqual([]);
    // The save was the person's who asked: one edit key for them, at its time.
    const editors = document.db.prepare("SELECT key FROM outbox WHERE kind = 'edit'").all();
    expect(editors.map((r) => String(r.key))).toEqual([expect.stringMatching(/^guest_owner@\d+$/)]);

    await document.room.drain();

    expect(count(document.db, 'outbox')).toBe(0);
    expect(indexCalls.sort()).toEqual([
      'PUT /api/index/app/items/A/events',
      'PUT /api/index/app/items/A/summary',
    ]);
  });
});
