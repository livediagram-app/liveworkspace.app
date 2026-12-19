// The editors' panel as a mini dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "The editors' panel: a
// mini dashboard", Work Tracker 1858): Edit Widgets in the header's slot, the dashboards' own edit bars and Add Widget,
// Cancel, Escape, Reset and Done, saved per person in this browser; a phone's sheet folding each card to its bar.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { App } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import { ExplorerPanel, ExplorerPanelHeaderSlot, type ExplorerPanelProps } from './ExplorerPanel';
import { panelLayoutKey } from './usePanelLayout';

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

  it('puts Edit Widgets in the header, and arranging there, its hint said', async () => {
    panel();
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit Widgets' }));
    const bar = within(header()).getByRole('group', { name: 'Layout' });
    expect(within(bar).getByText('Drag by the grip. Escape leaves without saving.')).toBeTruthy();
    for (const name of ['Reset', 'Add Widget', 'Cancel', 'Done'])
      expect(within(bar).getByRole('button', { name })).toBeTruthy();
    // This Plan stays first, on a bar of its own with nothing to move.
    const top = document.querySelector('[data-panel-this-item]')!;
    await waitFor(() =>
      expect(top.querySelector('[data-widget-fixed]')?.textContent).toBe('Always first'),
    );
    expect(within(top as HTMLElement).queryByRole('button', { name: /^Drag/ })).toBeNull();
    // Each widget wears the dashboards' edit bar, named by its column.
    const waiting = document.querySelector<HTMLElement>('[data-widget="waiting"]')!;
    expect(await within(waiting).findByRole('button', { name: 'Drag Waiting on Me' })).toBeTruthy();
    expect(within(waiting).getByText('Left column')).toBeTruthy();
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
    // Another person on this browser keeps their own.
    cleanup();
    panel({ viewerId: 'user_sam' });
    expect(columns()).toEqual({ main: ['waiting', 'comments-here'], side: ['due', 'live'] });
  });

  it('removes a widget, and Cancel or Escape leaves without saving', async () => {
    panel();
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit Widgets' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Due Soon' }));
    expect(columns().side).toEqual(['live']);
    expect(screen.getByRole('status').textContent).toBe('Due Soon removed.');
    fireEvent.click(within(header()).getByRole('button', { name: 'Cancel' }));
    expect(columns().side).toEqual(['due', 'live']);
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit Widgets' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Live Now' }));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(columns().side).toEqual(['due', 'live']);
    expect(screen.getByRole('status').textContent).toBe('Left without saving.');
    expect(saved()).toBeNull();
  });

  it('resets to the default, Reset off while it is the default', async () => {
    localStorage.setItem(panelLayoutKey('user_me'), JSON.stringify({ main: ['live'], side: [] }));
    panel();
    // An empty column is not drawn: the other takes the full width.
    expect(columns()).toEqual({ main: ['live'] });
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit Widgets' }));
    const reset = within(header()).getByRole('button', { name: 'Reset' });
    expect((reset as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(reset);
    expect(columns()).toEqual({ main: ['waiting', 'comments-here'], side: ['due', 'live'] });
    expect(
      within(header()).getByRole<HTMLButtonElement>('button', { name: 'Reset' }).disabled,
    ).toBe(true);
    // An empty column says where to drag while arranging.
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Due Soon' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Live Now' }));
    expect(document.querySelector('[data-empty-column]')?.textContent).toContain(
      'the left column takes the full width',
    );
  });

  it("offers This Item's widgets first in Add Widget, marked New, and adds one at the top of the right column", async () => {
    panel();
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit Widgets' }));
    fireEvent.click(within(header()).getByRole('button', { name: 'Add Widget' }));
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
    fireEvent.click(within(header()).getByRole('button', { name: 'Done' }));
    expect(saved()?.side[0]).toBe('here-now');
  });

  it("shows an app without an Inbox none of the Inbox's widgets, offers none, and keeps them in the layout", async () => {
    localStorage.setItem(
      panelLayoutKey('user_me'),
      JSON.stringify({ main: ['waiting', 'recent'], side: ['live'] }),
    );
    const index = panel({}, 'livehuddle');
    expect(columns()).toEqual({ main: ['recent'], side: ['live'] });
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit Widgets' }));
    fireEvent.keyDown(await screen.findByRole('button', { name: 'Drag Live Now' }), {
      key: 'ArrowLeft',
    });
    fireEvent.click(within(header()).getByRole('button', { name: 'Add Widget' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Widget' }, FIRST_OPEN);
    for (const id of ['comments-here', 'waiting', 'due', 'cards'])
      expect(dialog.querySelector(`[data-picker-tile="${id}"]`)).toBeNull();
    expect(dialog.querySelector('[data-picker-tile="here-now"]')).toBeTruthy();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add Widget' })).toBeNull());
    fireEvent.click(within(header()).getByRole('button', { name: 'Done' }));
    expect(saved()).toEqual({ main: ['waiting', 'recent', 'live'], side: [] });
    expect(index.count('inbox')).toBe(0);
  });
});

describe("the panel on a phone's sheet", () => {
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
    expect(within(grip.closest<HTMLElement>('[data-widget]')!).getByText('Due Soon')).toBeTruthy();
    fireEvent.click(within(row).getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(document.activeElement).toBe(within(header()).getByRole('button', { name: 'Edit' })),
    );
  });
});

describe('without a header slot', () => {
  it('keeps Edit Widgets on a row of its own over the widgets', async () => {
    const index = createFakeIndex({ items: [] });
    render(
      <ExplorerPanel
        app="liveplanner"
        client={index.client}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
      />,
    );
    const row = document.querySelector<HTMLElement>('[data-panel-edit-row]')!;
    fireEvent.click(within(row).getByRole('button', { name: 'Edit Widgets' }));
    expect(await within(row).findByRole('button', { name: 'Done' })).toBeTruthy();
    // A guest keeps theirs too.
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Live Now' }));
    fireEvent.click(within(row).getByRole('button', { name: 'Done' }));
    expect(saved(null)).toEqual({ main: ['waiting', 'comments-here'], side: ['due'] });
    await act(async () => {});
  });
});
