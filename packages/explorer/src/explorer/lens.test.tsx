import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Folder, ItemListQuery } from '@liveworkspace/index-client';
import { axeViolations } from '@liveworkspace/vitest-config/axe';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { Explorer, type ExplorerProps } from './Explorer';

// The filter lens on the Explorer's lists (liveplanner/docs/specs/013-workspace/explorer-filters.md), with a host
// that routes as liveplanner's does: the view follows each navigation, `replace` or not.

const folder = (id: string, name: string, parentId: string | null = null): Folder => ({
  id,
  name,
  parentId,
  teamId: null,
  ownerId: 'user_me',
  createdAt: 1,
  updatedAt: 1,
});

function renderRouted(
  index: ReturnType<typeof createFakeIndex>,
  start: ExplorerView,
  over: Partial<ExplorerProps> = {},
) {
  const onNavigate = vi.fn();
  const onLensSelected = vi.fn();
  function Host() {
    const [view, setView] = useState(start);
    return (
      <Explorer
        app="liveplanner"
        client={index.client}
        view={view}
        onNavigate={(v, href, options) => {
          onNavigate(v, href, options);
          setView(v);
        }}
        itemHref={(item) => `/plan/${item.id}`}
        onCreate={() => {}}
        viewerId="user_me"
        teams={[{ id: 'T1', name: 'Acme' }]}
        lensTemplates={[
          { value: 'retrospective', label: 'Retrospective' },
          { value: 'kanban', label: 'Kanban' },
        ]}
        onLensSelected={onLensSelected}
        heroHidden
        {...over}
      />
    );
  }
  return { ...render(<Host />), onNavigate, onLensSelected };
}

const titles = () =>
  [...document.querySelectorAll('[data-item-row] a')].map((a) => a.textContent ?? '');
const lastList = (index: ReturnType<typeof createFakeIndex>) =>
  index.calls.filter((c) => c.method === 'listItems').at(-1)!.args[0] as ItemListQuery;

describe('the filter lens', () => {
  beforeEach(() => localStorage.setItem('liveworkspace:explorer-view-mode', 'list'));

  // The lens has no field of its own (Work Tracker 1574): the Search panel's Filter This List writes `?q=` and the
  // list reads it, words and tokens alike.
  it('narrows the list its address names, words searched by the index', async () => {
    const index = createFakeIndex({
      items: [makeItem(1, { title: 'Road map' }), makeItem(2, { title: 'Budget' })],
    });
    renderRouted(index, { kind: 'all', q: 'road' });
    await waitFor(() => expect(titles()).toEqual(['Road map']));
    expect(lastList(index)).toMatchObject({ view: 'all', team: 'personal', q: 'road' });
    // The search box is a launcher only: no field of the lens's is drawn.
    expect(screen.queryByRole('combobox', { name: 'Filter plans' })).toBeNull();
  });

  it('shows the words it narrows by as a chip, which removes them and keeps the tokens', async () => {
    const index = createFakeIndex({
      items: [makeItem(1, { title: 'Road map' }), makeItem(2, { title: 'Budget' })],
    });
    const { onNavigate } = renderRouted(index, { kind: 'all', q: 'edited:7d road' });
    const chip = await screen.findByRole('button', { name: 'Searching for “road”. Remove' });
    expect(chip.textContent).toContain('“road”');
    fireEvent.click(chip);
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'all', q: 'edited:7d' },
      '/explorer/all?q=edited%3A7d',
      { replace: true },
    );
  });

  it('draws no words chip for a lens of tokens alone', async () => {
    const index = createFakeIndex({ items: [makeItem(1, { title: 'By AI', source: 'ai' })] });
    renderRouted(index, { kind: 'all', q: 'made-by:ai' });
    await screen.findByRole('button', { name: 'Made by AI' });
    expect(screen.queryByRole('button', { name: /^Searching for/ })).toBeNull();
  });

  it('reads a typed token as its chip, the index narrowing by it', async () => {
    const index = createFakeIndex({
      items: [
        makeItem(1, { title: 'By hand', lastOpenedAt: 2 }),
        makeItem(2, { title: 'By AI', source: 'ai', lastOpenedAt: 1 }),
      ],
    });
    renderRouted(index, { kind: 'recent', q: 'made-by:ai' });
    await waitFor(() => expect(titles()).toEqual(['By AI']));
    expect(lastList(index)).toMatchObject({ source: ['ai'] });
    expect(
      (await screen.findByRole('button', { name: 'Made by AI' })).getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('opens a chip’s choices in a landmark of its own, portalled as they are, and axe is clean', async () => {
    const index = createFakeIndex({ items: [makeItem(1, { title: 'Fresh' })] });
    renderRouted(index, { kind: 'all' });
    await waitFor(() => expect(titles()).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: 'Edited, any' }));
    const listbox = await screen.findByRole('listbox', { name: 'Edited' });
    const region = screen.getByRole('region', { name: 'Edited filter' });
    expect(region.contains(listbox)).toBe(true);
    expect(await axeViolations()).toEqual([]);
  });

  it('writes a chip’s choice, lights the chip, and Clear empties the lens', async () => {
    const now = Date.now();
    const index = createFakeIndex({
      items: [
        makeItem(1, { title: 'Fresh', updatedAt: now }),
        makeItem(2, { title: 'Stale', updatedAt: 1 }),
      ],
    });
    const { onNavigate, onLensSelected } = renderRouted(index, { kind: 'all' });
    await waitFor(() => expect(titles()).toHaveLength(2));
    // One row that scrolls sideways on a phone, without a scrollbar drawn under the chips.
    expect(screen.getByRole('group', { name: 'Filters' }).className).toContain(
      '[scrollbar-width:none]',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edited, any' }));
    const listbox = await screen.findByRole('listbox', { name: 'Edited' });
    fireEvent.click(within(listbox).getByRole('option', { name: /Last 7 days/ }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'all', q: 'edited:7d' },
      '/explorer/all?q=edited%3A7d',
      { replace: true },
    );
    expect(onLensSelected).toHaveBeenCalledWith('Edited');
    await waitFor(() => expect(titles()).toEqual(['Fresh']));
    expect(screen.getByRole('button', { name: 'Edited: Last 7 days' })).toBeTruthy();
    fireEvent.mouseDown(document.body);
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await waitFor(() => expect(titles()).toHaveLength(2));
  });

  it('says when nothing matches, names the words it could not read, and clears from there', async () => {
    const index = createFakeIndex({ items: [makeItem(1, { title: 'Road map' })] });
    renderRouted(index, { kind: 'all', q: 'zzz colour:red' });
    expect(await screen.findByText('No files match these filters')).toBeTruthy();
    expect(
      screen.getByText('“\u2068colour:red\u2069” isn’t a filter, so it’s searched as text.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));
    await waitFor(() => expect(titles()).toEqual(['Road map']));
  });

  it('reaches a folder’s subfolders while set, the folder rows stepping aside', async () => {
    const index = createFakeIndex({
      folders: [folder('f1', 'Top'), folder('f2', 'Inner', 'f1')],
      items: [
        makeItem(1, { title: 'Top plan', folderId: 'f1', source: 'ai' }),
        makeItem(2, { title: 'Inner plan', folderId: 'f2', source: 'ai' }),
        makeItem(3, { title: 'Hand made', folderId: 'f1' }),
      ],
    });
    renderRouted(index, { kind: 'folder', id: 'f1', q: 'made-by:ai' });
    await waitFor(() => expect(titles().sort()).toEqual(['Inner plan', 'Top plan']));
    expect(lastList(index)).toMatchObject({ folder: 'f1', deep: true, source: ['ai'] });
    expect(document.querySelector('[data-folder-row]')).toBeNull();
    // Each row from a subfolder names its folder; every AI-made row wears the pill.
    expect(document.querySelectorAll('[data-file-mark="ai"]')).toHaveLength(2);
  });

  it('carries the lens from one list across places to another, and not into a place', async () => {
    const index = createFakeIndex({ items: [makeItem(1, { lastOpenedAt: 5 })] });
    const { onNavigate } = renderRouted(index, { kind: 'recent', q: 'made-by:ai' });
    const nav = screen.getByRole('navigation', { name: 'Sections' });
    fireEvent.click(within(nav).getByText('Shared With Me'));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'shared', q: 'made-by:ai' },
      '/explorer/shared?q=made-by%3Aai',
      undefined,
    );
    // My Work opens on its Files (Work Tracker 1895), a place, which the lens is not carried into.
    fireEvent.click(within(nav).getByText('My Work'));
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'all' }, '/explorer/all', undefined);
  });

  it('offers Space only on a list across places', async () => {
    // Something listed: an empty place shows no chips once it has loaded (one-explorer.md, owner 2026-12-12).
    const index = createFakeIndex({ items: [makeItem(1)] });
    const { unmount } = renderRouted(index, { kind: 'recent' });
    expect(await screen.findByRole('button', { name: 'Space, any' })).toBeTruthy();
    unmount();
    renderRouted(index, { kind: 'all' });
    await waitFor(() => expect(titles()).toHaveLength(1));
    expect(screen.getByRole('button', { name: 'Edited, any' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Space, any' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Template, any' })).toBeTruthy();
  });

  it('offers Opens in, in an app too, narrowing by the app an item opens in', async () => {
    const index = createFakeIndex({
      items: [
        makeItem(1, { title: 'A plan', app: 'liveplanner' }),
        makeItem(2, { title: 'A canvas', app: 'livediagram' }),
      ],
    });
    const { onLensSelected } = renderRouted(index, { kind: 'all' });
    await waitFor(() => expect(titles()).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: 'Opens in, any' }));
    const listbox = await screen.findByRole('listbox', { name: 'Opens in' });
    fireEvent.click(within(listbox).getByRole('option', { name: /livediagram/ }));
    expect(onLensSelected).toHaveBeenCalledWith('OpensIn');
    await waitFor(() => expect(titles()).toEqual(['A canvas']));
    expect(lastList(index)).toMatchObject({ apps: ['livediagram'] });
  });

  it('announces how many are left once a changed lens has loaded', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const index = createFakeIndex({
        items: [makeItem(1, { title: 'Road' }), makeItem(2, { title: 'Map' })],
      });
      renderRouted(index, { kind: 'all' });
      await waitFor(() => expect(titles()).toHaveLength(2));
      fireEvent.click(screen.getByRole('button', { name: 'Made by AI' }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(500);
      });
      await waitFor(() =>
        expect(screen.getAllByRole('status').some((s) => s.textContent === 'No files match')).toBe(
          true,
        ),
      );
    } finally {
      vi.useRealTimers();
    }
  });
});

// One toolbar row (Work Tracker 1607): the chips at its left, the layout switch, Help and Create at its right.
describe('the toolbar row', () => {
  beforeEach(() => localStorage.setItem('liveworkspace:explorer-view-mode', 'list'));

  const toolbar = () => document.querySelector<HTMLElement>('[data-pane-toolbar]');
  const row = () => toolbar()!.firstElementChild as HTMLElement;

  it('puts the chips on the left of the controls’ row, and setting or clearing a filter moves nothing', async () => {
    const index = createFakeIndex({
      items: [makeItem(1, { title: 'Fresh', updatedAt: Date.now() })],
    });
    renderRouted(index, { kind: 'all' });
    await waitFor(() => expect(titles()).toHaveLength(1));
    const chips = screen.getByRole('group', { name: 'Filters' });
    const slot = chips.closest<HTMLElement>('[data-lens-slot]')!;
    const controls = row().querySelector<HTMLElement>('[data-pane-controls]')!;
    // Both in the one row, the chips first (left), the controls after them (right), the layout switch among them.
    expect(slot.parentElement).toBe(row());
    expect(controls.parentElement).toBe(row());
    const children = [...row().children];
    expect(children.indexOf(slot)).toBeLessThan(children.indexOf(controls));
    expect(within(controls).getByRole('group', { name: 'View mode' })).toBeTruthy();
    expect(
      controls.querySelector('button[aria-haspopup="menu"], button[aria-label^="New"]'),
    ).not.toBeNull();
    // The chips take what is left and scroll in it; the controls never shrink, so a chip never runs under Create.
    expect(slot.className).toContain('min-w-0');
    expect(slot.className).toContain('flex-1');
    expect(controls.className).toContain('shrink-0');
    // My Work's page names the space, so there is no title line: the row is the whole header.
    expect(document.querySelector('[data-pane-title]')).toBeNull();
    // Below `sm` the chips take their own line under the controls, by width alone.
    expect(slot.className).toContain('max-sm:basis-full');
    expect(slot.className).toContain('max-sm:order-3');
    expect(controls.className).toContain('max-sm:order-2');

    const shape = () => [...row().children].map((child) => child.className);
    const before = shape();
    fireEvent.click(screen.getByRole('button', { name: 'Edited, any' }));
    const listbox = await screen.findByRole('listbox', { name: 'Edited' });
    fireEvent.click(within(listbox).getByRole('option', { name: /Last 7 days/ }));
    expect(await screen.findByRole('button', { name: 'Edited: Last 7 days' })).toBeTruthy();
    expect(shape()).toEqual(before);
    fireEvent.mouseDown(document.body);
    // Closed by a press on nothing, or on the chip itself: the chip has the keyboard, never the page's body.
    const chip = screen.getByRole('button', { name: 'Edited: Last 7 days' });
    await waitFor(() => expect(document.activeElement).toBe(chip));
    fireEvent.click(chip);
    const again = await screen.findByRole('listbox', { name: 'Edited' });
    await waitFor(() => expect(document.activeElement).toBe(again));
    fireEvent.mouseDown(chip);
    fireEvent.click(chip);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(chip);
    // Pressed on something that takes the keyboard, it stays there.
    fireEvent.click(chip);
    await screen.findByRole('listbox', { name: 'Edited' });
    const clear = screen.getByRole('button', { name: 'Clear' });
    fireEvent.mouseDown(clear);
    clear.focus();
    await new Promise((done) => requestAnimationFrame(done));
    expect(document.activeElement).toBe(clear);
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(await screen.findByRole('button', { name: 'Edited, any' })).toBeTruthy();
    expect(shape()).toEqual(before);
  });

  it('keeps a folder’s title on its own line above the row', async () => {
    const index = createFakeIndex({
      folders: [folder('f1', 'Top')],
      items: [makeItem(1, { title: 'Top plan', folderId: 'f1' })],
    });
    renderRouted(index, { kind: 'folder', id: 'f1' });
    await waitFor(() => expect(titles()).toEqual(['Top plan']));
    const title = document.querySelector<HTMLElement>('[data-pane-title]')!;
    expect(within(title).getByRole('heading', { name: 'Top' })).toBeTruthy();
    expect(title.parentElement).toBe(row());
    expect(title.className).toContain('basis-full');
    // On a phone the title shares the controls' line, the chips under both.
    expect(title.className).toContain('max-sm:order-1');
    expect(
      within(row()).getByRole('group', { name: 'Filters' }).closest('[data-lens-slot]'),
    ).not.toBeNull();
  });

  it('says the words it could not read under the row, not in it', async () => {
    // The unread word is searched as text, so a title holding it still matches and the list isn't empty.
    const index = createFakeIndex({ items: [makeItem(1, { title: 'Swatch colour:red' })] });
    renderRouted(index, { kind: 'all', q: 'colour:red' });
    await waitFor(() => expect(titles()).toEqual(['Swatch colour:red']));
    const issues = document.querySelector<HTMLElement>('[data-lens-issues]')!;
    expect(issues.textContent).toContain('colour:red');
    expect(toolbar()!.contains(issues)).toBe(true);
    expect(row().contains(issues)).toBe(false);
  });

  it('leaves a list with no chips (the Trash) its controls on the right, with no chip row', async () => {
    const index = createFakeIndex({ items: [makeItem(1, { title: 'Gone', trashedAt: 1 })] });
    renderRouted(index, { kind: 'trash' });
    expect(await screen.findByText('Gone')).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Filters' })).toBeNull();
    expect(toolbar()).toBeNull();
  });
});
