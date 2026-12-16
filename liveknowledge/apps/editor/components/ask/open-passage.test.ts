import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { goToBlock } from '@/lib/knowledge/go-to-block';
import { chromeValue } from './test-chrome';
import { ADDED_PAGE_WAIT_MS, openAddedPage } from './open-passage';

vi.mock('@/lib/knowledge/go-to-block', () => ({ goToBlock: vi.fn() }));

// Work Tracker 1884: Write Page opened nothing, its page not yet in the store (which holds the last render's value).
describe('opening a page just added', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.mocked(goToBlock).mockClear();
  });
  const page = { id: 'new', name: 'New', elements: [] };

  it('opens it once a render puts it in the store, and at once when it is there', () => {
    const store = createEditorChromeStore(chromeValue());
    openAddedPage(store, 'new');
    expect(goToBlock).not.toHaveBeenCalled();
    store.set({ ...store.get(), tabs: [...store.get().tabs, page] });
    expect(vi.mocked(goToBlock).mock.calls.map((c) => c[1])).toEqual(['new']);
    // Heard once: a later render opens it no more.
    store.set({ ...store.get() });
    expect(goToBlock).toHaveBeenCalledTimes(1);
    openAddedPage(store, 'new');
    expect(goToBlock).toHaveBeenCalledTimes(2);
  });

  it('stops waiting for a page that never comes', () => {
    vi.useFakeTimers();
    const store = createEditorChromeStore(chromeValue());
    openAddedPage(store, 'new');
    vi.advanceTimersByTime(ADDED_PAGE_WAIT_MS);
    store.set({ ...store.get(), tabs: [...store.get().tabs, page] });
    expect(goToBlock).not.toHaveBeenCalled();
  });
});
