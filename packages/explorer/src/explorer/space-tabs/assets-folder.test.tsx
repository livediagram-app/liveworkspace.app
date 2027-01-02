// @vitest-environment jsdom
// A space's Assets tab is a folder of tabs, as the editors' footer tab folders are (liveworkspace/docs/specs/004-index/
// one-explorer.md "A space's tabs", Work Tracker 1717): folded on any other tab, opening at Images with its kinds beside
// its chip in the same tablist, the open one selected; each kind its own old address; no switch above the pages.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeIndex } from '../../test/fakeClient';
import type { GalleryHost, SpaceLibraryHosts, WalkthroughsHost } from '../../library/types';
import type { ExplorerView } from '../../views';
import { Explorer } from '../Explorer';

const TEAM = { id: 't1', name: 'Design' };

const gallery = (): GalleryHost => ({
  list: vi.fn(async () => []),
  usage: vi.fn(async () => ({ uses: {}, unchecked: new Set<string>() })),
  imageBlob: vi.fn(async () => new Blob()),
  remove: vi.fn(async () => {}),
});
const walkthroughs = (): WalkthroughsHost => ({
  list: vi.fn(async () => []),
  media: vi.fn(async () => new Blob()),
  remove: vi.fn(async () => {}),
});
// The page lists nothing; the folder only needs the space to keep shapes.
const shapes = () => ({ list: vi.fn(async () => []) });

function page(view: ExplorerView, spaces: (team: string | null) => SpaceLibraryHosts) {
  const onNavigate = vi.fn();
  render(
    <Explorer
      app="livediagram"
      client={createFakeIndex({}).client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(i) => `/d/${i.id}`}
      onCreate={vi.fn()}
      heroHidden
      teams={[TEAM]}
      spaces={spaces}
    />,
  );
  return onNavigate;
}

const all = () => ({
  gallery: gallery(),
  walkthroughs: walkthroughs(),
  shapeLibraries: shapes() as never,
});
const chip = () => screen.getByRole('tab', { name: 'Assets' });
const kindTabs = () =>
  [...document.querySelectorAll<HTMLElement>('[data-asset-kind]')].map((k) => ({
    name: k.textContent,
    selected: k.getAttribute('aria-selected'),
    reachable: !k.closest('[inert]'),
  }));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('the Assets folder (Work Tracker 1717)', () => {
  it('opens at its kind with Images, Shapes and Walkthroughs beside it in the row, the open one selected', async () => {
    const onNavigate = page({ kind: 'shape-libraries', team: 't1' }, all);
    const tablist = await screen.findByRole('tablist', { name: 'Design' });
    expect(
      await within(tablist).findByRole('tab', { name: 'Shapes', selected: true }),
    ).toBeTruthy();
    expect(chip().getAttribute('aria-expanded')).toBe('true');
    expect(kindTabs()).toEqual([
      { name: 'Images', selected: 'false', reachable: true },
      { name: 'Shapes', selected: 'true', reachable: true },
      { name: 'Walkthroughs', selected: 'false', reachable: true },
    ]);
    // The page is named by its open kind's tab; the old switch is gone.
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe(
      'space-tab-assets-shape-libraries',
    );
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    // Choosing another kind moves the page to its own old address.
    fireEvent.click(within(tablist).getByRole('tab', { name: 'Walkthroughs' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'walkthroughs', team: 't1' },
      '/explorer/walkthroughs?team=t1',
    );
    // The arrow keys walk the chip and the open folder's kinds as every tab.
    fireEvent.keyDown(within(tablist).getByRole('tab', { name: 'Shapes' }), { key: 'ArrowLeft' });
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'gallery', team: 't1' },
      '/explorer/images?team=t1',
    );
    fireEvent.keyDown(within(tablist).getByRole('tab', { name: 'Shapes' }), { key: 'ArrowRight' });
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'walkthroughs', team: 't1' },
      '/explorer/walkthroughs?team=t1',
    );
  });

  // Owner, 2026-12-12: the chip only unfolds the folder, opening nothing until a kind is chosen; again, it folds.
  it('is folded on any other tab, its kinds out of reach; its chip unfolds it without leaving the page, and folds it', async () => {
    const onNavigate = page({ kind: 'team', id: 't1', tab: 'files' }, all);
    const tablist = await screen.findByRole('tablist', { name: 'Design' });
    await within(tablist).findByRole('tab', { name: 'Assets' });
    expect(chip().getAttribute('aria-expanded')).toBe('false');
    expect(kindTabs().every((k) => !k.reachable)).toBe(true);
    expect(
      document.querySelector('[data-row-folder="assets"]')?.hasAttribute('data-expanded'),
    ).toBe(false);
    fireEvent.click(chip());
    expect(onNavigate).not.toHaveBeenCalled();
    expect(chip().getAttribute('aria-expanded')).toBe('true');
    expect(kindTabs().every((k) => k.reachable)).toBe(true);
    // Choosing a kind opens its page.
    fireEvent.click(within(tablist).getByRole('tab', { name: 'Shapes' }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'shape-libraries', team: 't1' },
      '/explorer/shape-libraries?team=t1',
    );
    cleanup();
    page({ kind: 'team', id: 't1', tab: 'files' }, all);
    fireEvent.click(await screen.findByRole('tab', { name: 'Assets' }));
    fireEvent.click(chip());
    expect(chip().getAttribute('aria-expanded')).toBe('false');
  });

  it('shows only the kinds the space keeps', async () => {
    const onNavigate = page({ kind: 'all' }, () => ({ walkthroughs: walkthroughs() }));
    await screen.findByRole('tab', { name: 'Assets' });
    expect(kindTabs().map((k) => k.name)).toEqual(['Walkthroughs']);
    fireEvent.click(chip());
    expect(onNavigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('tab', { name: 'Walkthroughs' }));
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'walkthroughs' }, '/explorer/walkthroughs');
    cleanup();
    page({ kind: 'all' }, () => ({}));
    await screen.findByRole('tab', { name: /Files/ });
    expect(screen.queryByRole('tab', { name: 'Assets' })).toBeNull();
  });

  it('opens each kind’s old address with the folder open at it', async () => {
    for (const [view, name] of [
      [{ kind: 'gallery' }, 'Images'],
      [{ kind: 'shape-libraries', team: 't1' }, 'Shapes'],
      [{ kind: 'walkthroughs', team: 't1' }, 'Walkthroughs'],
    ] as const) {
      page(view, all);
      await waitFor(() =>
        expect(
          screen.getByRole('tab', { name, selected: true }).hasAttribute('data-asset-kind'),
        ).toBe(true),
      );
      cleanup();
    }
  });
});
