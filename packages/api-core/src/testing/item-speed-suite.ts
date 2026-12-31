import { cpuBudgetMs, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';

import { describe, expect, it } from 'vitest';
import { count, type ItemStoreKit, type StoreMedia, type StoreRoom } from './item-store-kit';

// How fast an item saves, reads and pushes.
export function describeItemSpeed(
  kit: ItemStoreKit<StoreRoom>,
  f: {
    /** Null where the product's store keeps no picture grants of its own. */
    media: StoreMedia | null;
    /** How many drains push a 200-tab item, and the most calls one makes. */
    drains: { pushes: number; atMost: number };
  },
): void {
  const { item, store, indexCalls, box, world, create } = kit;
  const { media, drains } = f;
  const mediaWithIndex = (env: object) => kit.mediaWithIndex(media!, env);
  const mediaImages: StoreMedia['images'] = (...args) => media!.images(...args);
  const mediaOwner = (person: string) => media!.owner(person);

  // Performance (docs/specs/015-api/api.md "Storage"): a save is one call and one transaction whatever its size, a
  // read one call however many tabs. CPU budgets, as the other speed tests (cpu-time.js).
  describe('speed', () => {
    it('saves and reads a 1 MB tab within budget', async () => {
      const w = world();
      await create(w, 'A');
      const elements = Array.from({ length: 2_500 }, (_, i) => box(`e${i}`, 'x'.repeat(320)));
      const body = { id: 't1', name: 'Board', elements };
      expect(JSON.stringify(body).length).toBeGreaterThan(1_000_000);
      let status = 0;
      const saveMs = await cpuMsOfAsync(async () => {
        status = (await w.send('PUT', `/api/${item}s/A/tabs/t1`, body)).status;
      });
      expect(status).toBe(200);
      const readMs = await cpuMsOfAsync(async () => {
        const res = await w.send('GET', `/api/${item}s/A/tabs/t1`);
        status = res.status;
        await res.text();
      });
      expect(status).toBe(200);
      const drainMs = await cpuMsOfAsync(() => w.items.get('A')!.room.drain());
      console.info('[perf] 1 MB tab', { saveMs, readMs, drainMs });
      expect(saveMs).toBeLessThan(cpuBudgetMs(200));
      expect(readMs).toBeLessThan(cpuBudgetMs(100));
      expect(drainMs).toBeLessThan(cpuBudgetMs(200));
    });

    if (media) {
      it('saves a tab placing 500 images and pushes the set within budget', async () => {
        const w = world();
        const media = mediaWithIndex(w.env);
        mediaImages(
          media,
          await mediaOwner('guest_owner'),
          Array.from({ length: 500 }, (_, i) => `img-${i}`),
        );
        await create(w, 'A');
        const picture = (i: number) => ({
          id: `p${i}`,
          type: 'image',
          x: i,
          y: 0,
          width: 10,
          height: 10,
          imageId: `img-${i}`,
        });
        const body = {
          id: 't1',
          name: 'Board',
          elements: Array.from({ length: 500 }, (_, i) => picture(i)),
        };
        let status = 0;
        const saveMs = await cpuMsOfAsync(async () => {
          status = (await w.send('PUT', `/api/${item}s/A/tabs/t1`, body)).status;
        });
        expect(status).toBe(200);
        const drainMs = await cpuMsOfAsync(() => w.items.get('A')!.room.drain());
        expect(count(media.sql, 'refs')).toBe(500);
        // A save that keeps the set writes no reference and owes the media service no push.
        const again = {
          ...body,
          elements: body.elements.map((e) => ({ ...e, x: (e as { x: number }).x + 1 })),
        };
        const resaveMs = await cpuMsOfAsync(async () => {
          status = (await w.send('PUT', `/api/${item}s/A/tabs/t1`, again)).status;
        });
        expect(status).toBe(200);
        expect(
          w.items
            .get('A')!
            .db.prepare("SELECT COUNT(*) AS n FROM outbox WHERE kind = 'images'")
            .get()!.n,
        ).toBe(0);
        console.info('[perf] 500-image tab', { saveMs, drainMs, resaveMs });
        expect(saveMs).toBeLessThan(cpuBudgetMs(100));
        // The drain writes 500 references to the media service: 57 to 72 ms on a laptop, so it gets the 200 ms the
        // other drains here have (100 missed CI under coverage at 332 ms).
        expect(drainMs).toBeLessThan(cpuBudgetMs(200));
        expect(resaveMs).toBeLessThan(cpuBudgetMs(100));
      });
    }

    it(`reads a 200-tab ${store} in one call within budget`, async () => {
      const w = world({ INDEX_KEY: 'index-key' });
      const tabs = Array.from({ length: 200 }, (_, i) => ({
        id: `t${i}`,
        name: `Tab ${i}`,
        elements: Array.from({ length: 20 }, (_, j) => box(`e${i}-${j}`)),
      }));
      await create(w, 'A', tabs);
      w.calls.length = 0;
      let status = 0;
      let listed = 0;
      const readMs = await cpuMsOfAsync(async () => {
        const res = await w.send('GET', `/api/${item}s/A`);
        status = res.status;
        listed = (await res.json<Record<string, { tabs: unknown[] }>>())[item]!.tabs.length;
      });
      expect(status).toBe(200);
      expect(listed).toBe(200);
      expect(w.calls).toEqual(['route']);
      // The push to the index goes DRAIN_TABS tabs a drain, so each drain's requests are bounded whatever the
      // item's size.
      const held = w.items.get('A')!;
      const sizes: number[] = [];
      const drainMs = await cpuMsOfAsync(async () => {
        while (count(held.db, 'outbox') > 0) {
          indexCalls.length = 0;
          await held.room.drain();
          sizes.push(indexCalls.length);
        }
      });
      console.info(`[perf] 200-tab ${store}`, { readMs, drainMs, requestsPerDrain: sizes });
      expect(sizes).toHaveLength(drains.pushes);
      // DRAIN_TABS tabs, the summary and who edited.
      expect(Math.max(...sizes)).toBeLessThanOrEqual(drains.atMost);
      expect(readMs).toBeLessThan(cpuBudgetMs(50));
      expect(drainMs).toBeLessThan(cpuBudgetMs(200));
    });
  });
}
