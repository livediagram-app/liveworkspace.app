// Home's file cards are the Explorer's dog-ear sheet (one-explorer.md "Recent", "The file card: a dog-ear sheet", Work
// Tracker 1876): Recent's grid and a Folder widget's draw the compact sheet from the same parts as the file card, its
// rows and Home's small pictures the List row's dog-ear thumbnail.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Item } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import { ToastProvider } from '../../ui/Toasts';
import type { ThisBrowserItem } from '../../this-browser';
import { ExplorerProvider } from '../context';
import { HostExtrasProvider } from '../host';
import type { Activity } from './dashboard';
import { HomeFileCard } from './HomeFileCard';
import { usePins } from './pins';
import { RecentWidget } from './RecentWidget';
import type { LiveInfo } from './HomeItem';
import type { ThisBrowserHost } from '../ThisBrowser';

const NOW = Date.now();

// Reads the pins as Home's read would, so a card knows which are pinned.
function ReadPins() {
  const pins = usePins();
  useEffect(() => pins.ensure(), [pins]);
  return null;
}
const MIN = 60_000;
const NO_HOST: Partial<ThisBrowserHost> = {};

function draw(
  ui: React.ReactNode,
  {
    items = [] as Item[],
    pins = [] as string[],
    local = [] as ThisBrowserItem[],
    host = NO_HOST,
  } = {},
) {
  const index = createFakeIndex({ items, pins });
  render(
    <ToastProvider>
      <ExplorerProvider
        app="liveplanner"
        client={index.client}
        view={{ kind: 'home' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/open/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        renderThumbnail={(item: Item) => <i data-thumb={item.id} />}
      >
        <HostExtrasProvider
          value={{
            sidebarLinks: [],
            thisBrowser: {
              items: local,
              itemHref: (i) => `/local/${i.id}`,
              ...host,
            },
          }}
        >
          <ReadPins />
          <div data-explorer="">{ui}</div>
        </HostExtrasProvider>
      </ExplorerProvider>
    </ToastProvider>,
  );
  return index;
}

const opened = <T extends { lastOpenedAt: number | null }>(item: T): Activity<T> => ({
  item,
  at: item.lastOpenedAt ?? NOW,
  made: false,
});

const card = (id: string) => document.querySelector<HTMLElement>(`[data-item-card="${id}"]`)!;

describe("Recent's wide cards", () => {
  it('are the compact dog-ear sheet, its preview standing in it, with the quiet marks', async () => {
    const team = makeItem(1, { teamId: 'team-1', source: 'ai', lastOpenedAt: NOW - 5 * MIN });
    draw(<RecentWidget recent={[opened(team)]} look="wide" elastic={false} />, { items: [team] });
    const el = await waitFor(() => card('item-1'));
    expect(el.hasAttribute('data-dogear')).toBe(true);
    expect(el.getAttribute('data-size')).toBe('compact');
    expect(el.className).toContain('lw-dogear');
    expect(el.querySelector('.lw-dogear-fold')).toBeTruthy();
    expect(el.querySelector('[data-dogear-paper] [data-thumb="item-1"]')).toBeTruthy();
    // The sheet is a link named by the item; the coin row says the app, Team and Made by AI.
    expect(within(el).getByRole('link', { name: 'Item 1' }).getAttribute('href')).toBe(
      '/open/item-1',
    );
    const coins = el.querySelector('[data-file-coins]')!;
    expect(coins.querySelector('[data-app-mark="liveplanner"]')).toBeTruthy();
    expect(
      [...coins.querySelectorAll('[data-file-mark]')].map((m) => m.getAttribute('data-file-mark')),
    ).toEqual(['team', 'ai']);
    // Recent's own words: when it was opened and where.
    expect(el.textContent).toContain('Opened 5 min ago');
  });

  it('puts the pin button at the coin row’s end, saying Pinned itself', async () => {
    const pinned = makeItem(2, { lastOpenedAt: NOW - MIN });
    draw(<RecentWidget recent={[opened(pinned)]} look="wide" elastic={false} />, {
      items: [pinned],
      pins: ['item-2'],
    });
    const button = await screen.findByRole('button', { name: 'Unpin Item 2' });
    const coins = card('item-2').querySelector('[data-file-coins]')!;
    expect(coins.contains(button)).toBe(true);
    expect(coins.querySelector('[data-file-mark="pinned"]')).toBeNull();
  });

  it('folds past two marks into "+N"', async () => {
    const many = makeItem(3, {
      teamId: 'team-1',
      source: 'ai',
      access: 'view',
      lastOpenedAt: NOW - MIN,
    });
    draw(<RecentWidget recent={[opened(many)]} look="wide" elastic={false} />, { items: [many] });
    const el = await waitFor(() => card('item-3'));
    expect(el.querySelectorAll('[data-file-coins] [data-file-mark]')).toHaveLength(2);
    expect(el.querySelector('[data-file-marks-more]')!.textContent).toBe('+1');
  });

  it('says the file’s line, the brand dot and the faces when it says who', async () => {
    const here = makeItem(4, {
      lastOpenedAt: NOW - MIN,
      call: { people: 2, names: ['Priya Shah', 'Sam Lee'], link: '/call' },
    });
    const live: LiveInfo = {
      kind: 'call',
      people: 2,
      names: ['Priya Shah', 'Sam Lee'],
      link: '/call',
    };
    draw(<RecentWidget recent={[opened(here)]} look="wide" elastic={false} liveOf={() => live} />, {
      items: [here],
    });
    const el = await waitFor(() => card('item-4'));
    await waitFor(() => expect(el.querySelector('[data-file-faces]')).toBeTruthy());
    expect(el.querySelector('[data-file-line]')!.textContent).toContain('here');
    expect(el.textContent).not.toContain('Opened');
    // The red Live mark on the preview's other corner.
    expect(el.querySelector('.lw-dogear-corner [data-live-mark="call"]')).toBeTruthy();
  });

  it('opens its menu from the ⋯ in the pocket, ringing the sheet', async () => {
    const item = makeItem(5, { lastOpenedAt: NOW - MIN });
    draw(<RecentWidget recent={[opened(item)]} look="wide" elastic={false} />, { items: [item] });
    const el = await waitFor(() => card('item-5'));
    fireEvent.click(within(el).getByRole('button', { name: 'Menu for Item 5' }));
    await screen.findByRole('menu', { name: 'Actions for Item 5' });
    expect(card('item-5').hasAttribute('data-selected')).toBe(true);
  });

  it('draws an Offline item as the same sheet, in the host’s light', async () => {
    const local: ThisBrowserItem = {
      id: 'local-1',
      title: 'Local 1',
      createdAt: 1,
      updatedAt: 2,
      lastOpenedAt: NOW - MIN,
      trashedAt: null,
    };
    draw(<RecentWidget recent={[opened(local)]} look="wide" elastic={false} />, { local: [local] });
    const el = await waitFor(() => card('local-1'));
    expect(el.hasAttribute('data-dogear')).toBe(true);
    expect(el.hasAttribute('data-this-browser-card')).toBe(true);
    expect(
      within(el)
        .getByRole('link', { name: /Local 1/ })
        .getAttribute('href'),
    ).toBe('/local/local-1');
    expect(el.textContent).toContain('Offline');
    fireEvent.click(within(el).getByRole('button', { name: 'Menu for Local 1' }));
    const menu = await screen.findByRole('menu', { name: 'Actions for Local 1' });
    expect(within(menu).getByRole('menuitem', { name: 'Move to Archived' })).toBeTruthy();
    expect(el.getAttribute('draggable')).toBe('true');
  });

  // liveworkspace.app lists the pointers the apps send (one-explorer.md "Offline on liveworkspace.app"): each item
  // wears its own app, its verbs are the host's (the app's action page), and another browser's can't be opened.
  const pointer = (id: string): ThisBrowserItem => ({
    id,
    title: `Local ${id}`,
    createdAt: 2,
    updatedAt: 2,
    lastOpenedAt: NOW - MIN,
    trashedAt: null,
  });
  const pointerHost = (away: string[] = []) => ({
    elsewhere: true,
    appOf: () => 'livediagram' as const,
    unavailable: (i: ThisBrowserItem) =>
      away.includes(i.id) ? 'Offline on another browser' : null,
    remove: vi.fn(),
    archive: vi.fn(),
    move: vi.fn(),
  });

  it('offers the host’s verbs on a pointer, in its own app’s words, and drags nothing', async () => {
    const local = pointer('p1');
    const host = pointerHost();
    draw(<RecentWidget recent={[opened(local)]} look="wide" elastic={false} />, {
      local: [local],
      host,
    });
    const el = await waitFor(() => card('p1'));
    expect(el.getAttribute('draggable')).not.toBe('true');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/local/p1');
    fireEvent.click(within(el).getByRole('button', { name: 'Menu for Local p1' }));
    let menu = await screen.findByRole('menu', { name: 'Actions for Local p1' });
    const names = within(menu)
      .getAllByRole('menuitem')
      .map((m) => m.textContent);
    expect(names).toEqual(
      expect.arrayContaining(['Open', 'Move to Folder', 'Move to Archived', 'Delete Canvas']),
    );
    expect(names).not.toContain('Delete Plan');
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Move to Archived' }));
    expect(host.archive).toHaveBeenCalledWith(local);
    fireEvent.click(within(el).getByRole('button', { name: 'Menu for Local p1' }));
    menu = await screen.findByRole('menu', { name: 'Actions for Local p1' });
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Move to Folder' }));
    expect(host.move).toHaveBeenCalledWith(local);
  });

  it('shows another browser’s pointer, but opens nothing and offers no verb', async () => {
    const local = pointer('p2');
    draw(<RecentWidget recent={[opened(local)]} look="wide" elastic={false} />, {
      local: [local],
      host: pointerHost(['p2']),
    });
    const el = await waitFor(() => card('p2'));
    const link = el.querySelector('[aria-label="Local p2"]')!;
    expect(link.hasAttribute('href')).toBe(false);
    expect(link.getAttribute('aria-disabled')).toBe('true');
    expect(link.getAttribute('aria-description')).toBe('Offline on another browser');
    expect(el.textContent).toContain('Offline on another browser');
    fireEvent.click(within(el).getByRole('button', { name: 'Menu for Local p2' }));
    const menu = await screen.findByRole('menu', { name: 'Actions for Local p2' });
    const open = within(menu).getByRole('menuitem', { name: 'Open (Offline on another browser)' });
    expect(open.getAttribute('aria-disabled')).toBe('true');
    for (const gone of ['Move to Folder', 'Move to Archived', 'Delete Canvas'])
      expect(within(menu).queryByRole('menuitem', { name: gone })).toBeNull();
  });
});

describe("Recent's narrow rows", () => {
  it('lead with the dog-ear thumbnail and carry the bare marks, Pinned left to the pin', async () => {
    const item = makeItem(6, { teamId: 'team-1', lastOpenedAt: NOW - MIN });
    draw(<RecentWidget recent={[opened(item)]} look="narrow" elastic={false} />, {
      items: [item],
      pins: ['item-6'],
    });
    await screen.findByRole('button', { name: 'Unpin Item 6' });
    const row = card('item-6');
    expect(row.hasAttribute('data-dogear')).toBe(false);
    const thumb = row.querySelector<HTMLElement>('[data-row-thumb]')!;
    expect(thumb.className).toContain('lw-dogear-thumb');
    expect(thumb.style.getPropertyValue('--fold')).toBe('11px');
    expect(
      [...row.querySelectorAll('[data-file-mark]')].map((m) => m.getAttribute('data-file-mark')),
    ).toEqual(['team']);
    expect(row.textContent).toContain('Opened 1 min ago');
  });

  it('say the file’s line when someone else changed it since', async () => {
    const item = makeItem(7, {
      lastOpenedAt: NOW - 60 * MIN,
      updatedAt: NOW - 5 * MIN,
      lastEdit: { at: NOW - 5 * MIN, editor: { id: 'user_sam', name: 'Sam Lee' } },
    });
    draw(<RecentWidget recent={[opened(item)]} look="narrow" elastic={false} />, { items: [item] });
    const row = await waitFor(() => card('item-7'));
    await waitFor(() => expect(row.querySelector('[data-file-changed]')).toBeTruthy());
    expect(row.querySelector('[data-file-line]')!.textContent).toContain('Sam');
  });

  it('give an Offline item the thumbnail in the host’s colour', async () => {
    const local: ThisBrowserItem = {
      id: 'local-2',
      title: 'Local 2',
      createdAt: 1,
      updatedAt: 2,
      lastOpenedAt: NOW - MIN,
      trashedAt: null,
    };
    draw(<RecentWidget recent={[opened(local)]} look="narrow" elastic={false} />, {
      local: [local],
    });
    const row = await waitFor(() => card('local-2'));
    expect(row.querySelector('[data-row-thumb]')!.className).toContain('lw-dogear-thumb');
    expect(row.hasAttribute('data-dogear')).toBe(false);
  });
});

describe("Home's file card on its own (a Folder widget's)", () => {
  it('renames in its pocket, the sheet not opening meanwhile', async () => {
    const item = makeItem(9);
    const index = draw(<HomeFileCard item={item} />, { items: [item] });
    const el = await waitFor(() => card('item-9'));
    fireEvent.click(within(el).getByRole('button', { name: 'Menu for Item 9' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    const input = await screen.findByRole('textbox', { name: 'Rename Item 9' });
    expect(within(card('item-9')).queryByRole('link', { name: 'Item 9' })).toBeNull();
    expect(within(card('item-9')).queryByRole('button', { name: 'Menu for Item 9' })).toBeNull();
    fireEvent.change(input, { target: { value: 'Briefs' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(index.count('updateItem')).toBe(1));
  });

  it('says the file card’s line where it has no words of its own, and no pin', async () => {
    const item = makeItem(8);
    draw(<HomeFileCard item={item} />, { items: [item] });
    const el = await waitFor(() => card('item-8'));
    await waitFor(() => expect(el.querySelector('[data-file-line]')).toBeTruthy());
    expect(el.querySelector('[data-pin-button]')).toBeNull();
    expect(el.querySelector('[data-file-mark="pinned"]')).toBeNull();
  });
});

describe('the compact sheet and the small thumbnail in explorer.css', () => {
  const css = readFileSync(join(__dirname, '../../../explorer.css'), 'utf8');
  const rule = (selector: string) => {
    const at = css.indexOf(`${selector} {`);
    expect(at, selector).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf('}', at));
  };

  it('stands the compact preview down into its pocket, 112 px at the least height', () => {
    const paper = rule(".lw-dogear[data-size='compact'] .lw-dogear-paper");
    expect(paper).toContain('height: auto;');
    expect(paper).toContain('bottom: 76px;');
    // 196 (the least height) - 8 (the pad) - 76 = 112.
    expect(rule(".lw-dogear[data-size='compact']")).toContain('--pad: 8px;');
  });

  it('cuts the thumbnail’s corner by its own fold', () => {
    expect(rule('.lw-dogear-thumb > [data-thumb-sheet]')).toContain(
      'transparent calc(var(--fold) * 0.7071)',
    );
  });
});
