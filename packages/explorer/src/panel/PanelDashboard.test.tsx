// The editors' panel draws Home's own dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "The editors'
// panel: Home's dashboard", Work Tracker 2057): one saved layout read by both, an edit in each showing in the other, the
// layout the panel once kept retired; the header's New Plan, Open Explorer (Work Tracker 2042) and Edit Widgets (Work
// Tracker 2053); each widget's menu (Work Tracker 2039) making Edit Layout's own changes, saved at once with an Undo on a
// Remove or a Reset; one column in a narrow window, and a sheet that is not arranged.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { App, HomeLayout } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { comeBackToPage, leaveReturnClock } from '../data/return-to-tab-testing';
import { Explorer } from '../explorer/Explorer';
import { ExplorerPanel, ExplorerPanelHeaderSlot, type ExplorerPanelProps } from './ExplorerPanel';
import { TEST_WIDGET_MENU } from '../test/widget-menu-kit';
import { pressWhenReady } from '../test/press-when-ready';
import { PanelOpenExplorer } from './PanelOpenExplorer';

// Add Widget loads from its own chunk on first open: give a cold runner the time the other lazy dialogs' tests do.
const FIRST_OPEN = { timeout: 5000 };
const DEFAULT = { main: ['recent'], side: ['inbox', 'live', 'used'] };
const OLD_KEY = 'liveworkspace:explorer-panel-layout:user_me';

type Index = ReturnType<typeof createFakeIndex>;
const NOW = Date.now();
const newIndex = (layout: { main: string[]; side: string[] } | null = null) =>
  createFakeIndex({
    items: [1, 2, 3, 4].map((i) => makeItem(i, { lastOpenedAt: NOW - i * 60_000 })),
    layout: layout as HomeLayout | null,
  });

// The dashboard's width decides its columns; jsdom has none, so every box answers one.
let width = 864;
beforeEach(() => {
  localStorage.clear();
  width = 864;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, 0, width, 900),
  );
});
afterEach(() => {
  cleanup();
  leaveReturnClock();
  vi.restoreAllMocks();
});

async function panel(
  index: Index = newIndex(),
  over: Partial<ExplorerPanelProps> = {},
  app: App = 'liveplanner',
) {
  const item = index.items[0]!;
  render(
    <>
      <header data-testid="header">
        <ExplorerPanelHeaderSlot />
      </header>
      <ExplorerPanel
        app={app}
        client={index.client}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        onOpenExplorer={vi.fn()}
        viewerId="user_me"
        current={item}
        currentId={item.id}
        open
        widgetMenu={TEST_WIDGET_MENU}
        {...over}
      />
    </>,
  );
  await waitFor(() => expect(widgetEl('live')).toBeTruthy(), FIRST_OPEN);
  return index;
}

async function home(index: Index) {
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
    />,
  );
  await waitFor(() => expect(widgetEl('live')).toBeTruthy(), FIRST_OPEN);
}

const header = () => screen.getByTestId('header');
/** Every widget by column, Continue and Pinned's row over the columns read as each one's first. */
const columns = (): Record<string, (string | undefined)[]> => {
  const out: Record<string, (string | undefined)[]> = {};
  for (const c of document.querySelectorAll<HTMLElement>('[data-home-column]')) {
    const list = (out[c.dataset.homeColumn ?? ''] ??= []);
    for (const w of c.querySelectorAll<HTMLElement>(':scope > [data-widget]'))
      list.push(w.dataset.widget);
  }
  return out;
};
/** A layout with Continue and Pinned where everyone starts with them. */
const topped = (l: { main: string[]; side: string[] }) =>
  ({ main: ['continue', ...l.main], side: ['pinned', ...l.side] }) as HomeLayout;
const widgetEl = (id: string) => document.querySelector<HTMLElement>(`[data-widget="${id}"]`)!;
const said = () =>
  document.querySelector(
    '[data-home-dashboard] [role="status"], [data-panel-dashboard] [role="status"]',
  )?.textContent;
const menuOn = async (id: string) => {
  fireEvent.contextMenu(widgetEl(id), { clientX: 20, clientY: 30 });
  return screen.findByRole('dialog', { name: 'Widget menu' });
};
const rowsOf = (menu: HTMLElement) =>
  within(menu)
    .getAllByRole('button')
    .map((b) => b.textContent)
    .filter((t) => t !== 'Close');
const press = (menu: HTMLElement, name: string) =>
  fireEvent.click(within(menu).getByRole('button', { name }));
const edit = () => pressWhenReady('Edit Widgets', header());

describe('one dashboard, Home’s and the panel’s', () => {
  it('draws the layout Home saved: the same widgets in the same columns and order', async () => {
    const layout = { main: ['cards', 'recent'], side: ['used', 'folder:fold_1', 'live', 'inbox'] };
    const index = newIndex(layout);
    await home(index);
    await waitFor(() => expect(columns()).toEqual(topped(layout)));
    cleanup();
    await panel(index);
    await waitFor(() => expect(columns()).toEqual(topped(layout)));
    // Continue and Pinned are chunks of their own, which can land after the widgets do.
    await waitFor(() => {
      expect(document.querySelector('[data-home-section="continue"]')).toBeTruthy();
      expect(document.querySelector('[data-home-section="pinned"]')).toBeTruthy();
    }, FIRST_OPEN);
  });

  it('shows an edit made on Home the next time the panel opens, and on coming back to one left open', async () => {
    const index = newIndex();
    await panel(index);
    expect(columns()).toEqual(topped(DEFAULT));
    index.home.layout = { main: ['recent', 'live'], side: ['inbox', 'used'] };
    act(() => comeBackToPage());
    await waitFor(() => expect(columns().main).toEqual(['continue', 'recent', 'live']));
    cleanup();
    index.home.layout = { main: ['recent'], side: ['trash', 'inbox', 'live', 'used'] };
    await panel(index);
    await waitFor(() => expect(columns().side?.[1]).toBe('trash'));
  });

  it('changes Home with an edit made in the panel', async () => {
    const index = newIndex();
    await panel(index);
    press(await menuOn('live'), 'Move to Main Column');
    await waitFor(() =>
      expect(index.home.layout).toEqual(
        topped({ main: ['recent', 'live'], side: ['inbox', 'used'] }),
      ),
    );
    cleanup();
    await home(index);
    await waitFor(() =>
      expect(columns()).toEqual(topped({ main: ['recent', 'live'], side: ['inbox', 'used'] })),
    );
  });

  it('retires the layout the panel once kept: Home’s wins, and the old one is cleared', async () => {
    localStorage.setItem(OLD_KEY, JSON.stringify({ main: ['due'], side: ['comments-here'] }));
    const index = await panel();
    expect(columns()).toEqual(topped(DEFAULT));
    expect(localStorage.getItem(OLD_KEY)).toBeNull();
    expect(index.count('saveHomeLayout')).toBe(0);
  });

  it('reads the dashboard in Home’s one items read', async () => {
    const index = await panel();
    const dash = index.calls.filter(
      (c) => c.method === 'listItems' && (c.args[0] as { dash?: boolean }).dash,
    );
    expect(dash).toHaveLength(1);
  });
});

describe('with nothing but the open plan', () => {
  it('keeps the dashboard and Edit Widgets, as Home does', async () => {
    await panel(createFakeIndex({ items: [makeItem(1, { lastOpenedAt: NOW })] }));
    // Nothing else to continue: Continue keeps its place and says so (Work Tracker 2250).
    await waitFor(() => expect(columns()).toEqual(topped(DEFAULT)));
    expect(await screen.findByText('Nothing to continue right now')).toBeTruthy();
    expect(await within(header()).findByRole('button', { name: 'Edit Widgets' })).toBeTruthy();
  });
});

describe('the panel’s header', () => {
  it('holds New Plan, Open Explorer on liveworkspace, then Edit Widgets', async () => {
    await panel();
    const head = within(header());
    const add = head.getByRole('button', { name: 'New Plan' });
    const open = head.getByRole('link', { name: 'Open Explorer' });
    const start = await head.findByRole('button', { name: 'Edit Widgets' });
    expect(add.compareDocumentPosition(open) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(open.compareDocumentPosition(start) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // On the place that holds the open plan; jsdom's address is no app's, so the Explorer's own path.
    expect(open.getAttribute('href')).toBe('/explorer?item=item-1');
  });

  it('arranges there, New Plan and Open Explorer away until it ends, then back before Edit Widgets', async () => {
    await panel();
    await edit();
    const bar = within(header()).getByRole('group', { name: 'Layout' });
    expect(within(bar).getByText('Drag by the grip. Escape leaves without saving.')).toBeTruthy();
    for (const name of ['Reset', 'Add Widget', 'Cancel', 'Done'])
      expect(within(bar).getByRole('button', { name })).toBeTruthy();
    expect(within(header()).queryByRole('button', { name: 'New Plan' })).toBeNull();
    expect(within(header()).queryByRole('link', { name: 'Open Explorer' })).toBeNull();
    fireEvent.click(within(header()).getByRole('button', { name: 'Done' }));
    const add = await within(header()).findByRole('button', { name: 'New Plan' });
    const start = within(header()).getByRole('button', { name: 'Edit Widgets' });
    expect(add.compareDocumentPosition(start) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('Edit Widgets', () => {
  it('moves with the arrow keys on a draft, saved to Home’s layout on Done', async () => {
    const index = await panel();
    await edit();
    fireEvent.keyDown(await screen.findByRole('button', { name: 'Drag Inbox' }), {
      key: 'ArrowDown',
    });
    expect(columns().side).toEqual(['pinned', 'live', 'inbox', 'used']);
    expect(index.home.layout).toBeNull();
    fireEvent.click(within(header()).getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(index.home.layout?.side).toEqual(['pinned', 'live', 'inbox', 'used']),
    );
  });

  it('leaves without saving on Escape, before the panel’s own Escape can close it', async () => {
    const index = await panel();
    const closes = vi.fn();
    document.addEventListener('keydown', closes);
    await edit();
    fireEvent.keyDown(await screen.findByRole('button', { name: 'Drag Inbox' }), {
      key: 'ArrowDown',
    });
    closes.mockClear();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(columns()).toEqual(topped(DEFAULT));
    expect(closes).not.toHaveBeenCalled();
    expect(index.home.layout).toBeNull();
    // Done arranging: the next Escape is the panel's.
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(closes).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', closes);
  });

  it('keeps each widget’s menu on the draft, its Escape the menu’s, and a press on the edit bar the grip’s', async () => {
    const index = await panel();
    await edit();
    await screen.findByRole('button', { name: 'Drag Inbox' });
    press(await menuOn('inbox'), 'Move to Main Column');
    expect(columns().main).toEqual(['continue', 'recent', 'inbox']);
    expect(index.home.layout).toBeNull();
    const menu = await menuOn('live');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    press(menu, 'Close');
    expect(within(header()).getByRole('button', { name: 'Done' })).toBeTruthy();
    fireEvent.contextMenu(widgetEl('live').querySelector<HTMLElement>('[data-widget-edit-bar]')!);
    expect(screen.queryByRole('dialog', { name: 'Widget menu' })).toBeNull();
  });
});

describe('the widget menu', () => {
  it('opens on a right-click: the moves, Add Widget… and Reset Widgets, and no Remove on Home’s own four', async () => {
    await panel();
    const menu = await menuOn('recent');
    expect(within(menu).getByRole('heading').textContent).toBe('Recent');
    expect(rowsOf(menu)).toEqual([
      'Move Up',
      'Move Down',
      'Move to Side Column',
      'Add Widget…',
      'Reset Widgets',
    ]);
    // Last in its column, and the layout is the default: nothing to move down, nothing to reset.
    for (const name of ['Move Down', 'Reset Widgets'])
      expect(within(menu).getByRole<HTMLButtonElement>('button', { name }).disabled).toBe(true);
    press(menu, 'Close');
    expect(rowsOf(await menuOn('inbox'))).toContain('Move to Main Column');
  });

  it('is the same on Continue and Pinned, Remove last, and what it changes is on Home', async () => {
    const index = await panel();
    const rows = rowsOf(await menuOn('continue'));
    expect(rows).toEqual([
      'Move Up',
      'Move Down',
      'Move to Side Column',
      'Add Widget…',
      'Reset Widgets',
      'Remove',
    ]);
    press(await menuOn('continue'), 'Move to Side Column');
    expect(columns()).toEqual({
      main: ['recent'],
      side: ['pinned', 'inbox', 'live', 'used', 'continue'],
    });
    press(await menuOn('pinned'), 'Remove');
    expect(await screen.findByText('Removed Pinned.')).toBeTruthy();
    await waitFor(() => expect(index.home.layout?.off).toEqual(['pinned']));
    cleanup();
    await home(index);
    await waitFor(() =>
      expect(columns()).toEqual({ main: ['recent'], side: ['inbox', 'live', 'used', 'continue'] }),
    );
  });

  it('saves a move at once and says where it went', async () => {
    const index = await panel();
    press(await menuOn('inbox'), 'Move Down');
    expect(columns().side).toEqual(['pinned', 'live', 'inbox', 'used']);
    expect(said()).toBe('Inbox moved to place 3 of 4 in the side column.');
    await waitFor(() =>
      expect(index.home.layout?.side).toEqual(['pinned', 'live', 'inbox', 'used']),
    );
  });

  it('removes an added widget with an Undo that puts it back where it was, the last save the one kept', async () => {
    const layout = { main: ['recent'], side: ['inbox', 'trash', 'live', 'used'] };
    const index = newIndex(layout);
    await panel(index);
    await waitFor(() => expect(columns()).toEqual(topped(layout)));
    press(await menuOn('trash'), 'Remove');
    expect(columns()).toEqual(topped(DEFAULT));
    expect(await screen.findByText('Removed Trash.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(columns()).toEqual(topped(layout)));
    await waitFor(() => expect(index.count('saveHomeLayout')).toBe(1));
    expect(index.home.layout).toEqual(topped(layout));
  });

  it('resets to the default with an Undo', async () => {
    const layout = { main: ['live', 'recent'], side: ['inbox', 'used'] };
    const index = newIndex(layout);
    await panel(index);
    await waitFor(() => expect(columns()).toEqual(topped(layout)));
    press(await menuOn('live'), 'Reset Widgets');
    expect(columns()).toEqual(topped(DEFAULT));
    await waitFor(() => expect(index.home.layout).toBeNull());
    expect(await screen.findByText('Layout reset to the default.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(index.home.layout).toEqual(topped(layout)));
  });

  it('adds from Home’s gallery, at the top of the side column', async () => {
    const index = await panel();
    press(await menuOn('live'), 'Add Widget…');
    const dialog = await screen.findByRole('dialog', { name: 'Add Widget' }, FIRST_OPEN);
    fireEvent.click(dialog.querySelector<HTMLButtonElement>('[data-picker-tile="changed"]')!);
    await waitFor(() => expect(columns().side?.[1]).toBe('changed'));
    await waitFor(() => expect(index.home.layout?.side[1]).toBe('changed'));
  });

  it('offers Customise… on a Folder widget, which opens its picker', async () => {
    await panel(newIndex({ main: ['recent', 'folder:fold_1'], side: ['inbox', 'live', 'used'] }));
    await waitFor(() => expect(widgetEl('folder:fold_1')).toBeTruthy());
    const menu = await menuOn('folder:fold_1');
    expect(rowsOf(menu)[0]).toBe('Customise…');
    press(menu, 'Customise…');
    expect(await screen.findByRole('dialog', { name: /Folder/ }, FIRST_OPEN)).toBeTruthy();
  });

  it('opens from the keyboard, the focus staying on a widget moved and going to the next after a Remove', async () => {
    await panel(newIndex({ main: ['recent'], side: ['inbox', 'trash', 'live', 'used'] }));
    await waitFor(() => expect(widgetEl('trash')).toBeTruthy());
    const trash = widgetEl('trash');
    expect(trash.tabIndex).toBe(0);
    expect(trash.getAttribute('role')).toBe('group');
    expect(trash.getAttribute('aria-label')).toBe('Trash');
    for (const key of [{ key: 'F10', shiftKey: true }, { key: 'ContextMenu' }]) {
      fireEvent.keyDown(trash, key);
      press(await screen.findByRole('dialog', { name: 'Widget menu' }), 'Close');
    }
    fireEvent.keyDown(trash, { key: 'Enter' });
    press(await screen.findByRole('dialog', { name: 'Widget menu' }), 'Move Up');
    await waitFor(() => expect(document.activeElement).toBe(widgetEl('trash')));
    fireEvent.keyDown(widgetEl('trash'), { key: 'Enter' });
    press(await screen.findByRole('dialog', { name: 'Widget menu' }), 'Remove');
    await waitFor(() => expect(document.activeElement).toBe(widgetEl('inbox')));
  });

  it('stands aside for a right-click something inside took (a row’s own menu)', async () => {
    await panel();
    const inner = document.createElement('span');
    widgetEl('live').appendChild(inner);
    inner.addEventListener('contextmenu', (e) => e.preventDefault());
    fireEvent.contextMenu(inner);
    expect(screen.queryByRole('dialog', { name: 'Widget menu' })).toBeNull();
  });
});

// Work Tracker 2094: Continue and Pinned came out "really tall, but really not very wide".
describe('Continue and Pinned at the panel’s width', () => {
  it('share the row in halves, Continue’s preview over its words', async () => {
    await panel();
    const halves = await waitFor(() => {
      const row = document.querySelector('[data-home-top]')!;
      expect(row.querySelector('[data-continue]')).toBeTruthy();
      return [...row.children].map((c) => c.className);
    }, FIRST_OPEN);
    expect(halves).toHaveLength(2);
    for (const c of halves) expect(c).toContain('col-span-6');
    expect(document.querySelector('[data-continue]')!.className).toContain('flex-col');
  });

  it('keep Explorer Home’s shares and look on Home', async () => {
    width = 1366;
    await home(newIndex());
    const spans = await waitFor(() => {
      const row = document.querySelector('[data-home-top]')!;
      expect(row.querySelector('[data-continue]')).toBeTruthy();
      return [...row.children].map((c) => /col-span-\d+/.exec(c.className)![0]);
    }, FIRST_OPEN);
    expect(spans).toEqual(['col-span-7', 'col-span-5']);
    expect(document.querySelector('[data-continue]')!.className).toContain('grid-cols-[');
  });
});

describe('where the panel is narrow', () => {
  it('stacks to one column in Home’s order, and can still be arranged', async () => {
    width = 420;
    const index = await panel();
    expect(document.querySelector('[data-home-width="single"]')).toBeTruthy();
    const order = () =>
      [...document.querySelectorAll<HTMLElement>('[data-widget]')].map((w) => w.dataset.widget);
    expect(order()).toEqual(['continue', 'pinned', 'recent', 'inbox', 'live', 'used']);
    await edit();
    fireEvent.keyDown(await screen.findByRole('button', { name: 'Drag Inbox' }), {
      key: 'ArrowDown',
    });
    fireEvent.click(within(header()).getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(index.home.layout?.side).toEqual(['pinned', 'live', 'inbox', 'used']),
    );
    expect(order()).toEqual(['continue', 'pinned', 'recent', 'live', 'inbox', 'used']);
  });

  it('has no Edit Widgets on a phone’s sheet, its header controls icons of 44 px', async () => {
    width = 390;
    await panel(newIndex(), { layout: 'sheet' });
    expect(screen.queryByRole('button', { name: 'Edit Widgets' })).toBeNull();
    const open = within(header()).getByRole('link', { name: 'Open Explorer' });
    expect(open.className).toContain('min-h-11');
    expect(open.querySelector('.sr-only')?.textContent).toBe('Open Explorer');
  });
});

describe('without a widget menu or a header slot', () => {
  it('keeps the controls over the widgets, and a right-click is the page’s', async () => {
    const index = newIndex();
    render(
      <ExplorerPanel
        app="liveplanner"
        client={index.client}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
      />,
    );
    expect(screen.getByRole('link', { name: 'Open Explorer' }).getAttribute('href')).toBe(
      '/explorer',
    );
    expect(await screen.findByRole('button', { name: 'Edit Widgets' }, FIRST_OPEN)).toBeTruthy();
    const live = widgetEl('live');
    expect(live.hasAttribute('tabindex')).toBe(false);
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    live.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(screen.queryByRole('dialog', { name: 'Widget menu' })).toBeNull();
  });
});

describe('Open Explorer', () => {
  afterEach(() => vi.unstubAllGlobals());

  it("goes to the one Explorer on liveworkspace.app from an app's address, never the app's own", () => {
    vi.stubGlobal('location', { origin: 'https://liveplanner.app', host: 'liveplanner.app' });
    render(<PanelOpenExplorer itemId="item-1" touch={false} />);
    expect(screen.getByRole('link', { name: 'Open Explorer' }).getAttribute('href')).toBe(
      'https://www.liveworkspace.app/explorer?item=item-1&from=liveplanner',
    );
  });
});
