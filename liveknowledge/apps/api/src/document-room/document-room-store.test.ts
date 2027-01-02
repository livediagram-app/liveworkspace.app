import { describeStoredEmbedPictures } from '@liveworkspace/api-core/testing/embed-pictures-suite';
import { itemStoreKit, auth } from '@liveworkspace/api-core/testing/item-store-kit';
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
import { VERSION_AUTO_MAX_AGE_MS, VERSION_IDLE_MS } from '@liveknowledge/api-schema';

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
const { box, create, world } = kit;

describeStoredEmbedPictures(kit, { embeds: true });
const media = { serviceFor: mediaServiceFor, images: mediaImages, owner: mediaOwner };

describeItemStore(kit, {
  media,
  pushesCards: false,
  inbox: true,
  notesWriter: true,
  tabKind: null,
  presents: false,
  keptVersions: { idleMs: VERSION_IDLE_MS, maxAgeMs: VERSION_AUTO_MAX_AGE_MS },
  keepsDeleted: false,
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
  keepsReaders: false,
  threadsNameTab: true,
});
describeTabSharing(kit, { media, sharedBy: 'editors', components: false });

describe("a document's content lives in its own Durable Object", () => {
  it('saves a tab in one call to the document, the write and the note of its writer, and reads it back in one call', async () => {
    const w = world();
    await create(w, 'A');
    const document = w.items.get('A')!;
    w.calls.length = 0;
    const before = document.transactions;
    const saved = await w.send('PUT', '/api/documents/A/tabs/t1', {
      id: 't1',
      name: 'Board',
      elements: [box('a', 'Edited'), box('c')],
    });
    expect(saved.status).toBe(200);
    expect(w.calls).toEqual(['route']);
    // The tab's write, then who wrote it (knowledge/page-authors.ts notePageWrite), its own batch so a failed note
    // never fails the save, then Recent's note of it (knowledge/page-activity.ts), one batch of its own.
    expect(document.transactions - before).toBe(3);

    w.calls.length = 0;
    const read = await w.send('GET', '/api/documents/A/tabs/t1');
    expect(read.status).toBe(200);
    expect(w.calls).toEqual(['route']);
    const tab = await read.json<{ tab: { elements: { label?: string }[] } }>();
    expect(tab.tab.elements.map((e) => e.label)).toEqual(['Edited', 'c']);
  });
});

describe('/api/internal/items (docs/specs/015-api/api.md "Internal")', () => {
  // A copy takes the saved pages (editing.md "What reads the saved page only"), its tree and its page links at the
  // copy's ids (page-tree.md "Copies").
  it("copies the saved pages, without a draft, their tree and links at the copy's ids", async () => {
    const w = world({ INDEX_KEY: 'index-key' });
    const para = (text: string, page?: string) => ({
      blocks: [{ id: 'b1', type: 'paragraph', runs: [{ text, ...(page ? { page } : {}) }] }],
    });
    await create(w, 'A', [
      { id: 't1', name: 'Guides', elements: [], articles: { main: para('Saved') } } as never,
      {
        id: 't2',
        name: 'Setup',
        elements: [],
        parent: 't1',
        articles: { main: para('Guides', 't1'), draft: para('Unpublished plan') },
        draft: { by: 'Priya', at: 1 },
      } as never,
    ]);
    const copied = await w.send('POST', '/api/internal/items/A/copy-to/C', {}, auth);
    expect(copied.status).toBe(201);
    const rows = w.items
      .get('C')!
      .db.prepare(
        'SELECT t.id, t.name, t.data FROM tabs t JOIN document_tabs dt ON dt.tab_id = t.id',
      )
      .all() as { id: string; name: string; data: string }[];
    const byName = new Map(rows.map((r) => [r.name, r]));
    const guides = byName.get('Guides')!;
    const setup = byName.get('Setup')!;
    expect(setup.data).not.toContain('Unpublished plan');
    const body = JSON.parse(setup.data) as {
      parent?: string;
      draft?: unknown;
      articles: Record<string, ReturnType<typeof para>>;
    };
    expect(body.draft).toBeUndefined();
    expect(Object.keys(body.articles)).toEqual(['main']);
    expect(body.parent).toBe(guides.id);
    expect(body.articles.main!.blocks[0]!.runs[0]!.page).toBe(guides.id);
  });
});
