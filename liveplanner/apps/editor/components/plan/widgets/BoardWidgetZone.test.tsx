// @vitest-environment jsdom
import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { planPalette } from '../plan-palette';
import { BoardWidgetZone } from './BoardWidgetZone';
import { widgetSlotAt } from '@/hooks/plan/widget-slot';
import type { BoardField, BoardWidgetId } from '@liveplanner/items';
import { LONG_PRESS_MS } from '@liveworkspace/workbench/hooks/ui/useLongPress';
import { VIEW_ON_BOARD } from './FieldWidgetCustomise';
import { BOARD_WIDGET_INFO } from '@liveplanner/plan-art';
import { resolveEditorCapabilities } from '@/lib/editor-capabilities';

// docs/specs/026-plan/board-widgets.md "The widget menu": a widget is customised or taken off from its own menu (a
// right-click, a long press, Enter or Shift+F10 on it); there is no pencil, no edit mode and no × on the widgets.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const labelOf = (id: BoardWidgetId) =>
  id in BOARD_WIDGET_INFO
    ? BOARD_WIDGET_INFO[id as keyof typeof BOARD_WIDGET_INFO].label
    : id === BUDGET_SUM
      ? 'Budget Sum'
      : id;

const BUDGET_SUM = 'field:sum:f-budget' as const;
const BUDGET_AVERAGE = 'field:average:f-budget' as const;
const budget: BoardField = {
  def: { id: 'f-budget', label: 'Budget', kind: 'currency' },
  types: [],
};

// `_selected`: whether the board is selected, which the zone no longer reads (every case holds both ways).
function show(
  _selected: boolean,
  canEdit = true,
  widgets: BoardWidgetId[] = ['count', 'filter'],
  extra: { onRemove?: (kind: BoardWidgetId) => void; fields?: BoardField[] } = {},
) {
  const onChange = vi.fn();
  const props = {
    canEdit,
    palette: planPalette('light', {}),
    onChange,
    labelOf,
    render: (kind: BoardWidgetId) => <span>{kind}</span>,
    ...extra,
  };
  const view = render(<BoardWidgetZone widgets={widgets} {...props} />);
  const rerender = (next: BoardWidgetId[]) =>
    view.rerender(<BoardWidgetZone widgets={next} {...props} />);
  return Object.assign(onChange, { rerender });
}

const widget = (name: string) => screen.getByRole('listitem', { name: `${name} widget` });
const menu = () => screen.queryByRole('dialog', { name: 'Widget menu' });
const rightClick = (name: string) =>
  fireEvent.contextMenu(widget(name), { clientX: 40, clientY: 20 });

describe('BoardWidgetZone widget menu', () => {
  it('has no pencil, no edit mode and no × on any widget', () => {
    show(false);
    expect(screen.queryByRole('button', { name: 'Edit Widgets' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Remove / })).toBeNull();
  });

  // Work Tracker 2053 (owner, 2026-12-29: "the board was meant to also keep the + button to add a widget"): the + stays
  // at the zone's end, after the widgets, with each widget's right-click menu beside it; only an Editor's.
  it('keeps the + after the widgets, opening the gallery, with the widget menu alongside', async () => {
    show(false);
    const add = screen.getByRole('button', { name: 'Add a widget' });
    const row = screen.getByRole('list', { name: 'Board widgets' });
    expect(row.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    rightClick('Item Count');
    expect(await screen.findByRole('dialog', { name: 'Widget menu' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add a widget' })).toBe(add);
    cleanup();
    show(false, false);
    expect(screen.queryByRole('button', { name: 'Add a widget' })).toBeNull();
  });

  it('opens on a right-click, naming the widget, and keeps the board and browser menus out', async () => {
    show(false);
    const event = createEvent.contextMenu(widget('Item Count'), { clientX: 40, clientY: 20 });
    const outer = vi.fn();
    document.addEventListener('contextmenu', outer);
    fireEvent(widget('Item Count'), event);
    document.removeEventListener('contextmenu', outer);
    expect(event.defaultPrevented).toBe(true);
    expect(outer).not.toHaveBeenCalled();
    const open = await screen.findByRole('dialog', { name: 'Widget menu' });
    expect(within(open).getByText('Item Count')).toBeTruthy();
    expect(within(open).getByRole('button', { name: 'Remove' })).toBeTruthy();
  });

  it('offers no Customise on a widget with nothing to customise', async () => {
    show(false);
    rightClick('Item Count');
    const open = await screen.findByRole('dialog', { name: 'Widget menu' });
    expect(within(open).queryByRole('button', { name: 'Customise…' })).toBeNull();
  });

  it("keeps the browser's text menu in the Filter's words", () => {
    render(
      <BoardWidgetZone
        widgets={['filter']}
        canEdit
        palette={planPalette('light', {})}
        onChange={vi.fn()}
        labelOf={labelOf}
        render={() => <input aria-label="Filter cards" />}
      />,
    );
    const input = screen.getAllByRole('textbox', { name: 'Filter cards' })[0]!;
    const event = createEvent.contextMenu(input);
    fireEvent(input, event);
    expect(event.defaultPrevented).toBe(false);
    expect(menu()).toBeNull();
  });

  it('takes a widget off with Remove', async () => {
    const onChange = show(false);
    rightClick('Item Count');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(onChange).toHaveBeenCalledWith(['filter']);
    expect(menu()).toBeNull();
  });

  it('hands Remove to onRemove, which offers the Undo', async () => {
    const onRemove = vi.fn();
    const onChange = show(false, true, ['count', 'filter'], { onRemove });
    rightClick('Filter');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(onRemove).toHaveBeenCalledWith('filter');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('opens from the keyboard with Enter or Shift+F10, and moves the focus on after Remove', async () => {
    const onChange = show(false, true, ['count', 'filter', 'progress']);
    const count = widget('Item Count');
    count.focus();
    fireEvent.keyDown(count, { key: 'Enter' });
    expect(await screen.findByRole('dialog', { name: 'Widget menu' })).toBeTruthy();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await waitFor(() => expect(menu()).toBeNull());
    fireEvent.keyDown(count, { key: 'F10', shiftKey: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(onChange).toHaveBeenCalledWith(['filter', 'progress']);
    onChange.rerender(['filter', 'progress']);
    expect(document.activeElement).toBe(widget('Filter'));
  });

  it('reaches Remove by the arrow keys, and Remove from there moves the focus to the next widget', async () => {
    const onChange = show(false, true, ['count', 'filter', 'progress']);
    const count = widget('Item Count');
    count.focus();
    fireEvent.keyDown(count, { key: 'Enter' });
    await screen.findByRole('dialog', { name: 'Widget menu' });
    const remove = screen.getByRole<HTMLButtonElement>('button', { name: 'Remove' });
    // Item Count has no Customise: Remove is the one row, and the arrows wrap onto it.
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(remove);
    fireEvent.click(remove);
    expect(onChange).toHaveBeenCalledWith(['filter', 'progress']);
    onChange.rerender(['filter', 'progress']);
    expect(document.activeElement).toBe(widget('Filter'));
  });

  it('opens on a touch long press, and a short tap or a finger that moves opens nothing', async () => {
    vi.useFakeTimers();
    show(false);
    const count = widget('Item Count');
    fireEvent.pointerDown(count, {
      pointerType: 'touch',
      isPrimary: true,
      button: 0,
      clientX: 10,
      clientY: 10,
    });
    fireEvent.pointerUp(window, { pointerType: 'touch' });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    expect(menu()).toBeNull();
    fireEvent.pointerDown(count, {
      pointerType: 'touch',
      isPrimary: true,
      button: 0,
      clientX: 10,
      clientY: 10,
    });
    fireEvent.pointerMove(window, {
      pointerType: 'touch',
      isPrimary: true,
      clientX: 60,
      clientY: 10,
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    expect(menu()).toBeNull();
    fireEvent.pointerDown(count, {
      pointerType: 'touch',
      isPrimary: true,
      button: 0,
      clientX: 10,
      clientY: 10,
    });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    expect(menu()).toBeTruthy();
    // The press did not start a reorder: lifting moves nothing.
    fireEvent.pointerUp(count, { pointerType: 'touch' });
  });

  it('customises a field widget in a popover: its views, the one on the board turned off', async () => {
    const onChange = show(false, true, ['count', BUDGET_SUM, BUDGET_AVERAGE], {
      fields: [budget],
    });
    rightClick('Budget Sum');
    fireEvent.click(await screen.findByRole('button', { name: 'Customise…' }));
    const pop = await screen.findByRole('dialog', { name: 'Customise Budget Sum' });
    const group = within(pop).getByRole('radiogroup', { name: 'Show As' });
    expect(within(group).getByRole('radio', { name: /Sum/ }).getAttribute('aria-checked')).toBe(
      'true',
    );
    const average = within(group).getByRole<HTMLButtonElement>('radio', { name: /Average/ });
    expect(average.disabled).toBe(true);
    expect(within(pop).getByText(VIEW_ON_BOARD)).toBeTruthy();
    fireEvent.click(within(group).getByRole('radio', { name: /Range/ }));
    expect(onChange).toHaveBeenCalledWith(['count', 'field:range:f-budget', BUDGET_AVERAGE]);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Customise/ })).toBeNull());
  });

  it('offers no Customise on a field widget whose field is gone', async () => {
    show(false, true, ['count', BUDGET_SUM], { fields: [] });
    rightClick('Budget Sum');
    const open = await screen.findByRole('dialog', { name: 'Widget menu' });
    expect(within(open).queryByRole('button', { name: 'Customise…' })).toBeNull();
  });

  it('still takes a focused widget off with Delete, moving the focus to the next widget', () => {
    const onChange = show(false);
    const count = widget('Item Count');
    count.focus();
    fireEvent.keyDown(count, { key: 'Delete' });
    expect(onChange).toHaveBeenCalledWith(['filter']);
    expect(document.activeElement).not.toBe(count);
    onChange.rerender(['filter']);
    expect(document.activeElement).toBe(widget('Filter'));
  });

  it("waits for this person's own removal when a peer's change lands first", () => {
    const onChange = show(false, true, ['count', 'filter', 'progress']);
    widget('Item Count').focus();
    fireEvent.keyDown(widget('Item Count'), { key: 'Delete' });
    onChange.rerender(['count', 'filter']);
    expect(document.activeElement).toBe(document.body);
    onChange.rerender(['filter']);
    expect(document.activeElement).toBe(widget('Filter'));
  });

  it('moves the focus to Add Widgets when the last widget goes, on an unselected board too', () => {
    const onChange = show(false, true, ['count']);
    widget('Item Count').focus();
    fireEvent.keyDown(widget('Item Count'), { key: 'Delete' });
    onChange.rerender([]);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add Widgets' }));
  });

  it('closes the menu when a peer takes its widget off', async () => {
    const onChange = show(false);
    rightClick('Item Count');
    await screen.findByRole('dialog', { name: 'Widget menu' });
    onChange.rerender(['filter']);
    await waitFor(() => expect(menu()).toBeNull());
  });

  // docs/specs/013-workspace/share-roles.md: widgets are board structure, so only an Editor changes them (the editor's
  // canEdit is !isReadOnly, and only an edit link is not read-only). A Participant or Viewer's right-click goes on
  // to whatever it opened before, and a long press opens nothing of the zone's.
  it.each([
    ['edit', true],
    ['participate', false],
    ['view', false],
  ] as const)('a %s link opens the widget menu: %s', async (role, offered) => {
    show(true, resolveEditorCapabilities({ level: role, adderKey: 'k' }).level === 'edit');
    const target = screen.getAllByText('count')[0]!;
    const event = createEvent.contextMenu(target, { clientX: 40, clientY: 20 });
    fireEvent(target, event);
    expect(event.defaultPrevented).toBe(offered);
    if (offered) expect(await screen.findByRole('dialog', { name: 'Widget menu' })).toBeTruthy();
    else expect(menu()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Customise…' })).toBeNull();
  });
});

// docs/specs/026-plan/board-widgets.md "The widget gallery": the + opens every widget, those on the board On Board.
describe('BoardWidgetZone +', () => {
  it('shows the widgets on the board On Board, adds one picked at the end and stays open', () => {
    const onChange = show(true);
    fireEvent.click(screen.getByRole('button', { name: 'Add a widget' }));
    const on = screen.getByRole('button', { name: 'Remove Item Count' });
    expect(on.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Add Completion' }));
    expect(onChange).toHaveBeenCalledWith(['count', 'filter', 'progress']);
    expect(screen.getByRole('dialog', { name: 'Add a Widget' })).toBeTruthy();
    fireEvent.click(on);
    expect(onChange).toHaveBeenLastCalledWith(['filter']);
    // The + again closes it.
    fireEvent.click(screen.getByRole('button', { name: 'Add a widget' }));
    expect(screen.queryByRole('dialog', { name: 'Add a Widget' })).toBeNull();
  });

  // The gallery is a dialog (a search, a rail and tiles), not a menu: a screen reader told "menu" expects menu items
  // and arrow keys from the button.
  it('says the + opens a dialog', () => {
    show(true);
    const add = screen.getByRole('button', { name: 'Add a widget' });
    expect(add.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(add);
    expect(screen.getByRole('dialog', { name: 'Add a Widget' })).toBeTruthy();
  });

  it('works out For You only as the gallery opens', () => {
    const suggest = vi.fn(() => [
      { id: 'due' as const, score: 1, reason: '3 cards have due dates' },
    ]);
    render(
      <BoardWidgetZone
        widgets={['count']}
        canEdit
        palette={planPalette('light', {})}
        onChange={vi.fn()}
        labelOf={labelOf}
        suggest={suggest}
        render={(kind) => <span>{kind}</span>}
      />,
    );
    expect(suggest).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Add a widget' }));
    expect(suggest).toHaveBeenCalledTimes(1);
    expect(screen.getByText('3 cards have due dates')).toBeTruthy();
  });

  it('names each section in a line that meets AA contrast in both themes', () => {
    show(true);
    fireEvent.click(screen.getByRole('button', { name: 'Add a widget' }));
    const lines = document.querySelectorAll('[data-group-line]');
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(line.className).toContain('text-slate-500');
      expect(line.className).toContain('dark:text-slate-400');
    }
  });

  it('narrows the gallery to a search, and says when nothing matches', () => {
    show(true);
    fireEvent.click(screen.getByRole('button', { name: 'Add a widget' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find a widget' }), {
      target: { value: 'votes' },
    });
    expect(screen.getByRole('button', { name: 'Add Top Voted' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Widget sections' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add Completion' })).toBeNull();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find a widget' }), {
      target: { value: 'zzz' },
    });
    expect(screen.getByRole('status').textContent).toMatch(/^No widgets match/);
  });
});

describe('WIDGET_GROUPS', () => {
  it('holds every widget kind exactly once', async () => {
    const { WIDGET_GROUPS } = await import('./widget-gallery-model');
    const { BOARD_WIDGET_KINDS } = await import('@liveplanner/items');
    const all = WIDGET_GROUPS.flatMap((g) => g.kinds);
    expect([...all].sort()).toEqual([...BOARD_WIDGET_KINDS].sort());
  });
});

// The reorder's landmark: the place before the first widget whose middle is right of the point.
describe('widgetSlotAt', () => {
  it('counts the widgets left of the point, skipping the dragged one', () => {
    const zone = document.createElement('div');
    for (const [i, id] of ['a', 'b', 'c'].entries()) {
      const el = document.createElement('div');
      el.dataset.widget = id;
      el.getBoundingClientRect = () => ({ left: i * 100, width: 80 }) as DOMRect;
      zone.append(el);
    }
    expect(widgetSlotAt(zone, 0)).toBe(0);
    expect(widgetSlotAt(zone, 150)).toBe(2);
    expect(widgetSlotAt(zone, 500)).toBe(3);
    expect(widgetSlotAt(zone, 150, 'a')).toBe(2);
  });
});

// docs/specs/026-plan/board-widgets.md "Header widgets": a board with no widgets shows Add Widgets to someone who may
// edit, selected or not, and it opens the Add Widget panel.
describe('BoardWidgetZone, empty', () => {
  const empty = (canEdit = true) =>
    render(
      <BoardWidgetZone
        widgets={[]}
        canEdit={canEdit}
        palette={planPalette('light', {})}
        onChange={vi.fn()}
        labelOf={labelOf}
        render={(kind) => <span>{kind}</span>}
      />,
    );

  it('shows Add Widgets, which opens and closes the Add Widget panel', () => {
    empty();
    const add = screen.getByRole('button', { name: 'Add Widgets' });
    expect(add.getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(add);
    expect(add.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('dialog', { name: 'Add a Widget' })).toBeTruthy();
    fireEvent.click(add);
    expect(screen.queryByRole('dialog', { name: 'Add a Widget' })).toBeNull();
  });

  // Work Tracker 1852: adding the first widget swapped Add Widgets for the +, and the gallery, hung from a button no
  // longer in the page, fell to the screen's top left corner. They are one button now, so the gallery stays.
  it('keeps the gallery open, in place and focused as the first widget lands, the next ones and the last goes', async () => {
    const onChange = show(true, true, []);
    const add = screen.getByRole('button', { name: 'Add Widgets' });
    fireEvent.click(add);
    const gallery = await screen.findByRole('dialog', { name: 'Add a Widget' });
    const tile = screen.getByRole('button', { name: 'Add Filter' });
    tile.focus();
    fireEvent.click(tile);
    expect(onChange).toHaveBeenLastCalledWith(['filter']);
    for (const next of [['filter'], ['filter', 'count'], ['filter'], []] as BoardWidgetId[][]) {
      onChange.rerender(next);
      // The same button and the same gallery, still open, the focus still in it.
      expect(document.querySelector('button[data-widget-add]')).toBe(add);
      expect(add.getAttribute('aria-expanded')).toBe('true');
      expect(screen.getByRole('dialog', { name: 'Add a Widget' })).toBe(gallery);
      expect(gallery.contains(document.activeElement)).toBe(true);
    }
    // Empty again, it reads Add Widgets; with a widget, the + "Add a widget".
    expect(add.textContent).toContain('Add Widgets');
    onChange.rerender(['filter']);
    expect(add.getAttribute('aria-label')).toBe('Add a widget');
    // Escape closes it and hands the focus back to the +.
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Add a Widget' })).toBeNull();
    expect(document.activeElement).toBe(add);
  });

  it('closes the gallery when the + goes, so it never hangs from nothing', async () => {
    const props = {
      palette: planPalette('light', {}),
      onChange: vi.fn(),
      labelOf,
      render: (kind: BoardWidgetId) => <span>{kind}</span>,
    };
    const view = render(<BoardWidgetZone widgets={[]} canEdit {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Widgets' }));
    expect(await screen.findByRole('dialog', { name: 'Add a Widget' })).toBeTruthy();
    view.rerender(<BoardWidgetZone widgets={[]} canEdit={false} {...props} />);
    expect(screen.queryByRole('dialog', { name: 'Add a Widget' })).toBeNull();
  });

  it('offers nothing to someone who may not edit', () => {
    empty(false);
    expect(screen.queryByRole('button', { name: 'Add Widgets' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add a widget' })).toBeNull();
  });
});

// board-widgets.md "Reorder": a focused widget moves with Alt+← and Alt+→, and the keyboard stays on it.
describe('BoardWidgetZone keyboard reorder', () => {
  const widget = (name: string) => screen.getByRole('listitem', { name: `${name} widget` });
  it.each([
    ['ArrowRight', ['count', 'filter', 'progress'], 'count', ['filter', 'count', 'progress']],
    ['ArrowLeft', ['count', 'filter', 'progress'], 'filter', ['filter', 'count', 'progress']],
  ] as const)('Alt+%s keeps the focus on the moved widget', (key, before, moved, after) => {
    const onChange = show(false, true, [...before]);
    const el = widget(labelOf(moved));
    el.focus();
    fireEvent.keyDown(el, { key, altKey: true });
    expect(onChange).toHaveBeenCalledWith(after);
    onChange.rerender([...after]);
    expect(document.activeElement).toBe(widget(labelOf(moved)));
  });

  it('changes nothing at the end of the row, and keeps the focus there', () => {
    const onChange = show(false, true, ['count', 'filter']);
    const el = widget(labelOf('filter'));
    el.focus();
    fireEvent.keyDown(el, { key: 'ArrowRight', altKey: true });
    expect(onChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(el);
  });
});
