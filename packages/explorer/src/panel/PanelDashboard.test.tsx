// The editors' panel as a mini dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: a
// mini dashboard", Work Tracker 1858): each widget's menu (a right-click, the Menu key, Shift+F10 or Enter, Work Tracker
// 2039) with Customise…, the moves, Add Widget…, Reset Widgets and Remove, This Plan's with the panel's rows, every
// change saved at once per person in this browser, a Remove or a Reset with an Undo; the header's New Plan, Open
// Explorer (Work Tracker 2042) and Edit Widgets (Work Tracker 2053), whose draft the same changes land on, Done saving
// it and Cancel or Escape dropping it; a phone's sheet folding each card to its bar.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { App } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { ExplorerPanel, ExplorerPanelHeaderSlot, type ExplorerPanelProps } from './ExplorerPanel';
import { panelLayoutKey } from './usePanelLayout';
import { TEST_WIDGET_MENU } from '../test/widget-menu-kit';
import { PanelOpenExplorer } from './PanelOpenExplorer';

// Add Widget loads from its own chunk on first open: give a cold runner the time the other lazy dialogs' tests do.
const FIRST_OPEN = { timeout: 5000 };

function panel(over: Partial<ExplorerPanelProps> = {}, app: App = 'liveplanner') {
  const index = createFakeIndex({ items: [makeItem(1)] });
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
        widgetMenu={TEST_WIDGET_MENU}
        {...over}
      />
    </>,
  );
  return index;
}

const header = () => screen.getByTestId('header');
const columns = (): Record<string, (string | undefined)[]> =>
  Object.fromEntries(
    [...document.querySelectorAll<HTMLElement>('[data-panel-column]')].map(
      (c): [string, (string | undefined)[]] => [
        c.dataset.panelColumn ?? '',
        [...c.querySelectorAll<HTMLElement>(':scope > [data-widget]')].map((w) => w.dataset.widget),
      ],
    ),
  );
const saved = (who: string | null = 'user_me') =>
  JSON.parse(localStorage.getItem(panelLayoutKey(who)) ?? 'null') as {
    main: string[];
    side: string[];
  } | null;

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const widgetEl = (id: string) => document.querySelector<HTMLElement>(`[data-widget="${id}"]`)!;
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

describe('the panel dashboard', () => {
  it('opens on the default: Waiting on Me and Comments Here left, Due Soon and Live Now right', () => {
    panel();
    expect(columns()).toEqual({ main: ['waiting', 'comments-here'], side: ['due', 'live'] });
  });

  it("heads Home's Live Now as the dashboard cards beside it are headed (Work Tracker 1868)", async () => {
    panel();
    // Its loading look is a dashboard card already; the widget itself takes the card look once its code lands.
    await waitFor(
      () =>
        expect(screen.getByRole('heading', { name: 'Live Now' }).dataset.headingLook).toBe('card'),
      FIRST_OPEN,
    );
    const live = screen.getByRole('heading', { name: 'Live Now' });
    expect(live.className).toContain('text-[14px] font-semibold');
    expect(live.className).not.toContain('font-extrabold');
  });

  it('holds New Plan, Open Explorer on liveworkspace, then Edit Widgets in the header', () => {
    panel();
    const head = within(header());
    const add = head.getByRole('button', { name: 'New Plan' });
    const open = head.getByRole('link', { name: 'Open Explorer' });
    const edit = head.getByRole('button', { name: 'Edit Widgets' });
    expect(add.compareDocumentPosition(open) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(open.compareDocumentPosition(edit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.querySelector('[data-widget-edit-bar]')).toBeNull();
    // On the place that holds the open plan; jsdom's address is no app's, so the Explorer's own path.
    expect(open.getAttribute('href')).toBe('/explorer?item=item-1');
    // New Plan's ghost look, as Edit Widgets'.
    for (const c of ['text-sm', 'font-medium', 'hover:bg-slate-100'])
      expect(open.className).toContain(c);
  });

  it("opens a widget's menu on a right-click: its name, the moves, Add Widget…, Reset Widgets and Remove", async () => {
    panel();
    const menu = await menuOn('waiting');
    expect(within(menu).getByRole('heading').textContent).toBe('Waiting on Me');
    expect(rowsOf(menu)).toEqual([
      'Move Up',
      'Move Down',
      'Move to Right Column',
      'Add Widget…',
      'Reset Widgets',
      'Remove',
    ]);
    // First in its column, and the layout is the default: nothing to move up, nothing to reset.
    expect(within(menu).getByRole<HTMLButtonElement>('button', { name: 'Move Up' }).disabled).toBe(
      true,
    );
    expect(
      within(menu).getByRole<HTMLButtonElement>('button', { name: 'Reset Widgets' }).disabled,
    ).toBe(true);
    // A widget in the right column moves left.
    press(menu, 'Close');
    expect(rowsOf(await menuOn('live'))).toContain('Move to Left Column');
  });

  it('moves a widget down, across and up, says where, and saves each at once for this person', async () => {
    panel();
    press(await menuOn('waiting'), 'Move Down');
    expect(columns().main).toEqual(['comments-here', 'waiting']);
    expect(screen.getByRole('status').textContent).toBe(
      'Waiting on Me moved to place 2 of 2 in the left column.',
    );
    expect(saved()).toEqual({ main: ['comments-here', 'waiting'], side: ['due', 'live'] });
    press(await menuOn('waiting'), 'Move to Right Column');
    expect(columns()).toEqual({ main: ['comments-here'], side: ['due', 'live', 'waiting'] });
    press(await menuOn('waiting'), 'Move Up');
    expect(columns().side).toEqual(['due', 'waiting', 'live']);
    expect(saved()).toEqual({ main: ['comments-here'], side: ['due', 'waiting', 'live'] });
    // Another person on this browser keeps their own.
    cleanup();
    panel({ viewerId: 'user_sam' });
    expect(columns()).toEqual({ main: ['waiting', 'comments-here'], side: ['due', 'live'] });
  });

  it('removes a widget at once, saying so with an Undo that puts it back where it was', async () => {
    panel();
    press(await menuOn('due'), 'Remove');
    expect(columns().side).toEqual(['live']);
    expect(saved()?.side).toEqual(['live']);
    expect(await screen.findByText('Removed Due Soon.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(columns().side).toEqual(['due', 'live']));
    expect(saved()).toEqual({ main: ['waiting', 'comments-here'], side: ['due', 'live'] });
  });

  it('resets to the default with an Undo, Reset Widgets off while it is the default', async () => {
    localStorage.setItem(panelLayoutKey('user_me'), JSON.stringify({ main: ['live'], side: [] }));
    panel();
    // An empty column is not drawn: the other takes the full width.
    expect(columns()).toEqual({ main: ['live'] });
    const menu = await menuOn('live');
    expect(
      within(menu).getByRole<HTMLButtonElement>('button', { name: 'Reset Widgets' }).disabled,
    ).toBe(false);
    // The only one in its column: neither Up nor Down.
    expect(
      within(menu).getByRole<HTMLButtonElement>('button', { name: 'Move Down' }).disabled,
    ).toBe(true);
    press(menu, 'Reset Widgets');
    expect(columns()).toEqual({ main: ['waiting', 'comments-here'], side: ['due', 'live'] });
    expect(await screen.findByText('Widgets reset to the default.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(columns()).toEqual({ main: ['live'] }));
  });

  it('gives This Plan a menu of the panel’s rows alone: it is always first and never removed', async () => {
    panel();
    fireEvent.contextMenu(document.querySelector<HTMLElement>('[data-panel-this-item]')!, {
      clientX: 5,
      clientY: 5,
    });
    const menu = await screen.findByRole('dialog', { name: 'Widget menu' });
    expect(within(menu).getByRole('heading').textContent).toBe('This Plan');
    expect(rowsOf(menu)).toEqual(['Add Widget…', 'Reset Widgets']);
  });

  it('opens from the keyboard: Enter, Shift+F10 or the Menu key on a widget, which is in the Tab order', async () => {
    panel();
    const waiting = widgetEl('waiting');
    expect(waiting.tabIndex).toBe(0);
    expect(waiting.getAttribute('role')).toBe('group');
    expect(waiting.getAttribute('aria-label')).toBe('Waiting on Me');
    fireEvent.keyDown(waiting, { key: 'Enter' });
    press(await screen.findByRole('dialog', { name: 'Widget menu' }), 'Close');
    fireEvent.keyDown(waiting, { key: 'F10', shiftKey: true });
    press(await screen.findByRole('dialog', { name: 'Widget menu' }), 'Close');
    fireEvent.keyDown(waiting, { key: 'ContextMenu' });
    expect(await screen.findByRole('dialog', { name: 'Widget menu' })).toBeTruthy();
  });

  it('keeps the focus on a widget moved from the keyboard, and moves it to the next after a Remove', async () => {
    panel();
    const waiting = widgetEl('waiting');
    waiting.focus();
    fireEvent.keyDown(waiting, { key: 'Enter' });
    press(await screen.findByRole('dialog', { name: 'Widget menu' }), 'Move Down');
    await waitFor(() => expect(document.activeElement).toBe(widgetEl('waiting')));
    fireEvent.keyDown(widgetEl('waiting'), { key: 'Enter' });
    press(await screen.findByRole('dialog', { name: 'Widget menu' }), 'Remove');
    // The last of the left column: the next is the right column's first.
    await waitFor(() => expect(document.activeElement).toBe(widgetEl('due')));
  });

  it('says so when no widget is left, with Add Widget there and in This Plan’s menu', async () => {
    localStorage.setItem(panelLayoutKey('user_me'), JSON.stringify({ main: [], side: [] }));
    panel();
    const empty = document.querySelector<HTMLElement>('[data-panel-no-widgets]')!;
    expect(empty.textContent).toContain('No widgets here.');
    fireEvent.click(within(empty).getByRole('button', { name: 'Add Widget' }));
    expect(await screen.findByRole('dialog', { name: 'Add Widget' }, FIRST_OPEN)).toBeTruthy();
  });

  it('stands aside for a right-click something inside took (a row’s own menu)', () => {
    panel();
    const inner = document.createElement('span');
    widgetEl('live').appendChild(inner);
    inner.addEventListener('contextmenu', (e) => e.preventDefault());
    fireEvent.contextMenu(inner);
    expect(screen.queryByRole('dialog', { name: 'Widget menu' })).toBeNull();
  });

  it("offers This Item's widgets first in Add Widget, marked New, and adds one at the top of the right column", async () => {
    panel();
    press(await menuOn('live'), 'Add Widget…');
    const dialog = await screen.findByRole('dialog', { name: 'Add Widget' }, FIRST_OPEN);
    expect(
      within(dialog).getByText(
        'Add more to the panel. It lands at the top of the right column. This Item widgets follow whatever you have open.',
      ),
    ).toBeTruthy();
    const headings = within(dialog)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);
    expect(headings[0]).toContain('This Item');
    expect(headings[0]).toContain('New');
    // Comments Here is on the panel already; Here Now is not.
    const comments = dialog.querySelector<HTMLButtonElement>('[data-picker-tile="comments-here"]')!;
    expect(comments.disabled).toBe(true);
    fireEvent.click(dialog.querySelector<HTMLButtonElement>('[data-picker-tile="here-now"]')!);
    await waitFor(() => expect(columns().side?.[0]).toBe('here-now'));
    expect(await screen.findByRole('heading', { name: 'Here Now' })).toBeTruthy();
    expect(saved()?.side[0]).toBe('here-now');
  });

  it("offers Customise… on a Folder widget, which opens Change Folder's picker on it", async () => {
    localStorage.setItem(
      panelLayoutKey('user_me'),
      JSON.stringify({ main: ['folder:fold_1'], side: ['live'] }),
    );
    panel();
    const menu = await menuOn('folder:fold_1');
    expect(rowsOf(menu)[0]).toBe('Customise…');
    press(menu, 'Customise…');
    expect(await screen.findByRole('dialog', { name: /Folder/ }, FIRST_OPEN)).toBeTruthy();
    // Live Now has nothing to customise.
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(rowsOf(await menuOn('live'))).not.toContain('Customise…');
  });

  it("shows an app without an Inbox none of the Inbox's widgets, offers none, and keeps them in the layout", async () => {
    localStorage.setItem(
      panelLayoutKey('user_me'),
      JSON.stringify({ main: ['waiting', 'recent'], side: ['live'] }),
    );
    const index = panel({}, 'livehuddle');
    expect(columns()).toEqual({ main: ['recent'], side: ['live'] });
    press(await menuOn('live'), 'Move to Left Column');
    expect(saved()).toEqual({ main: ['waiting', 'recent', 'live'], side: [] });
    press(await menuOn('live'), 'Add Widget…');
    const dialog = await screen.findByRole('dialog', { name: 'Add Widget' }, FIRST_OPEN);
    for (const id of ['comments-here', 'waiting', 'due', 'cards'])
      expect(dialog.querySelector(`[data-picker-tile="${id}"]`)).toBeNull();
    expect(dialog.querySelector('[data-picker-tile="here-now"]')).toBeTruthy();
    expect(index.count('inbox')).toBe(0);
  });
});

describe('Edit Widgets', () => {
  it('arranges in the header, its hint said, New Plan and Open Explorer away until it ends', async () => {
    panel();
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit Widgets' }));
    const bar = within(header()).getByRole('group', { name: 'Layout' });
    expect(within(bar).getByText('Drag by the grip. Escape leaves without saving.')).toBeTruthy();
    for (const name of ['Reset', 'Add Widget', 'Cancel', 'Done'])
      expect(within(bar).getByRole('button', { name })).toBeTruthy();
    expect(within(header()).queryByRole('button', { name: 'New Plan' })).toBeNull();
    expect(within(header()).queryByRole('link', { name: 'Open Explorer' })).toBeNull();
    // This Plan stays first, on a bar of its own with nothing to move.
    const top = document.querySelector('[data-panel-this-item]')!;
    await waitFor(() =>
      expect(top.querySelector('[data-widget-fixed]')?.textContent).toBe('Always first'),
    );
    expect(within(top as HTMLElement).queryByRole('button', { name: /^Drag/ })).toBeNull();
    // Each widget wears the dashboards' edit bar, named by its column.
    const waiting = widgetEl('waiting');
    expect(await within(waiting).findByRole('button', { name: 'Drag Waiting on Me' })).toBeTruthy();
    expect(within(waiting).getByText('Left column')).toBeTruthy();
    fireEvent.click(within(header()).getByRole('button', { name: 'Done' }));
    expect(await within(header()).findByRole('button', { name: 'New Plan' })).toBeTruthy();
  });

  it('moves a widget with the arrow keys, says where, and saves it on Done for this person', async () => {
    panel();
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit Widgets' }));
    const grip = await screen.findByRole('button', { name: 'Drag Waiting on Me' });
    fireEvent.keyDown(grip, { key: 'ArrowDown' });
    expect(columns().main).toEqual(['comments-here', 'waiting']);
    expect(screen.getByRole('status').textContent).toBe(
      'Waiting on Me moved to place 2 of 2 in the left column.',
    );
    // Left from the left column goes nowhere; Right goes to the end of the right column.
    fireEvent.keyDown(screen.getByRole('button', { name: 'Drag Waiting on Me' }), {
      key: 'ArrowLeft',
    });
    expect(columns().main).toEqual(['comments-here', 'waiting']);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Drag Waiting on Me' }), {
      key: 'ArrowRight',
    });
    expect(columns()).toEqual({ main: ['comments-here'], side: ['due', 'live', 'waiting'] });
    // Nothing is saved until Done.
    expect(saved()).toBeNull();
    fireEvent.click(within(header()).getByRole('button', { name: 'Done' }));
    expect(saved()).toEqual({ main: ['comments-here'], side: ['due', 'live', 'waiting'] });
    expect(within(header()).getByRole('button', { name: 'Edit Widgets' })).toBeTruthy();
  });

  it('removes a widget without a toast, and Cancel or Escape leaves without saving', async () => {
    panel();
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit Widgets' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Due Soon' }));
    expect(columns().side).toEqual(['live']);
    expect(screen.getByRole('status').textContent).toBe('Removed Due Soon.');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    fireEvent.click(within(header()).getByRole('button', { name: 'Cancel' }));
    expect(columns().side).toEqual(['due', 'live']);
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit Widgets' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Live Now' }));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(columns().side).toEqual(['due', 'live']);
    expect(screen.getByRole('status').textContent).toBe('Left without saving.');
    expect(saved()).toBeNull();
  });

  it('resets the draft, Reset off while it is the default, an empty column saying where to drag', async () => {
    localStorage.setItem(panelLayoutKey('user_me'), JSON.stringify({ main: ['live'], side: [] }));
    panel();
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit Widgets' }));
    const reset = within(header()).getByRole<HTMLButtonElement>('button', { name: 'Reset' });
    expect(reset.disabled).toBe(false);
    fireEvent.click(reset);
    expect(columns()).toEqual({ main: ['waiting', 'comments-here'], side: ['due', 'live'] });
    expect(
      within(header()).getByRole<HTMLButtonElement>('button', { name: 'Reset' }).disabled,
    ).toBe(true);
    // Not saved yet: Done saves the default.
    expect(saved()).toEqual({ main: ['live'], side: [] });
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Due Soon' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Live Now' }));
    expect(document.querySelector('[data-empty-column]')?.textContent).toContain(
      'the left column takes the full width',
    );
  });

  it("keeps each widget's menu working on the draft, and Escape closes the menu before arranging", async () => {
    panel();
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit Widgets' }));
    await screen.findByRole('button', { name: 'Drag Waiting on Me' });
    press(await menuOn('waiting'), 'Move to Right Column');
    expect(columns()).toEqual({ main: ['comments-here'], side: ['due', 'live', 'waiting'] });
    expect(saved()).toBeNull();
    // While a menu is open its own Escape (the workbench's ContextMenu) closes it: arranging leaves it alone.
    const menu = await menuOn('due');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    press(menu, 'Close');
    // Still arranging, the draft kept.
    expect(within(header()).getByRole('button', { name: 'Done' })).toBeTruthy();
    expect(columns().side).toEqual(['due', 'live', 'waiting']);
    // A press on a widget's edit bar is its grip's, not the menu's.
    fireEvent.contextMenu(widgetEl('due').querySelector<HTMLElement>('[data-widget-edit-bar]')!, {
      clientX: 5,
      clientY: 5,
    });
    expect(screen.queryByRole('dialog', { name: 'Widget menu' })).toBeNull();
    fireEvent.click(within(header()).getByRole('button', { name: 'Done' }));
    expect(saved()).toEqual({ main: ['comments-here'], side: ['due', 'live', 'waiting'] });
  });
});

describe("the panel on a phone's sheet", () => {
  it('draws New and Open Explorer as icons alone, named in full, 44 px targets', () => {
    panel({ layout: 'sheet', open: true });
    const open = within(header()).getByRole('link', { name: 'Open Explorer' });
    expect(open.className).toContain('min-h-11');
    expect(open.querySelector('.sr-only')?.textContent).toBe('Open Explorer');
  });

  it('folds each card to its bar while arranging, every control 44 px, the controls in the panel', async () => {
    panel({ layout: 'sheet', open: true });
    const edit = within(header()).getByRole('button', { name: 'Edit' });
    expect(edit.className).toContain('min-h-11');
    fireEvent.click(edit);
    // The header keeps no controls; the panel holds them, focus moving to them.
    expect(within(header()).queryByRole('button')).toBeNull();
    const row = document.querySelector<HTMLElement>('[data-panel-edit-row]')!;
    await waitFor(() => expect(row.contains(document.activeElement)).toBe(true));
    for (const name of ['Reset', 'Add Widget', 'Cancel', 'Done'])
      expect(within(row).getByRole('button', { name }).className).toContain('min-h-11');
    expect(
      within(row).getByText('Press and hold a grip to drag. Closing leaves without saving.'),
    ).toBeTruthy();
    // No card bodies, only bars, named by their widget; This Plan kept.
    expect(screen.queryByRole('heading', { name: 'Waiting on Me' })).toBeNull();
    expect(document.querySelector('[data-widget-fixed]')?.textContent).toBe('This Plan · Kept');
    const grip = await screen.findByRole('button', { name: 'Drag Due Soon' });
    expect(grip.className).toContain('pointer-coarse:size-11');
    fireEvent.click(within(row).getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(document.activeElement).toBe(within(header()).getByRole('button', { name: 'Edit' })),
    );
  });
});

describe('without a widget menu or a header slot', () => {
  it('keeps the controls on a row of its own over the widgets, and a right-click is the page’s', async () => {
    const index = createFakeIndex({ items: [] });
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
    const live = widgetEl('live');
    expect(live.hasAttribute('tabindex')).toBe(false);
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    live.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(screen.queryByRole('dialog', { name: 'Widget menu' })).toBeNull();
    await act(async () => {});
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
