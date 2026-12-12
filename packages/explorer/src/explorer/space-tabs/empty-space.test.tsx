// @vitest-environment jsdom
// A space with no files has no Dashboard tab and opens on Files (liveworkspace/docs/specs/004-index/one-explorer.md "A
// space's tabs", Work Tracker 1756): a new team and an empty My Work land on Files, with its make-something empty
// state, however their Dashboard was reached; a first file brings the tab back with no reload; the tab row holds still
// while it is unknown; and whether a space holds files comes from reads the page already makes.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Folder } from '@liveworkspace/index-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex, makeItem, type FakeIndex } from '../../test/fakeClient';
import type { ExplorerView } from '../../views';
import { Explorer } from '../Explorer';
import { teamChanges } from '../../data/teamChanges';

const TEAM = { id: 't1', name: 'Design' };

function page(view: ExplorerView, index: FakeIndex) {
  const onNavigate = vi.fn();
  const props = {
    app: 'liveplanner' as const,
    client: index.client,
    onNavigate,
    itemHref: (i: { id: string }) => `/p/${i.id}`,
    onCreate: vi.fn(),
    viewerId: 'user_me',
    heroHidden: true,
    teams: [TEAM],
  };
  const out = render(<Explorer {...props} view={view} />);
  return {
    onNavigate,
    redraw: (next: ExplorerView) => out.rerender(<Explorer {...props} view={next} />),
  };
}

const dashboardTab = () => document.querySelector<HTMLElement>('[data-space-tab="dashboard"]');
const tablist = () => document.querySelector<HTMLElement>('[data-space-tabs]');
const binned = (n: number, extra: Parameters<typeof makeItem>[1] = {}) =>
  makeItem(n, { title: `Binned ${n}`, trashedAt: Date.now() - 1000, ...extra });
const folder = (id: string, teamId: string | null = null): Folder =>
  ({ id, name: `Folder ${id}`, parentId: null, teamId, createdAt: 1, updatedAt: 1 }) as Folder;

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  teamChanges.reset();
});

describe('a space with no files (Work Tracker 1756)', () => {
  it('opens an empty My Work on Files, with New, and no Dashboard tab', async () => {
    const index = createFakeIndex({});
    const { onNavigate } = page({ kind: 'dashboard' }, index);
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith({ kind: 'all' }, '/explorer/all', { replace: true }),
    );
    // Files is drawn at once in the Dashboard's place, its empty state offering New.
    expect(await screen.findByRole('tab', { name: /^Files/, selected: true })).toBeTruthy();
    await waitFor(() => expect(document.querySelector('[data-empty-state]')).not.toBeNull());
    expect(dashboardTab()?.hidden).toBe(true);
    expect(screen.queryByRole('tab', { name: 'Dashboard' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Recently Changed' })).toBeNull();
  });

  it('opens a new team on Files, a link straight to its Dashboard included', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    const { onNavigate } = page({ kind: 'team', id: 't1' }, index);
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith(
        { kind: 'team', id: 't1', tab: 'files' },
        '/explorer/team?id=t1&tab=files',
        { replace: true },
      ),
    );
    expect(await screen.findByRole('tab', { name: /^Files/, selected: true })).toBeTruthy();
    expect(dashboardTab()?.hidden).toBe(true);
  });

  it('opens a space with files on its Dashboard, its tab first', async () => {
    const index = createFakeIndex({ items: [makeItem(1, { teamId: 't1' })] });
    const { onNavigate } = page({ kind: 'team', id: 't1' }, index);
    expect(await screen.findByRole('region', { name: 'Recently Changed' })).toBeTruthy();
    const tabs = screen.getAllByRole('tab').filter((t) => !t.closest('[inert]'));
    expect(tabs[0]?.getAttribute('data-space-tab')).toBe('dashboard');
    expect(tabs[0]?.getAttribute('aria-selected')).toBe('true');
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('holds the tab row unseen while it is unknown, never drawing a Dashboard tab and taking it away', async () => {
    const index = createFakeIndex({});
    index.hold.add('spaceDash');
    const { onNavigate } = page({ kind: 'dashboard' }, index);
    await waitFor(() => expect(tablist()).not.toBeNull());
    // Laid out, so nothing moves when it is drawn, but none of its tabs shown.
    expect(tablist()?.hasAttribute('data-tabs-pending')).toBe(true);
    expect(tablist()?.getAttribute('aria-busy')).toBe('true');
    expect(tablist()?.className).toContain('[&>*]:invisible');
    act(() => index.release());
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith({ kind: 'all' }, '/explorer/all', { replace: true }),
    );
    await waitFor(() => expect(tablist()?.hasAttribute('data-tabs-pending')).toBe(false));
    expect(dashboardTab()?.hidden).toBe(true);
  });

  it('draws the waiting row once its answer lands, fading in where motion is welcome', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    index.hold.add('spaceDash');
    page({ kind: 'dashboard' }, index);
    await waitFor(() => expect(tablist()?.hasAttribute('data-tabs-pending')).toBe(true));
    act(() => index.release());
    await waitFor(() => expect(tablist()?.hasAttribute('data-tabs-pending')).toBe(false));
    expect(tablist()?.className).toContain('motion-safe:[&>*]:animate-fade-in');
    expect(screen.getByRole('tab', { name: 'Dashboard', selected: true })).toBeTruthy();
  });

  it('draws the row at once, with no fade, where the page already knows', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    const { redraw } = page({ kind: 'dashboard' }, index);
    await screen.findByRole('region', { name: 'Recently Changed' });
    redraw({ kind: 'all' });
    redraw({ kind: 'dashboard' });
    expect(tablist()?.hasAttribute('data-tabs-pending')).toBe(false);
    expect(tablist()?.className).not.toContain('animate-fade-in');
  });

  it('shows the Dashboard tab, with its own error, when the Dashboard’s read fails', async () => {
    // A file at the root: the Files count's read, after the failed answer, says the space holds files.
    const index = createFakeIndex({ items: [makeItem(1)] });
    index.fail.set('spaceDash', new Error('down') as never);
    const { onNavigate } = page({ kind: 'dashboard' }, index);
    expect(await screen.findByText('Couldn’t load this dashboard.')).toBeTruthy();
    expect(await screen.findByRole('tab', { name: 'Dashboard', selected: true })).toBeTruthy();
    expect(tablist()?.hasAttribute('data-tabs-pending')).toBe(false);
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('lands on Files after a failed answer once the root says the space holds nothing', async () => {
    const index = createFakeIndex({});
    index.fail.set('spaceDash', new Error('down') as never);
    const { onNavigate } = page({ kind: 'dashboard' }, index);
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith({ kind: 'all' }, '/explorer/all', { replace: true }),
    );
  });

  it('brings the Dashboard tab back with a first file, no reload, and the space opens on it from then on', async () => {
    const index = createFakeIndex({ items: [binned(1)] });
    const { onNavigate, redraw } = page({ kind: 'trash' }, index);
    expect(await screen.findByRole('tab', { name: 'Trash', selected: true })).toBeTruthy();
    // Asked once for the page, Trash's own list being the Trash tab's count.
    await waitFor(() => expect(index.count('spaceDash')).toBe(1));
    await waitFor(() => expect(dashboardTab()?.hidden).toBe(true));
    fireEvent.click(await screen.findByRole('button', { name: 'Restore Binned 1' }));
    // Its last item back in Files: the Trash tab goes, landing on the Dashboard, now shown.
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith({ kind: 'dashboard' }, '/explorer/dashboard', {
        replace: true,
      }),
    );
    redraw({ kind: 'dashboard' });
    expect(await screen.findByRole('tab', { name: 'Dashboard', selected: true })).toBeTruthy();
  });

  it('shows the Dashboard tab as soon as Files lists a first file', async () => {
    const items: ReturnType<typeof makeItem>[] = [];
    const index = createFakeIndex({ items });
    const { redraw } = page({ kind: 'all' }, index);
    await waitFor(() => expect(document.querySelector('[data-empty-state]')).not.toBeNull());
    await waitFor(() => expect(dashboardTab()?.hidden).toBe(true));
    // Made elsewhere (another browser tab); Files reads it on its next visit, with no reload of the page.
    items.push(makeItem(5, { title: 'Brief' }));
    redraw({ kind: 'recent' });
    redraw({ kind: 'all' });
    expect(await screen.findByText('Brief')).toBeTruthy();
    await waitFor(() => expect(dashboardTab()?.hidden).toBe(false));
    expect(screen.getByRole('tab', { name: 'Dashboard' })).toBeTruthy();
  });

  it('takes folders alone at the root as no word, and asks the Dashboard’s answer instead', async () => {
    const index = createFakeIndex({ folders: [folder('f1')] });
    const { onNavigate } = page({ kind: 'all' }, index);
    expect(await screen.findByText('Folder f1')).toBeTruthy();
    await waitFor(() => expect(index.count('spaceDash')).toBe(1));
    // Its answer counts no live item: no Dashboard, and Files stays where it is.
    await waitFor(() => expect(dashboardTab()?.hidden).toBe(true));
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('shows the Dashboard tab where its answer fails and the root says nothing (folders alone)', async () => {
    const index = createFakeIndex({ folders: [folder('f1')] });
    index.fail.set('spaceDash', new Error('down') as never);
    page({ kind: 'all' }, index);
    expect(await screen.findByText('Folder f1')).toBeTruthy();
    await waitFor(() => expect(dashboardTab()?.hidden).toBe(false));
    expect(tablist()?.hasAttribute('data-tabs-pending')).toBe(false);
  });

  it('hears it from the Files count’s own read on another tab, before the Dashboard answers', async () => {
    const index = createFakeIndex({ items: [binned(1, { teamId: 't1' })] });
    index.hold.add('spaceDash');
    page({ kind: 'trash', team: 't1' }, index);
    await waitFor(() => expect(index.count('listItems')).toBe(1));
    // The root, read whole, lists nothing: no Dashboard tab, while the Dashboard's answer is still out.
    await waitFor(() => expect(dashboardTab()?.hidden).toBe(true));
    expect(tablist()?.hasAttribute('data-tabs-pending')).toBe(false);
  });

  it('counts nothing in the Trash as a file', async () => {
    const index = createFakeIndex({ items: [binned(1, { teamId: 't1' })] });
    const { onNavigate } = page({ kind: 'team', id: 't1' }, index);
    await waitFor(() =>
      expect(onNavigate).toHaveBeenCalledWith(
        { kind: 'team', id: 't1', tab: 'files' },
        '/explorer/team?id=t1&tab=files',
        { replace: true },
      ),
    );
  });
});
