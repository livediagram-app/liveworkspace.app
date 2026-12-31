import { MAX_TAB_HOLDERS } from '@liveworkspace/index-app';
import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';

import { describe, expect, it, vi } from 'vitest';
import { as, count, type ItemStoreKit, type StoreMedia, type StoreRoom } from './item-store-kit';

// A tab shared between items: each holder keeps a copy under the same tab id, and a write in one reaches the others when
// its room drains.
export function describeTabSharing(
  kit: ItemStoreKit<StoreRoom>,
  f: {
    media: StoreMedia | null;
    /** Who may link a tab between two items: the owner of both, or whoever edits both as their own. */
    sharedBy: 'owner' | 'editors';
    /** Whether the item keeps a component library. */
    components: boolean;
  },
): void {
  const {
    item,
    store,
    index,
    box,
    world,
    create,
    link,
    labels,
    holders,
    save,
    drain,
    sharedTabs,
    two,
  } = kit;
  const { media, sharedBy, components } = f;
  const mediaWithIndex = (env: object) => kit.mediaWithIndex(media!, env);
  const mediaImages: StoreMedia['images'] = (...args) => media!.images(...args);
  const mediaOwner = (person: string) => media!.owner(person);

  // A tab shared between items (docs/specs/006-item/tab-item-many-to-many.md): each holder keeps a copy under the same tab id,
  // and a write in one reaches the others when its room drains (item-room/tab-shares.ts).
  describe(`a tab shared between ${store}s`, () => {
    it(`adds the tab to the other ${store}, the same tab in both`, async () => {
      const w = await two();
      const res = await link(w, 'B', 't1', 'A');
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ tab: { id: 't1', name: 'Board', orderIndex: 1 } });
      expect(labels(w, 'B')).toEqual(['From A']);
      expect(holders(w, 'A')).toEqual(['B']);
      expect(holders(w, 'B')).toEqual(['A']);
      expect(await sharedTabs(w, 'A')).toEqual({ tabs: 1, [`${item}s`]: 1 });
      expect(await sharedTabs(w, 'B')).toEqual({ tabs: 1, [`${item}s`]: 1 });
      // A repeat is answered as it is.
      expect((await link(w, 'B', 't1', 'A')).status).toBe(200);
      expect(count(w.items.get('B')!.db, 'tabs')).toBe(2);
    });

    it(`carries an edit in either ${store} to the other, without sending it back`, async () => {
      const w = await two();
      await link(w, 'B', 't1', 'A');
      await drain(w, 'A', 'B');
      await save(w, 'A', 'Edited in A');
      expect(labels(w, 'B')).toEqual(['From A']);
      await drain(w, 'A');
      expect(labels(w, 'B')).toEqual(['Edited in A']);
      expect(count(w.items.get('B')!.db, 'share_outbox')).toBe(0);
      await new Promise((r) => setTimeout(r, 2));
      const renamed = await w.send('PUT', `/api/${item}s/B/tabs/t1/name`, { name: 'Renamed in B' });
      expect(renamed.status).toBe(200);
      await save(w, 'B', 'Edited in B');
      await drain(w, 'B');
      expect(labels(w, 'A')).toEqual(['Edited in B']);
      expect(count(w.items.get('A')!.db, 'share_outbox')).toBe(0);
      // The Inbox and listing pushes still follow the copy taken in.
      expect(count(w.items.get('A')!.db, 'outbox')).toBeGreaterThan(0);
    });

    it(`keeps the later of two writes in every ${store}`, async () => {
      const w = await two();
      await link(w, 'B', 't1', 'A');
      await save(w, 'B', 'Earlier');
      await save(w, 'A', 'Later');
      await drain(w, 'B', 'A');
      expect(labels(w, 'A')).toEqual(['Later']);
      expect(labels(w, 'B')).toEqual(['Later']);
    });

    it(`shares on through a third ${store}, which every holder then hears of`, async () => {
      const w = await two();
      await create(w, 'C', [{ id: 'tc', name: 'Own', elements: [] }]);
      await link(w, 'B', 't1', 'A');
      expect((await link(w, 'C', 't1', 'B')).status).toBe(200);
      expect(holders(w, 'C')).toEqual(['A', 'B']);
      // A hears of C from B's drain.
      expect(holders(w, 'A')).toEqual(['B']);
      await drain(w, 'B');
      expect(holders(w, 'A')).toEqual(['B', 'C']);
      await save(w, 'C', 'Edited in C');
      await drain(w, 'C');
      expect(labels(w, 'A')).toEqual(['Edited in C']);
      expect(labels(w, 'B')).toEqual(['Edited in C']);
      expect(await sharedTabs(w, 'A')).toEqual({ tabs: 1, [`${item}s`]: 2 });
    });

    it('passes a write on to a holder the writer had not heard of yet', async () => {
      const w = await two();
      await create(w, 'C', [{ id: 'tc', name: 'Own', elements: [] }]);
      await link(w, 'B', 't1', 'A');
      await link(w, 'C', 't1', 'B');
      // A writes before B's drain has told it of C: B, taking A's write, passes it on to C.
      await new Promise((r) => setTimeout(r, 2));
      await save(w, 'A', 'Edited in A');
      await drain(w, 'A');
      expect(labels(w, 'C')).toEqual(['From A']);
      await drain(w, 'B');
      expect(labels(w, 'C')).toEqual(['Edited in A']);
    });

    it(`leaves the others their copy when one ${store} drops the tab, or goes for good`, async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const w = await two();
      await create(w, 'C', [{ id: 'tc', name: 'Own', elements: [] }]);
      await link(w, 'B', 't1', 'A');
      await link(w, 'C', 't1', 'A');
      await drain(w, 'A');
      expect((await w.send('DELETE', `/api/${item}s/B/tabs/t1`)).status).toBe(204);
      await drain(w, 'B');
      expect(holders(w, 'A')).toEqual(['C']);
      expect(holders(w, 'C')).toEqual(['A']);
      expect(labels(w, 'A')).toEqual(['From A']);

      const purged = await w.send('DELETE', '/api/internal/items/C', undefined, {
        Authorization: 'Bearer index-key',
      });
      expect(purged.status).toBe(200);
      expect(holders(w, 'A')).toEqual([]);
      expect(await sharedTabs(w, 'A')).toEqual({ tabs: 0, [`${item}s`]: 0 });
      expect(labels(w, 'A')).toEqual(['From A']);
    });

    if (components) {
      // docs/specs/009-elements/components.md "Sharing, collaboration and storage": the mains a shared tab's instances use
      // travel with every body, the later `updatedAt` winning, and the refs follow the body taken in.
      it('carries the mains its instances use, the later one winning, with their refs', async () => {
        const w = world({ INDEX_KEY: 'index-key' });
        const nav = (name: string) => ({
          id: 'c1',
          name,
          width: 100,
          height: 40,
          elements: [box('e1', name)],
          updatedAt: 0,
        });
        const instance = (id: string) => ({
          id,
          type: 'shape',
          shape: 'instance',
          componentId: 'c1',
          x: 0,
          y: 0,
          width: 100,
          height: 40,
        });
        await create(w, 'A', [{ id: 't1', name: 'Board', elements: [instance('i1')] }]);
        await create(w, 'B', [{ id: 'tb', name: 'Own', elements: [] }]);
        expect((await w.send('PUT', `/api/${item}s/A/components/c1`, nav('Nav'))).status).toBe(200);
        await w.send('PUT', `/api/${item}s/A/components/unused`, { ...nav('Other'), id: 'unused' });
        expect((await link(w, 'B', 't1', 'A')).status).toBe(200);
        const b = w.items.get('B')!;
        const mainsOf = () =>
          b.db
            .prepare('SELECT id, data FROM components ORDER BY id')
            .all()
            .map((r) => `${String(r.id)}:${(JSON.parse(String(r.data)) as { name: string }).name}`);
        expect(mainsOf()).toEqual(['c1:Nav']);
        expect(b.db.prepare('SELECT tab_id, component_id FROM component_refs').all()).toEqual([
          { tab_id: 't1', component_id: 'c1' },
        ]);
        await drain(w, 'A', 'B');
        // A later main in A rides the next body; an older one never overwrites B's.
        await new Promise((r) => setTimeout(r, 2));
        await w.send('PUT', `/api/${item}s/A/components/c1`, nav('Nav v2'));
        const putA = await w.send('PUT', `/api/${item}s/A/tabs/t1`, {
          id: 't1',
          name: 'Board',
          elements: [instance('i1'), instance('i2')],
        });
        expect(putA.status).toBe(200);
        await drain(w, 'A');
        expect(mainsOf()).toEqual(['c1:Nav v2']);
        await new Promise((r) => setTimeout(r, 2));
        await w.send('PUT', `/api/${item}s/B/components/c1`, nav('Nav in B'));
        await w.send('PUT', `/api/${item}s/A/tabs/t1`, {
          id: 't1',
          name: 'Board',
          elements: [instance('i1')],
        });
        await drain(w, 'A');
        expect(mainsOf()).toEqual(['c1:Nav in B']);
        // A body that no longer uses it drops its ref.
        await new Promise((r) => setTimeout(r, 2));
        await w.send('PUT', `/api/${item}s/A/tabs/t1`, {
          id: 't1',
          name: 'Board',
          elements: [box('a', 'Plain')],
        });
        await drain(w, 'A');
        expect(b.db.prepare('SELECT tab_id FROM component_refs').all()).toEqual([]);
      });
    }

    if (media) {
      it('grants the holder taking it in the images its sender may serve, and no others', async () => {
        const w = world();
        const media = mediaWithIndex(w.env);
        mediaImages(media, await mediaOwner('guest_owner'), ['img-1']);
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
          { id: 't1', name: 'Board', elements: [picture('p1', 'img-1'), picture('p3', 'img-3')] },
        ]);
        await create(w, 'B', [{ id: 'tb', name: 'Own', elements: [] }]);
        expect((await link(w, 'B', 't1', 'A')).status).toBe(200);
        const b = w.items.get('B')!;
        expect(b.db.prepare('SELECT image_id FROM image_grants').all()).toEqual([
          { image_id: 'img-1' },
        ]);
        expect(await b.room.servesImage('B', 'img-1', 't1')).toBe(true);
        expect(await b.room.servesImage('B', 'img-3', 't1')).toBe(false);
      });
    }

    it('drops a holder that no longer has the tab when it says so', async () => {
      const w = await two();
      await link(w, 'B', 't1', 'A');
      w.items.get('B')!.db.prepare("DELETE FROM tabs WHERE id = 't1'").run();
      await save(w, 'A', 'Edited in A');
      await drain(w, 'A');
      expect(holders(w, 'A')).toEqual([]);
      expect(count(w.items.get('A')!.db, 'share_outbox')).toBe(0);
    });

    if (sharedBy === 'owner') {
      it(`is only for the owner of both ${item}s, and a tab the other one holds`, async () => {
        const w = await two();
        expect((await link(w, 'B', 't1', 'A', 'stranger')).status).toBe(403);
        await w.send(
          'POST',
          `/api/${item}s`,
          { id: 'S', name: 'S', tabs: [{ id: 's1', name: 'S', elements: [] }] },
          as('stranger'),
        );
        expect((await link(w, 'B', 's1', 'S')).status).toBe(403);
        expect((await link(w, 'B', 'nope', 'A')).status).toBe(404);
        expect((await link(w, 'B', 't1', 'missing')).status).toBe(404);
        expect((await w.send('POST', `/api/${item}s/B/tabs/t1/link`, {})).status).toBe(400);
        expect((await link(w, 'A', 't1', 'A')).status).toBe(400);
        expect(count(w.items.get('B')!.db, 'tabs')).toBe(1);
      });
    }

    if (sharedBy === 'editors') {
      it(`refuses a tab the caller cannot edit, or into a ${store} they cannot edit`, async () => {
        const w = await two();
        // A stranger edits neither.
        expect((await link(w, 'B', 't1', 'A', 'stranger')).status).toBe(403);
        // A person per case: the index's grants are remembered per person and item.
        index.levelOf = (id, person) => {
          if (person === 'viewsSource') return id === 'B' ? 'edit' : 'view';
          if (person === 'viewsTarget') return id === 'A' ? 'edit' : 'view';
          if (person === 'teammate' || person === 'viaLink') return 'edit';
          return index.ownerOf(id) === person ? 'edit' : null;
        };
        // Edits the target but only views the source.
        expect((await link(w, 'B', 't1', 'A', 'viewsSource')).status).toBe(403);
        // Edits the source but only views the target.
        expect((await link(w, 'B', 't1', 'A', 'viewsTarget')).status).toBe(403);
        // Edits both through a share link (the request names a link's code): not as their own.
        const viaLink = await w.send(
          'POST',
          `/api/${item}s/B/tabs/t1/link`,
          { from: 'A' },
          { ...as('viaLink'), 'X-Share-Code': 'code' },
        );
        expect(viaLink.status).toBe(403);
        expect(holders(w, 'A')).toEqual([]);
        // Edits both as their own: a teammate, say.
        expect((await link(w, 'B', 't1', 'A', 'teammate')).status).toBe(200);
        expect((await link(w, 'B', 'nope', 'A')).status).toBe(404);
        expect((await link(w, 'B', 't1', 'missing')).status).toBe(404);
        expect((await w.send('POST', `/api/${item}s/B/tabs/t1/link`, {})).status).toBe(400);
        expect((await link(w, 'A', 't1', 'A')).status).toBe(400);
      });

      it(`answers the shared-tabs count only to those who may delete the ${store}`, async () => {
        const w = await two();
        expect(
          (await w.send('GET', `/api/${item}s/A/shared-tabs`, undefined, as('stranger'))).status,
        ).toBe(403);
      });
    }
  });

  describe('shared tab speed', () => {
    it(`sends an edit of a 1 MB tab held by ${MAX_TAB_HOLDERS} ${store}s within budget, and refuses one more`, async () => {
      const w = world();
      await create(w, 'A');
      for (let i = 0; i < MAX_TAB_HOLDERS; i++) {
        await create(w, `S${i}`, [{ id: `own${i}`, name: 'Own', elements: [] }]);
        const res = await w.send('POST', `/api/${item}s/S${i}/tabs/t1/link`, { from: 'A' });
        expect(res.status).toBe(i < MAX_TAB_HOLDERS - 1 ? 200 : 409);
      }
      const a = w.items.get('A')!;
      while (count(a.db, 'share_outbox') > 0) await a.room.drain();
      const elements = Array.from({ length: 2_500 }, (_, i) => box(`e${i}`, 'x'.repeat(320)));
      await new Promise((r) => setTimeout(r, 2));
      let status = 0;
      const saveMs = await cpuMsOfAsync(async () => {
        status = (
          await w.send('PUT', `/api/${item}s/A/tabs/t1`, { id: 't1', name: 'Board', elements })
        ).status;
      });
      expect(status).toBe(200);
      const fanOutMs = await cpuMsOfAsync(() => a.room.drain());
      // Opening an item holding shared tabs reads its own copies: no call to any other holder.
      const holder = w.items.get(`S${MAX_TAB_HOLDERS - 2}`)!;
      let openStatus = 0;
      const openMs = await cpuMsOfAsync(async () => {
        const res = await w.send('GET', `/api/${item}s/S${MAX_TAB_HOLDERS - 2}/tabs/t1`);
        openStatus = res.status;
        await res.text();
      });
      expect(openStatus).toBe(200);
      console.info(`[perf] 1 MB tab held by ${store}s`, {
        holders: MAX_TAB_HOLDERS - 1,
        saveMs,
        fanOutMs,
        openMs,
      });
      expect(
        holder.db.prepare("SELECT element_count FROM tabs WHERE id = 't1'").get()!.element_count,
      ).toBe(2_500);
      expect(saveMs).toBeLessThan(cpuBudgetMs(200));
      expect(fanOutMs).toBeLessThan(cpuBudgetMs(2_000));
      expect(openMs).toBeLessThan(cpuBudgetMs(100));
    });
  });
}
