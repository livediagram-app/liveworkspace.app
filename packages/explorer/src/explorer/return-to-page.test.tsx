// The Explorer left open while work is made and synced in an app's own tab (one-explorer.md "Coming back to the
// page"). A guest's synced diagram left Offline, whose list is read again on a return, and showed in none of the lists,
// which were not: it looked lost until a reload.
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexError } from '@liveworkspace/index-client';
import { comeBackToPage, leaveReturnClock } from '../data/return-to-tab-testing';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import type { ThisBrowserItem } from '../this-browser';
import type { WelcomeManifest } from '../welcome/types';
import { Explorer } from './Explorer';
import type { ThisBrowserHost } from './ThisBrowser';

const MANIFEST: WelcomeManifest = {
  name: 'livediagram',
  pillFree: 'Free',
  blanks: [{ id: 'blank', name: 'Blank Canvas', href: 'https://ld/new', svg: '<svg/>' }],
  popular: [],
  fan: [],
  startBlankHref: 'https://ld/new',
  allTemplatesHref: 'https://ld/new',
  searchHref: (q) => `https://ld/new?q=${q}`,
};
const WELCOME = { manifest: MANIFEST, signedIn: false };

const GUEST = 'guest_me';
const synced = () =>
  makeItem(1, {
    ownerId: GUEST,
    app: 'livediagram',
    kind: 'canvas',
    title: 'My Diagram',
    lastOpenedAt: Date.now(),
  });
const offline: ThisBrowserItem = {
  id: 'item-1',
  title: 'My Diagram',
  createdAt: 1,
  updatedAt: 2,
  lastOpenedAt: null,
  trashedAt: null,
};
// liveworkspace.app's Offline: the pointers the apps sent.
const pointers = (items: ThisBrowserItem[]): ThisBrowserHost => ({
  items,
  itemHref: (i) => `/open/${i.id}`,
  elsewhere: true,
  appOf: () => 'livediagram',
});

function explorer(
  index: ReturnType<typeof createFakeIndex>,
  view: ExplorerView,
  thisBrowser: ThisBrowserHost | null = null,
) {
  return (
    <Explorer
      app="livediagram"
      client={index.client}
      view={view}
      onNavigate={vi.fn()}
      itemHref={(item) => `/open/${item.id}`}
      onCreate={vi.fn()}
      viewerId={GUEST}
      signedIn={false}
      welcome={WELCOME}
      thisBrowser={thisBrowser}
    />
  );
}

const HOME: ExplorerView = { kind: 'home' };

describe('coming back to the Explorer', () => {
  // The dashboard's panels are chunks of their own: cold, the first test to draw them waits on their transforms,
  // which on a busy runner is longer than a find waits.
  beforeAll(
    () =>
      Promise.all([
        import('./home/ContinuePanel'),
        import('./home/PinnedPanel'),
        import('./home/RecentWidget'),
        import('./home/InboxWidget'),
        import('./home/LiveNowWidget'),
        import('./home/MostUsedWidget'),
        import('./home/WidgetEditBar'),
      ]),
    60_000,
  );
  beforeEach(() => localStorage.clear());
  afterEach(leaveReturnClock);

  it('shows a new guest’s first synced item on Home, in place of the welcome', async () => {
    const index = createFakeIndex();
    render(explorer(index, HOME));
    expect(await screen.findByRole('heading', { name: 'Start Blank' })).toBeTruthy();
    index.items.push(synced());
    act(comeBackToPage);
    // The welcome gives way to a dashboard drawn from nothing, its reads and panels landing in turn.
    const found = await screen.findAllByText('My Diagram', {}, { timeout: 5_000 });
    expect(found.length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: 'Start Blank' })).toBeNull();
  });

  it('keeps an item that was Offline on Home once it is synced', async () => {
    const index = createFakeIndex();
    const { rerender } = render(explorer(index, HOME, pointers([offline])));
    expect((await screen.findAllByText('My Diagram')).length).toBeGreaterThan(0);
    index.items.push(synced());
    act(comeBackToPage);
    rerender(explorer(index, HOME));
    expect((await screen.findAllByText('My Diagram')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: 'Start Blank' })).toBeNull();
  });

  it('shows it in My Work’s files', async () => {
    const index = createFakeIndex();
    render(explorer(index, { kind: 'all' }));
    await waitFor(() => expect(index.count('listItems')).toBeGreaterThan(0));
    index.items.push(synced());
    act(comeBackToPage);
    expect((await screen.findAllByText('My Diagram')).length).toBeGreaterThan(0);
  });

  it('counts it on the Files tab, on the Dashboard', async () => {
    const index = createFakeIndex({ items: [makeItem(2, { ownerId: GUEST, title: 'Kept' })] });
    render(explorer(index, { kind: 'dashboard' }));
    const files = await screen.findByRole('tab', { name: /Files/ });
    await waitFor(() => expect(files.textContent).toMatch(/Files\s*1$/));
    index.items.push(synced());
    act(comeBackToPage);
    // The old count stays until the new one lands: the badge never goes.
    expect(files.textContent).toMatch(/Files\s*1$/);
    await waitFor(() => expect(files.textContent).toMatch(/Files\s*2$/));
  });

  it('keeps the Files tab’s count when the read on a return fails', async () => {
    const index = createFakeIndex({ items: [makeItem(2, { ownerId: GUEST, title: 'Kept' })] });
    render(explorer(index, { kind: 'dashboard' }));
    const files = await screen.findByRole('tab', { name: /Files/ });
    await waitFor(() => expect(files.textContent).toMatch(/Files\s*1$/));
    const before = index.count('listItems');
    index.fail.set('listItems', new IndexError(503, 'unavailable'));
    act(comeBackToPage);
    await waitFor(() => expect(index.count('listItems')).toBeGreaterThan(before));
    await act(async () => {});
    expect(files.textContent).toMatch(/Files\s*1$/);
  });

  it('asks the index once for Home, however many parts of it want the answer', async () => {
    const index = createFakeIndex({ items: [synced()] });
    render(explorer(index, HOME));
    await screen.findAllByText('My Diagram');
    const before = index.count('listItems');
    act(comeBackToPage);
    await waitFor(() => expect(index.count('listItems')).toBe(before + 1));
    await act(async () => {});
    expect(index.count('listItems')).toBe(before + 1);
  });

  it('keeps the welcome when the read on a return fails', async () => {
    const index = createFakeIndex();
    render(explorer(index, HOME));
    await screen.findByRole('heading', { name: 'Start Blank' });
    const before = index.count('listItems');
    index.fail.set('listItems', new IndexError(503, 'unavailable'));
    act(comeBackToPage);
    await waitFor(() => expect(index.count('listItems')).toBeGreaterThan(before));
    await act(async () => {});
    expect(screen.getByRole('heading', { name: 'Start Blank' })).toBeTruthy();
  });
});
