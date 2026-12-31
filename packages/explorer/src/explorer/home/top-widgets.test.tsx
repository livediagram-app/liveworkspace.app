// Continue and Pinned as ordinary widgets (liveworkspace/docs/specs/004-index/one-explorer.md "Home's layout" and "Edit
// layout", Work Tracker 2086): moved, removed and added back; the row they make while they head the columns; their
// looks and empty panels in any place; what counts them; and a pin made with Pinned off Home.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HomeLayout, Item } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import type { WorkspaceTelemetry } from '../../types';
import { Explorer } from '../Explorer';

const NOW = Date.now();
const FIRST_OPEN = { timeout: 5000 };
const opened = (count = 12): Item[] =>
  Array.from({ length: count }, (_, k) =>
    makeItem(k + 1, { title: `Plan ${k + 1}`, lastOpenedAt: NOW - (k + 1) * 60_000 }),
  );

let width = 1366;
beforeEach(() => {
  width = 1366;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, 0, width, 900),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

type Seed = NonNullable<Parameters<typeof createFakeIndex>[0]>;
async function home(seed: Seed = {}) {
  const index = createFakeIndex({ items: opened(), ...seed });
  const onWorkspace = vi.fn<WorkspaceTelemetry>();
  render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={{ kind: 'home' }}
      onNavigate={vi.fn()}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      onWorkspace={onWorkspace}
    />,
  );
  await waitFor(
    () => expect(section('recent')?.getAttribute('aria-busy')).toBe('false'),
    FIRST_OPEN,
  );
  return { index, onWorkspace };
}
const section = (id: string) => document.querySelector<HTMLElement>(`[data-home-section="${id}"]`);
const found = (id: string) =>
  waitFor(() => {
    const el = section(id);
    if (!el) throw new Error(`no ${id} yet`);
    return el;
  }, FIRST_OPEN);
const topRow = () => document.querySelector('[data-home-top]');
const columns = () => {
  const out: Record<string, string[]> = { main: [], side: [] };
  for (const c of document.querySelectorAll<HTMLElement>('[data-home-column]'))
    for (const w of c.querySelectorAll<HTMLElement>(':scope > [data-widget]'))
      out[c.dataset.homeColumn!]!.push(w.dataset.widget!);
  return out;
};
const arrange = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Layout' }));
  await screen.findByRole('button', { name: 'Drag Pinned' });
};
const done = () => fireEvent.click(screen.getByRole('button', { name: 'Done' }));
const key = (name: string, k: string) => {
  const grip = screen.getByRole('button', { name: `Drag ${name}` });
  grip.focus();
  fireEvent.keyDown(grip, { key: k });
};
const LAYOUT = (main: string[], side: string[], off?: string[]) =>
  ({ main, side, ...(off ? { off } : {}) }) as HomeLayout;

describe('the row they make', () => {
  it('opens a layout saved before they were widgets with both on top and nothing else moved', async () => {
    await home({ layout: LAYOUT(['used'], ['recent', 'inbox', 'live']) });
    expect(topRow()?.querySelectorAll('[data-widget]')).toHaveLength(2);
    expect(columns()).toEqual({
      main: ['continue', 'used'],
      side: ['pinned', 'recent', 'inbox', 'live'],
    });
  });

  it('is gone once either leaves the head of its column, and back when it returns, the focus with the grip', async () => {
    await home();
    await arrange();
    key('Pinned', 'ArrowDown');
    expect(topRow()).toBeNull();
    expect(columns().side).toEqual(['inbox', 'pinned', 'live', 'used']);
    // Drawn anew in another place, it keeps the keyboard, so the next arrow goes on from there.
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Drag Pinned' }));
    key('Pinned', 'ArrowUp');
    expect(topRow()).toBeTruthy();
    key('Continue', 'ArrowRight');
    expect(columns()).toEqual({
      main: ['recent'],
      side: ['pinned', 'inbox', 'live', 'used', 'continue'],
    });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Drag Continue' }));
  });

  it('keeps the bar over everything while arranging, and under the row otherwise', async () => {
    await home();
    const after = () => {
      const bar = document.querySelector('[data-home-layout-bar]')!;
      return Boolean(topRow()!.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING);
    };
    expect(after()).toBe(true);
    await arrange();
    expect(after()).toBe(false);
    done();
    await waitFor(() => expect(after()).toBe(true));
  });
});

describe('removed and added back', () => {
  it('goes with Remove, keeps the pins, comes back from Add Widget where it was, and each is counted', async () => {
    const { index, onWorkspace } = await home({ pins: ['item-3'] });
    await arrange();
    for (const name of ['Continue', 'Pinned'])
      fireEvent.click(await screen.findByRole('button', { name: `Remove ${name}` }));
    expect(columns()).toEqual({ main: ['recent'], side: ['inbox', 'live', 'used'] });
    // The four that always stay have none.
    expect(screen.queryByRole('button', { name: 'Remove Recent' })).toBeNull();
    done();
    await waitFor(() => expect(index.home.layout?.off).toEqual(['continue', 'pinned']));
    expect(index.pins).toEqual(['item-3']);
    expect(onWorkspace.mock.calls.flat()).toEqual([
      'Widget.Removed',
      'Widget.Removed',
      'Dashboard.Edited',
    ]);

    onWorkspace.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Layout' }));
    for (const id of ['pinned', 'continue']) {
      fireEvent.click(await screen.findByRole('button', { name: 'Add Widget' }));
      const dialog = await screen.findByRole('dialog', { name: 'Add Widget' }, FIRST_OPEN);
      fireEvent.click(dialog.querySelector<HTMLButtonElement>(`[data-picker-tile="${id}"]`)!);
      await waitFor(() => expect(document.querySelector(`[data-widget="${id}"]`)).toBeTruthy());
    }
    expect(topRow()).toBeTruthy();
    expect((await found('pinned')).querySelector('[data-pin-tile="item-3"]')).toBeTruthy();
    done();
    await waitFor(() => expect(index.count('resetHomeLayout')).toBe(1));
    expect(onWorkspace.mock.calls.flat()).toEqual([
      'Widget.Added',
      'Widget.Added',
      'Dashboard.Edited',
    ]);
    // Done with nothing changed counts nothing.
    onWorkspace.mockClear();
    await arrange();
    done();
    expect(onWorkspace).not.toHaveBeenCalled();
  });

  it('leaves a Home with neither whole: no empty row, every item in the widgets left', async () => {
    await home({
      pins: ['item-2'],
      layout: LAYOUT(['recent'], ['inbox', 'live', 'used'], ['continue', 'pinned']),
    });
    expect(topRow()).toBeNull();
    expect(section('continue')).toBeNull();
    expect(section('pinned')).toBeNull();
    await waitFor(() => {
      expect(section('recent')!.textContent).toContain('Plan 1');
      expect(section('recent')!.textContent).toContain('Plan 2');
    });
  });

  it('says where a pin went with Pinned off Home, and Add Pinned puts it back', async () => {
    const { index } = await home({
      layout: LAYOUT(['continue', 'recent'], ['inbox', 'live', 'used'], ['pinned']),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Pin Plan 5' }));
    expect(await screen.findByText('Pinned Plan 5. Pinned isn’t on your Home.')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Add Pinned' }));
    expect((await found('pinned')).querySelector('[data-pin-tile="item-5"]')).toBeTruthy();
    await waitFor(() => expect(index.count('resetHomeLayout')).toBe(1));
  });
});

describe('their looks', () => {
  const SIDE = LAYOUT(['recent'], ['continue', 'pinned', 'inbox', 'live', 'used'], []);
  const preview = async () => (await found('continue')).querySelector('[data-continue] > a')!;

  it('stands the preview over the words and the pins two across in the side column', async () => {
    await home({ layout: SIDE, pins: ['item-2', 'item-3', 'item-4'] });
    expect((await preview()).className).toContain('aspect-video');
    expect((await preview()).parentElement!.className).toContain('flex-col');
    // No runner-ups in the narrow column, though the pane has the width for them.
    expect(screen.queryByRole('list', { name: 'Before That' })).toBeNull();
    const tiles = (await found('pinned')).querySelector('ul')!;
    expect(tiles.className).toContain('grid-cols-2');
    // Three pins and one dashed place to fill their last row.
    expect(tiles.children).toHaveLength(4);
  });

  it('stands them side by side in the main column, the pins’ six places in one row where it fits', async () => {
    await home({
      layout: LAYOUT(['recent', 'continue', 'pinned'], ['inbox', 'live', 'used'], []),
      pins: ['item-9'],
    });
    expect((await preview()).parentElement!.className).toContain('grid-cols-[');
    expect(screen.getByRole('list', { name: 'Before That' })).toBeTruthy();
    const tiles = (await found('pinned')).querySelector('ul')!;
    expect(tiles.className).toContain('grid-cols-6');
    expect(tiles.children).toHaveLength(6);
  });

  it('is compact on a phone wherever it sits', async () => {
    width = 390;
    await home({ layout: SIDE, pins: ['item-2'] });
    expect((await preview()).className).toContain('h-32');
    expect((await found('pinned')).querySelector('ul')!.className).toContain('grid-cols-3');
  });

  it('draws an empty panel out of the row, and in it only while arranging', async () => {
    const only = { items: opened(1), pins: ['item-1'] };
    await home({ ...only, layout: SIDE });
    const empty = await found('continue');
    expect(empty.textContent).toContain('Nothing to continue yet');
    expect(empty.textContent).toContain('What you pin stays in Pinned.');
  });

  it('gives Pinned the whole row with nothing to continue, and Continue its place back to arrange', async () => {
    await home({ items: opened(1), pins: ['item-1'] });
    await found('pinned');
    expect(section('continue')).toBeNull();
    await arrange();
    expect((await found('continue')).textContent).toContain('Nothing to continue yet');
    act(() => done());
    await waitFor(() => expect(section('continue')).toBeNull());
  });

  it('offers to pin Recent’s latest from an empty Pinned with no Continue', async () => {
    const { index } = await home({
      layout: LAYOUT(['pinned', 'recent'], ['inbox', 'live', 'used'], ['continue']),
    });
    fireEvent.click(within(await found('pinned')).getByRole('button', { name: /^Pin .*Plan 1/ }));
    await waitFor(() => expect(index.pins).toEqual(['item-1']));
  });
});
