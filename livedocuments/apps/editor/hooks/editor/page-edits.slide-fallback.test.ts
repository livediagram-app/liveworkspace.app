import { describe, expect, it, vi } from 'vitest';
import { pagesOf, type Tab } from '@livedocuments/document';
import { pageEdits } from './page-edits';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
// The layout builders failing to load (a chunk gone after a release, the network down).
vi.mock('./new-slide-layout', async (actual) => ({
  ...(await actual<typeof import('./new-slide-layout')>()),
  newSlideLayoutFor: () => Promise.reject(new Error('chunk failed')),
  withNewSlideLayout: (t: Tab) => t,
}));

// docs/specs/007-editor/pages-mode.md "A new slide's layout": should the builders fail to load, the slide is still
// added, empty, so the press is never lost.
describe('Add Slide when the layouts cannot load', () => {
  it('still adds the slide, empty, and goes to it', async () => {
    const tab = {
      id: 't',
      name: 'T',
      elements: [],
      pages: [{ id: 's1', orientation: 'landscape', size: 'slide', kind: 'slide' }],
    } as unknown as Tab;
    let tabs = [tab];
    const onGoTo = vi.fn();
    const commitTabs = vi.fn((map: (ts: Tab[]) => Tab[]) => {
      tabs = map(tabs);
    });
    pageEdits({
      tabId: 't',
      tab,
      current: pagesOf(tab),
      elements: [],
      commitTabs,
      onGoTo,
      onLayoutPlaced: vi.fn(),
    }).addPageLike!('s1');
    await vi.waitFor(() => expect(commitTabs).toHaveBeenCalledTimes(1));
    const pages = pagesOf(tabs[0]);
    expect(pages).toHaveLength(2);
    expect(pages[1]).toMatchObject({ kind: 'slide' });
    expect(pages[1]!.layout).toBeUndefined();
    expect(onGoTo).toHaveBeenLastCalledWith(pages[1]!.id);
  });
});
