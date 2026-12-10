// @vitest-environment jsdom
// Keeping each Offline plan's preview (docs/specs/013-workspace/explorer-home.md "Previews"): drawn after a write has
// settled, once per page load for a missing or stale one, kept empty when there is nothing to show, and dropped when
// the plan leaves this browser.
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __resetThisBrowserPreviews,
  putThisBrowserPreview,
  readThisBrowserPreview,
} from '@liveworkspace/explorer/this-browser-previews';
import type { Element } from '@liveplanner/project';
import { __setOfflineBackend, offlineCreateProject, offlineDeleteProject } from './offline-store';
import {
  SETTLE_MS,
  __resetPreviewKeeper,
  backfillPreviews,
  drawOfflinePreview,
  forgetPreview,
  schedulePreview,
} from './offline-preview-keeper';
import { memBackend, testRecord, testTab } from './offline-test-utils';

const box: Element = {
  id: 'b',
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 120,
  height: 60,
  label: 'Checkout',
} as never;

const drawn = (id: string) =>
  vi.waitFor(
    async () => {
      const kept = await readThisBrowserPreview('liveplanner', id);
      if (!kept) throw new Error('not drawn yet');
      return kept;
    },
    { timeout: 4000 },
  );

let backend: ReturnType<typeof memBackend>;

beforeEach(() => {
  __resetThisBrowserPreviews();
  __resetPreviewKeeper();
  vi.stubGlobal('indexedDB', new IDBFactory());
  backend = memBackend();
  __setOfflineBackend(backend);
});

afterEach(() => {
  vi.useRealTimers();
  __resetPreviewKeeper();
  __resetThisBrowserPreviews();
  __setOfflineBackend(null);
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('an Offline plan’s kept preview', () => {
  it('is drawn from the stored plan on request', async () => {
    await backend.put(testRecord({ id: 'p', tabs: [testTab('t1', { elements: [box] })] }));
    expect((await drawOfflinePreview('p'))?.light).toContain('Checkout');
    expect(await drawOfflinePreview('gone')).toBeNull();
  });

  it('is drawn once a write has settled, at the plan’s version', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await backend.put(
      testRecord({ id: 'p', savedAt: 42, tabs: [testTab('t1', { elements: [box] })] }),
    );
    schedulePreview('p');
    schedulePreview('p');
    await vi.advanceTimersByTimeAsync(SETTLE_MS - 10);
    expect(await readThisBrowserPreview('liveplanner', 'p')).toBeNull();
    await vi.advanceTimersByTimeAsync(20);
    // Then its idle moment (a short wait where there is no requestIdleCallback).
    await vi.advanceTimersByTimeAsync(100);
    vi.useRealTimers();
    const kept = await drawn('p');
    expect(kept.version).toBe(42);
    expect(kept.light).toContain('Checkout');
  });

  it('follows the offline store’s writes, and leaves with the plan', async () => {
    await offlineCreateProject(
      { id: 'made', name: 'Made', tabs: [testTab('t1', { elements: [box] })] },
      7,
    );
    const kept = await drawn('made');
    expect(kept.version).toBe(7);
    await offlineDeleteProject('made');
    await vi.waitFor(async () =>
      expect(await readThisBrowserPreview('liveplanner', 'made')).toBeNull(),
    );
  }, 10_000);

  it('keeps "nothing to show" for a plan with nothing drawn', async () => {
    await backend.put(testRecord({ id: 'empty', savedAt: 9 }));
    await backfillPreviews([{ id: 'empty', savedAt: 9 }]);
    expect(await drawn('empty')).toEqual({ version: 9, light: '', dark: '' });
  });

  it('draws, on a page load, only the missing and stale, and drops the gone', async () => {
    await backend.put(
      testRecord({ id: 'fresh', savedAt: 5, tabs: [testTab('t1', { elements: [box] })] }),
    );
    await backend.put(
      testRecord({ id: 'stale', savedAt: 9, tabs: [testTab('t1', { elements: [box] })] }),
    );
    await putThisBrowserPreview('liveplanner', 'fresh', {
      version: 5,
      light: 'keep',
      dark: 'keep',
    });
    await putThisBrowserPreview('liveplanner', 'stale', { version: 3, light: 'old', dark: 'old' });
    await putThisBrowserPreview('liveplanner', 'gone', { version: 1, light: 'x', dark: 'x' });
    await backfillPreviews([
      { id: 'fresh', savedAt: 5 },
      { id: 'stale', savedAt: 9 },
    ]);
    await vi.waitFor(
      async () => expect((await readThisBrowserPreview('liveplanner', 'stale'))?.version).toBe(9),
      { timeout: 4000 },
    );
    expect((await readThisBrowserPreview('liveplanner', 'fresh'))?.light).toBe('keep');
    expect(await readThisBrowserPreview('liveplanner', 'gone')).toBeNull();
  });

  it('forgets a pending drawing when the plan leaves', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await backend.put(testRecord({ id: 'p', tabs: [testTab('t1', { elements: [box] })] }));
    schedulePreview('p');
    forgetPreview('p');
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 2);
    vi.useRealTimers();
    await new Promise((r) => setTimeout(r, 50));
    expect(await readThisBrowserPreview('liveplanner', 'p')).toBeNull();
  });

  it('says so and keeps going when a drawing fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await backend.put(testRecord({ id: 'bad', tabs: [{ id: 't1' } as never] }));
    await backend.put(
      testRecord({ id: 'ok', savedAt: 3, tabs: [testTab('t1', { elements: [box] })] }),
    );
    vi.spyOn(backend, 'get').mockImplementation(async (id) => {
      if (id === 'bad') throw new Error('unreadable');
      return (await backend.all()).find((r) => r.id === id);
    });
    await backfillPreviews([
      { id: 'bad', savedAt: 1 },
      { id: 'ok', savedAt: 3 },
    ]);
    expect((await drawn('ok')).version).toBe(3);
    expect(warn).toHaveBeenCalled();
  });
});
