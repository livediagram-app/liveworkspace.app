import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';

import { describe, expect, it, vi } from 'vitest';
import {
  count,
  grantOf,
  type ItemStoreKit,
  type StoreMedia,
  type StoreRoom,
  type StoredItem,
} from './item-store-kit';

// What an item's own store holds and pushes, and how fast.
export function describeItemStore(
  kit: ItemStoreKit<StoreRoom>,
  f: {
    /** Null where the product's store keeps no picture grants of its own. */
    media: StoreMedia | null;
    /** Whether an item's cards are pushed to the index beside its tabs' Inbox rows. */
    pushesCards: boolean;
    /** Whether a tab's actions go to the index as Inbox rows. */
    inbox: boolean;
    /** Whether a save notes its writer in a transaction of its own. */
    notesWriter: boolean;
    /** The kind a plain board lists as. */
    tabKind: string | null;
    /** Whether the item keeps slide decks. */
    presents: boolean;
    /** How long its automatic tab versions are kept, where it keeps the pictures in them too. */
    keptVersions: { idleMs: number; maxAgeMs: number } | null;
    /** Whether the room tells which deleted pictures it still needs. */
    keepsDeleted: boolean;
    /** The app, and a tab template an API client may start from, where the index files its create by intent. */
    filed: { app: string; template: string } | null;
    MAINTENANCE_EVERY_MS: number;
  },
): void {
  const { item, store, index, indexCalls, box, world, create } = kit;
  const {
    media,
    pushesCards,
    inbox,
    notesWriter,
    tabKind,
    presents,
    keptVersions,
    keepsDeleted,
    filed,
    MAINTENANCE_EVERY_MS,
  } = f;
  const { idleMs: VERSION_IDLE_MS, maxAgeMs: VERSION_AUTO_MAX_AGE_MS } = keptVersions ?? {
    idleMs: 0,
    maxAgeMs: 0,
  };
  const { app: product, template } = filed ?? { app: '', template: '' };
  const mediaWithIndex = (env: object) => kit.mediaWithIndex(media!, env);
  const mediaImages: StoreMedia['images'] = (...args) => media!.images(...args);
  const mediaOwner = (person: string) => media!.owner(person);

  describe(`a ${store}'s content lives in its own Durable Object`, () => {
    it(`keeps each ${store} in its own SQLite`, async () => {
      const w = world();
      await create(w, 'A');
      await create(w, 'B', [{ id: 't1', name: `Same id, other ${store}`, elements: [box('b')] }]);
      expect(count(w.items.get('A')!.db, 'tabs')).toBe(1);
      expect(count(w.items.get('B')!.db, 'tabs')).toBe(1);
      // Each item knows itself (its own `item` row).
      expect(w.items.get('A')!.db.prepare(`SELECT owner_id FROM ${store}`).all()).toEqual([
        { owner_id: 'guest_owner' },
      ]);
      expect(count(w.d1.sql, 'tabs')).toBe(0);
    });

    if (!notesWriter) {
      it(`saves a tab in one call to the ${store} and one transaction, and reads it back in one call`, async () => {
        const w = world();
        await create(w, 'A');
        const held = w.items.get('A')!;
        w.calls.length = 0;
        const before = held.transactions;
        const saved = await w.send('PUT', `/api/${item}s/A/tabs/t1`, {
          id: 't1',
          name: 'Board',
          elements: [box('a', 'Edited'), box('c')],
        });
        expect(saved.status).toBe(200);
        expect(w.calls).toEqual(['route']);
        expect(held.transactions - before).toBe(1);

        w.calls.length = 0;
        const read = await w.send('GET', `/api/${item}s/A/tabs/t1`);
        expect(read.status).toBe(200);
        expect(w.calls).toEqual(['route']);
        const tab = await read.json<{ tab: { elements: { label?: string }[] } }>();
        expect(tab.tab.elements.map((e) => e.label)).toEqual(['Edited', 'c']);
      });
    }

    it('records nothing for a read: no edit key, no outbox row, no push scheduled', async () => {
      const w = world({ INDEX_KEY: 'index-key' });
      await create(w, 'A');
      const held = w.items.get('A')!;
      await held.room.drain();
      expect(count(held.db, 'outbox')).toBe(0);
      indexCalls.length = 0;

      for (const path of [`/api/${item}s/A`, `/api/${item}s/A/tabs`, `/api/${item}s/A/tabs/t1`]) {
        const res = await w.send('GET', path);
        expect(res.status, path).toBeLessThan(500);
        expect(
          held.db.prepare('SELECT kind, key FROM outbox').all(),
          `${path} queued an outbox row`,
        ).toEqual([]);
      }
      await held.room.drain();
      expect(indexCalls).toEqual([]);
    });

    it('sends a save made while a push is out, and records who made it', async () => {
      const w = world({ INDEX_KEY: 'index-key' });
      await create(w, 'A');
      const held = w.items.get('A')!;
      const save = (label: string) =>
        w.send('PUT', `/api/${item}s/A/tabs/t1`, {
          id: 't1',
          name: 'Board',
          elements: [box('a', label)],
        });
      const answer = globalThis.fetch;
      let late: Response | null = null;
      vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
        const summary = new Request(input, init).url.endsWith('/app/items/A/summary');
        if (summary && !late) late = await save('Late');
        return answer(input, init);
      });
      await held.room.drain();
      expect(late!.status).toBe(200);
      const owed = held.db.prepare('SELECT DISTINCT kind FROM outbox').all();
      expect(owed.map((r) => r.kind)).toEqual(expect.arrayContaining(['tab', 'summary', 'edit']));
      await held.room.drain();
      expect(count(held.db, 'outbox')).toBe(0);
      expect(indexCalls).toContain('PUT /api/index/app/items/A/events');
    });

    it('records no editor for the create: the making is no edit, so markUsed: false counts no use day', async () => {
      const w = world({ INDEX_KEY: 'index-key' });
      await create(w, 'A');
      const held = w.items.get('A')!;
      const edits = () => held.db.prepare("SELECT key FROM outbox WHERE kind = 'edit'").all();
      expect(edits()).toEqual([]);
      // A re-commit of its own id is the making again, not an edit.
      await create(w, 'A');
      expect(edits()).toEqual([]);
      indexCalls.length = 0;
      await held.room.drain();
      expect(indexCalls).toContain('PUT /api/index/app/items/A/summary');
      expect(indexCalls).not.toContain('PUT /api/index/app/items/A/events');
      // Its first edit afterwards is a use like any other.
      const saved = await w.send('PUT', `/api/${item}s/A/tabs/t1`, {
        id: 't1',
        name: 'Board',
        elements: [box('a'), box('b')],
      });
      expect(saved.status).toBe(200);
      expect(edits()).toHaveLength(1);
    });

    it('records no editor for the create: the making is no edit, so a bulk import counts no use day', async () => {
      const w = world({ INDEX_KEY: 'index-key' });
      await create(w, 'A');
      const held = w.items.get('A')!;
      expect(held.db.prepare("SELECT key FROM outbox WHERE kind = 'edit'").all()).toEqual([]);
      // A re-commit of its own id is the making again, not an edit.
      await create(w, 'A');
      expect(held.db.prepare("SELECT key FROM outbox WHERE kind = 'edit'").all()).toEqual([]);
      indexCalls.length = 0;
      await held.room.drain();
      expect(indexCalls).not.toContain('PUT /api/index/app/items/A/events');
    });

    it("records an API client's create as its use unless it says markUsed: false", async () => {
      const w = world({ INDEX_KEY: 'index-key' });
      // The index makes an API client's item and answers its grant.
      const indexFetch = globalThis.fetch;
      vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
        const req = new Request(input, init);
        if (req.method === 'POST' && new URL(req.url).pathname === '/api/index/items') {
          indexCalls.push('POST /api/index/items');
          const { id } = await req.json<{ id: string }>();
          return Response.json(
            {
              item: { id, folderId: null, teamId: null },
              grant: { grant: grantOf(id), level: 'edit', tabId: null, expiresAt: 9e12 },
            },
            { status: 201 },
          );
        }
        return indexFetch(input, init);
      });
      const apiCreate = async (id: string, extra: Record<string, unknown> = {}) => {
        const res = await w.send(
          'POST',
          `/api/${item}s`,
          {
            id,
            name: id,
            tabs: [{ id: `${id}-t1`, name: 'Board', elements: [box('a')] }],
            ...extra,
          },
          { 'X-Index-Grant': '' },
        );
        expect(res.status).toBe(201);
        // Told beside the create, never waited on.
        await new Promise((resolve) => setTimeout(resolve, 0));
      };

      await apiCreate('used');
      await apiCreate('batch', { markUsed: false });
      expect(indexCalls).toContain('POST /api/index/items/used/open');
      expect(indexCalls).not.toContain('POST /api/index/items/batch/open');

      // An editor's create sends the index's grant and records its own use: nothing recorded here.
      indexCalls.length = 0;
      await create(w, 'mine');
      expect(indexCalls.filter((call) => call.endsWith('/open'))).toEqual([]);
    });

    if (media) {
      it('keeps the images its tabs place, answers the share check itself, and pushes the set to the media service', async () => {
        const w = world();
        const media = mediaWithIndex(w.env);
        mediaImages(media, await mediaOwner('guest_owner'), ['img-1', 'img-2']);
        mediaImages(media, 'user_mallory', ['img-3']);
        const picture = (id: string, imageId: string) => ({
          id,
          type: 'image',
          x: 0,
          y: 0,
          width: 10,
          height: 10,
          imageId,
        });
        await create(w, 'A', [
          { id: 't1', name: 'One', elements: [picture('p1', 'img-1'), picture('p3', 'img-3')] },
          { id: 't2', name: 'Two', elements: [picture('p2', 'img-2')] },
        ]);
        const held = w.items.get('A')!;
        expect(
          held.db
            .prepare('SELECT tab_id, image_id FROM image_refs ORDER BY tab_id, image_id')
            .all(),
        ).toEqual([
          { tab_id: 't1', image_id: 'img-1' },
          { tab_id: 't1', image_id: 'img-3' },
          { tab_id: 't2', image_id: 'img-2' },
        ]);
        // Placed a moment ago, before any push: the item itself answers, for the whole item or one tab, and
        // serves only what it may (its owner's images; someone else's pasted id serves nothing).
        expect(await held.room.servesImage('A', 'img-2', null)).toBe(true);
        expect(await held.room.servesImage('A', 'img-2', 't1')).toBe(false);
        expect(await held.room.servesImage('A', 'img-3', null)).toBe(false);
        expect(await held.room.servesImage('A', 'img-4', null)).toBe(false);
        expect(media.sql.prepare('SELECT 1 FROM refs').all()).toEqual([]);

        await held.room.drain();
        expect(
          media.sql
            .prepare(`SELECT image_id FROM refs WHERE document = 'A' ORDER BY image_id`)
            .all()
            .map((r) => r.image_id),
        ).toEqual(['img-1', 'img-2', 'img-3']);
      });
    }

    if (keptVersions) {
      // The owner, 2026-12-01: the sweep took pictures only an older version still held, so restoring it lost them.
      it('keeps reporting a picture a kept version holds, and lets it go once that version is pruned', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.spyOn(console, 'info').mockImplementation(() => {});
        const w = world();
        const media = mediaWithIndex(w.env);
        mediaImages(media, await mediaOwner('guest_owner'), ['img-1', 'img-2']);
        const picture = (id: string, imageId: string) => ({
          id,
          type: 'image',
          x: 0,
          y: 0,
          width: 10,
          height: 10,
          imageId,
        });
        await create(w, 'A', [
          { id: 't1', name: 'One', elements: [picture('p1', 'img-1'), picture('p2', 'img-2')] },
        ]);
        const held = w.items.get('A')!;
        const reported = () =>
          media.sql
            .prepare(`SELECT image_id FROM refs WHERE document = 'A' ORDER BY image_id`)
            .all()
            .map((r) => r.image_id);
        await held.room.drain();
        expect(reported()).toEqual(['img-1', 'img-2']);

        // After a pause, img-1 is deleted: the idle version keeps the tab as it was, picture and all.
        vi.setSystemTime(Date.now() + VERSION_IDLE_MS + 1);
        const saved = await w.send('PUT', `/api/${item}s/A/tabs/t1`, {
          id: 't1',
          name: 'One',
          elements: [picture('p2', 'img-2')],
        });
        expect(saved.status).toBe(200);
        expect(count(held.db, 'tab_versions')).toBe(1);
        // The unused offer's check, asked before any push read the version: the room reads it then, and keeps img-1
        // (docs/specs/009-elements/images.md "Deleting an unused picture").
        if (keepsDeleted)
          expect(await held.room.retainedImages!('A', ['img-1', 'img-9'])).toEqual(['img-1']);
        await held.room.drain();
        expect(reported()).toEqual(['img-1', 'img-2']);
        expect(held.db.prepare('SELECT image_ids FROM version_images').all()).toEqual([
          { image_ids: '["img-1","img-2"]' },
        ]);

        // Past the retention, the daily upkeep prunes the version, and the next push lets img-1 go.
        vi.setSystemTime(Date.now() + VERSION_AUTO_MAX_AGE_MS + MAINTENANCE_EVERY_MS + 1);
        await held.room.alarm();
        expect(count(held.db, 'tab_versions')).toBe(0);
        expect(count(held.db, 'version_images')).toBe(0);
        // The prune keyed the push and made it due, so it never waits for the next write.
        expect(held.room.flushAt).not.toBeNull();
        await held.room.drain();
        expect(reported()).toEqual(['img-2']);
      });
    }

    if (inbox) {
      it('pushes its summary and Inbox rows to the index from its outbox, never on the save itself', async () => {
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
        };
        indexCalls.length = 0;
        await w.send('PUT', `/api/${item}s/A/tabs/t1`, {
          id: 't1',
          name: 'Board',
          elements: [action],
        });
        const held = w.items.get('A')!;
        expect(count(held.db, 'outbox')).toBeGreaterThan(0);
        expect(indexCalls).toEqual([]);
        // The save was the person's who asked: one edit key for them, at its time.
        const editors = held.db.prepare("SELECT key FROM outbox WHERE kind = 'edit'").all();
        expect(editors.map((r) => String(r.key))).toEqual([
          expect.stringMatching(/^guest_owner@\d+$/),
        ]);

        await held.room.drain();

        expect(count(held.db, 'outbox')).toBe(0);
        expect(indexCalls.sort()).toEqual([
          'PUT /api/index/app/items/A/collab/t1',
          ...(pushesCards ? ['PUT /api/index/app/items/A/collab/~cards'] : []),
          'PUT /api/index/app/items/A/events',
          'PUT /api/index/app/items/A/summary',
        ]);
      });
    }

    if (media) {
      // The owner, 2026-12-01: the sweep took pictures only a kept snapshot named, so a revert to it lost them.
      it('keeps reporting a picture a kept snapshot names, and lets it go once that snapshot is pushed out', async () => {
        const w = world();
        const media = mediaWithIndex(w.env);
        mediaImages(media, await mediaOwner('guest_owner'), ['img-1', 'img-2']);
        const picture = (id: string, imageId: string) => ({
          id,
          type: 'image',
          x: 0,
          y: 0,
          width: 10,
          height: 10,
          imageId,
        });
        await create(w, 'A', [
          { id: 't1', name: 'One', elements: [picture('p1', 'img-1'), picture('p2', 'img-2')] },
        ]);
        const held = w.items.get('A')!;
        const reported = () =>
          media.sql
            .prepare(`SELECT image_id FROM refs WHERE document = 'A' ORDER BY image_id`)
            .all()
            .map((r) => r.image_id);
        const snapshot = async (name: string) =>
          expect((await w.send('POST', `/api/${item}s/A/snapshots`, { name })).status).toBe(201);
        await held.room.drain();
        expect(reported()).toEqual(['img-1', 'img-2']);

        // A snapshot, then img-1 is deleted: only the snapshot names it now, and the report keeps it.
        await snapshot('Before');
        const saved = await w.send('PUT', `/api/${item}s/A/tabs/t1`, {
          id: 't1',
          name: 'One',
          elements: [picture('p2', 'img-2')],
        });
        expect(saved.status).toBe(200);
        // The unused offer's check, asked before any push read the snapshot: the room reads it then, and keeps img-1
        // (docs/specs/009-elements/images.md "Deleting an unused picture"). Nothing asked, or a room never written,
        // holds none.
        if (keepsDeleted)
          expect(await held.room.retainedImages!('A', ['img-1', 'img-9'])).toEqual(['img-1']);
        if (keepsDeleted) expect(await held.room.retainedImages!('A', [])).toEqual([]);
        if (keepsDeleted)
          expect(await w.open('Z').room.retainedImages!('Z', ['img-1'])).toEqual([]);
        await held.room.drain();
        expect(reported()).toEqual(['img-1', 'img-2']);
        expect(held.db.prepare('SELECT image_ids FROM snapshot_images').all()).toEqual([
          { image_ids: '["img-1","img-2"]' },
        ]);

        // Five newer snapshots push it out: its row goes, the push is keyed, and img-1 is let go.
        for (let i = 0; i < 5; i += 1) await snapshot(`After ${i}`);
        expect(count(held.db, 'snapshots')).toBe(5);
        await held.room.drain();
        expect(reported()).toEqual(['img-2']);
        expect(held.db.prepare('SELECT DISTINCT image_ids FROM snapshot_images').all()).toEqual([
          { image_ids: '["img-2"]' },
        ]);
      });
    }

    it('runs its daily upkeep from its alarm: old changesets go', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const w = world();
      await create(w, 'A');
      const held = w.items.get('A')!;
      held.db
        .prepare(
          `INSERT INTO agent_changesets (id, ${store}_id, tab_id, rev, base_rev, author_id, author_name, author_color,
           fingerprints, added, changed, removed, created_at)
         VALUES ('cs_old', 'A', 't1', 1, 0, 'u', 'U', '#000', '{}', 0, 0, 0, 1)`,
        )
        .run();
      vi.setSystemTime(Date.now() + MAINTENANCE_EVERY_MS + 1);
      await held.room.alarm();
      expect(count(held.db, 'agent_changesets')).toBe(0);
    });

    if (presents) {
      // docs/specs/012-collaboration/presentation-mode.md "A deleted tab's slides".
      it('drops the slides of tabs that are gone at its daily upkeep, never while someone has it open', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.spyOn(console, 'info').mockImplementation(() => {});
        const w = world();
        await create(w, 'A');
        const held = w.items.get('A')!;
        const slide = (id: string, tabId: string) => ({ id, tabId, elementIds: [], notes: id });
        const stored = JSON.stringify({
          decks: [{ slides: [slide('a', 't1'), slide('b', 'gone')] }],
        });
        held.db.prepare(`UPDATE ${store} SET presentation = ?`).run(stored);
        const deck = () =>
          (held.db.prepare(`SELECT presentation FROM ${store}`).get() as { presentation: string })
            .presentation;
        const open = vi.spyOn(held.room.state, 'getWebSockets').mockReturnValue([{} as WebSocket]);
        vi.setSystemTime(Date.now() + MAINTENANCE_EVERY_MS + 1);
        await held.room.alarm();
        expect(deck()).toBe(stored);
        open.mockRestore();
        vi.setSystemTime(Date.now() + MAINTENANCE_EVERY_MS + 1);
        await held.room.alarm();
        expect(JSON.parse(deck())).toEqual({ decks: [{ slides: [slide('a', 't1')] }] });
      });
    }
  });

  describe(`GET /api/${item}s/:id/tabs: the tabs alone, for the Share dialog`, () => {
    const scopedGrant = (item: string, tab: string) =>
      `G.${btoa(JSON.stringify({ item, sub: 'guest_owner', level: 'view', tab, team: null, exp: 9e9 }))}`;

    it('answers every tab in order as { id, name, kind } from the rows, and a tab link its own tab', async () => {
      const w = world();
      await create(w, 'A', [
        { id: 't1', name: 'Logo', elements: [box('a')] },
        { id: 't2', name: 'Wireframe', elements: [] },
      ]);
      const res = await w.send('GET', `/api/${item}s/A/tabs`);
      expect(res.status).toBe(200);
      expect(res.headers.get('Cache-Control')).toBe('private, no-store');
      const { tabs } = await res.json<{
        tabs: { id: string; name: string; kind: string | null }[];
      }>();
      expect(tabs.map((t) => [t.id, t.name])).toEqual([
        ['t1', 'Logo'],
        ['t2', 'Wireframe'],
      ]);
      expect(tabs.map((t) => t.kind)).toEqual([tabKind, tabKind]);

      const scoped = await w.send('GET', `/api/${item}s/A/tabs`, undefined, {
        'X-Index-Grant': scopedGrant('A', 't2'),
      });
      expect((await scoped.json<{ tabs: { id: string }[] }>()).tabs.map((t) => t.id)).toEqual([
        't2',
      ]);
    });

    it(`is a 404 with no grant, and for a ${item} never started`, async () => {
      const w = world();
      await create(w, 'A');
      // The index gives this caller nothing when asked either.
      index.levelOf = () => null;
      expect(
        (await w.send('GET', `/api/${item}s/A/tabs`, undefined, { 'X-Index-Grant': 'forged' }))
          .status,
      ).toBe(404);
      expect((await w.send('GET', `/api/${item}s/B/tabs`)).status).toBe(404);
    });

    it('reads 200 tabs within budget, from the rows alone', async () => {
      const w = world();
      const tabs = Array.from({ length: 200 }, (_, i) => ({
        id: `t${i}`,
        name: `Tab ${i}`,
        elements: Array.from({ length: 20 }, (_, j) => box(`e${i}_${j}`)),
      }));
      await create(w, 'A', tabs);
      const read = async () => {
        const res = await w.send('GET', `/api/${item}s/A/tabs`);
        return (await res.json<{ tabs: unknown[] }>()).tabs.length;
      };
      expect(await read()).toBe(200);
      let count = 0;
      const cpu = await cpuMsOfAsync(async () => {
        count = await read();
      });
      console.info('[perf] 200-tab tabs read', { cpu });
      expect(count).toBe(200);
      expect(cpu).toBeLessThan(cpuBudgetMs(50));
    });
  });

  if (filed) {
    describe("an API client's create, made in the index by the worker", () => {
      // The index answers the create (filed by its default folder for the intent) and an `item_exists` re-commit.
      function indexMakes(answer: 'filed' | 'exists') {
        const creates: Record<string, unknown>[] = [];
        vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
          const req = new Request(input, init);
          const path = new URL(req.url).pathname;
          if (req.method === 'POST' && path.endsWith('/items')) {
            const body = await req.json<Record<string, unknown>>();
            creates.push(body);
            if (answer === 'exists')
              return Response.json({ error: 'item_exists' }, { status: 409 });
            return Response.json({
              item: { id: body.id, folderId: 'folder_logos', teamId: null },
              grant: { grant: grantOf(String(body.id)), expiresAt: 9e9 },
            });
          }
          if (req.method === 'POST' && path.endsWith('/grant'))
            return Response.json({ grant: grantOf(path.split('/').at(-2)!), expiresAt: 9e9 });
          return Response.json({ ok: true });
        });
        return creates;
      }

      it('leaves the folder out so the index files it by its intent, and answers where it went', async () => {
        const creates = indexMakes('filed');
        const w = world();
        const res = await w.send(
          'POST',
          `/api/${item}s`,
          {
            id: 'C',
            name: 'Logo',
            source: 'mcp',
            tabs: [{ id: 't1', name: 'Board', template }],
          },
          { 'X-Index-Grant': '' },
        );
        expect(creates).toEqual([
          { id: 'C', app: product, title: 'Logo', intent: 'pages:diagram', source: 'ai' },
        ]);
        expect(res.status).toBe(201);
        const { [item]: made } = await res.json<Record<string, { folderId: string | null }>>();
        expect(made!.folderId).toBe('folder_logos');
      });

      it('names the folder and team it is given, and a refused intent makes nothing', async () => {
        const creates = indexMakes('filed');
        const w = world();
        await w.send(
          'POST',
          `/api/${item}s`,
          { id: 'D', name: 'D', folderId: null, teamId: 'team_1', intent: { mode: 'pages' } },
          { 'X-Index-Grant': '' },
        );
        expect(creates[0]).toMatchObject({
          folderId: null,
          teamId: 'team_1',
          intent: 'pages:diagram',
        });
        const refused = await w.send(
          'POST',
          `/api/${item}s`,
          { id: 'E', name: 'E', intent: { mode: 'nope' } },
          { 'X-Index-Grant': '' },
        );
        expect(refused.status).toBe(400);
        expect(creates).toHaveLength(1);
      });

      it(`re-commits the client's own ${item} by the grant it holds`, async () => {
        indexMakes('exists');
        const w = world();
        await create(w, 'A');
        const res = await w.send(
          'POST',
          `/api/${item}s`,
          { id: 'A', name: 'A again' },
          { 'X-Index-Grant': '' },
        );
        expect(res.status).toBe(201);
      });
    });
  }

  if (!pushesCards) {
    describe(`the ${store}'s owner and team, from the index's grant`, () => {
      const grantNaming = (owner: string | undefined, team: string | null) =>
        `G.${btoa(JSON.stringify({ item: 'A', sub: 'user_merged', level: 'edit', tab: null, team, owner, exp: 9e9 }))}`;

      const head = (held: StoredItem) =>
        held.db.prepare(`SELECT owner_id, team_id FROM ${store}`).get();

      const editsQueued = (held: StoredItem) =>
        held.db.prepare("SELECT 1 FROM outbox WHERE kind = 'edit'").all().length;

      if (!pushesCards) {
        it("takes a guest's merge and a team move from the next request's grant, as no edit", async () => {
          const w = world();
          await create(w, 'A');
          const held = w.items.get('A')!;
          held.db.exec('DELETE FROM outbox');

          const merged = await w.send('GET', `/api/${item}s/A/tabs/t1`, undefined, {
            'X-Index-Grant': grantNaming('user_merged', null),
          });
          expect(merged.status).toBe(200);
          expect(head(held)).toEqual({ owner_id: 'user_merged', team_id: null });

          await w.send('GET', `/api/${item}s/A/tabs/t1`, undefined, {
            'X-Index-Grant': grantNaming('user_merged', 'team_1'),
          });
          expect(head(held)).toEqual({ owner_id: 'user_merged', team_id: 'team_1' });
          expect(editsQueued(held)).toBe(0);
        });

        it('leaves the copy alone for a grant that names no owner, or says the same', async () => {
          const w = world();
          await create(w, 'A');
          const held = w.items.get('A')!;
          await w.send('GET', `/api/${item}s/A/tabs/t1`, undefined, {
            'X-Index-Grant': grantNaming(undefined, 'team_1'),
          });
          await w.send('GET', `/api/${item}s/A/tabs/t1`, undefined, {
            'X-Index-Grant': grantNaming('guest_owner', null),
          });
          expect(head(held)).toEqual({ owner_id: 'guest_owner', team_id: null });
        });
      }
    });
  }
}
