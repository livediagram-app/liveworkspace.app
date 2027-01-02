// @vitest-environment jsdom
// Quick Pick on the category bar (docs/specs/007-editor/toolbar-layout.md "Quick Pick", Work Tracker 1923): five
// fixed slots straight after the selection mode, the starters until something is used, a use counted once its element
// lands, newest first, the oldest dropping off, no duplicates, and each mode its own.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Element, EditorMode } from '@livediagram/document';
import { EditorModeProvider } from '@/components/chrome/editor-mode/editor-mode-context';
import type { PendingDraw } from '@/lib/draw-mode';
import { PALETTE_DND_MIME } from '@/lib/dnd-mime';
import { quickPickKey, resetQuickPicks } from '@/lib/quick-pick';
import { PALETTE_ADD_HANDLER_KEYS, type PaletteAddHandlers } from './palette-add-handlers';
import type { PaletteTileActions } from './PaletteTileGrid';
import type { PaletteTileDef } from './palette-tile-defs';
import { QuickPick } from './QuickPick';
import { ToolbarPalette } from './ToolbarPalette';

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  localStorage.clear();
  resetQuickPicks();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanup();
  localStorage.clear();
  resetQuickPicks();
});

// A tab with `n` elements: Quick Pick reads only their ids.
const elements = (n: number, tabId = 't') =>
  Array.from({ length: n }, (_, i) => ({ id: `${tabId}-${i}` }) as Element);

function show({
  mode = 'diagram',
  pendingDraw = null,
  count = 0,
  esBoard = false,
}: {
  mode?: EditorMode;
  pendingDraw?: PendingDraw | null;
  count?: number;
  esBoard?: boolean;
} = {}) {
  const h = Object.fromEntries(
    PALETTE_ADD_HANDLER_KEYS.map((k) => [k, vi.fn()]),
  ) as unknown as PaletteAddHandlers;
  const ui = (p: { pendingDraw: PendingDraw | null; count: number; tabId?: string }) => (
    <EditorModeProvider value={{ mode, setMode: vi.fn(), canSwitch: true, canEdit: true }}>
      <ToolbarPalette
        canvasTool="select"
        onSetCanvasTool={vi.fn()}
        canvasEmpty={false}
        pendingDraw={p.pendingDraw}
        tabElements={elements(p.count, p.tabId)}
        tabId={p.tabId ?? 't'}
        esBoard={esBoard}
        {...h}
      />
    </EditorModeProvider>
  );
  const view = render(ui({ pendingDraw, count }));
  let state: { pendingDraw: PendingDraw | null; count: number; tabId?: string } = {
    pendingDraw,
    count,
  };
  // The editor re-rendering the palette: something armed, an element landed.
  const update = (next: Partial<typeof state>) => {
    state = { ...state, ...next };
    view.rerender(ui(state));
  };
  return { h, update };
}

const quickPick = () => screen.queryByRole('group', { name: 'Quick Pick' });
const picks = () =>
  [...quickPick()!.querySelectorAll<HTMLElement>('[data-quick-pick-tile]')].map(
    (t) => t.dataset.quickPickTile,
  );
const pick = (name: string) => within(quickPick()!).getByRole('button', { name });
const settle = () =>
  act(() => {
    vi.advanceTimersByTime(200);
  });

describe('Quick Pick', () => {
  it('sits straight after the selection mode, before the first category, with the starters', () => {
    show();
    expect(picks()).toEqual([
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'tools:arrow',
      'tools:shape-pen',
    ]);
    const bar = screen.getByRole('toolbar', { name: 'Palette categories' });
    // The picks lead the bar's row; the first category comes after them.
    expect(bar.firstElementChild).toBe(quickPick());
    const first = bar.querySelector('[data-category-bar-button]')!;
    expect(quickPick()!.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    // The selection mode comes before them.
    const mode = screen.getByRole('button', { name: /Selection mode/ });
    expect(mode.compareDocumentPosition(quickPick()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('shows each pick as the strip’s tile, its key in the corner and its name kept', () => {
    show();
    expect(pick('Add Square').textContent).toContain('R');
    expect(pick('Add Circle').textContent).toContain('O');
    expect(pick('Add Diamond').textContent).toContain('D');
    expect(pick('Add Arrow').textContent).toContain('A');
    expect(pick('Shape Pen').textContent).toContain('6');
  });

  // On a phone the top row's card grows its 36px items (`w-9`) to 44px; a pick keeps the strip tile's 32px
  // (`w-[36px] phone:w-8`), so all five fit at rest beside the selection mode. Its key, as every strip tile's, is not
  // drawn on a touch screen.
  it('keeps each pick the strip tile’s width on a phone, out of the top row’s 44px growth', () => {
    show();
    const square = pick('Add Square');
    expect(square.className).toMatch(/(^|\s)w-\[36px\](\s|$)/);
    expect(square.className).toMatch(/\bphone:w-8\b/);
    expect(square.className).not.toMatch(/(^|\s)w-9(\s|$)/);
    const key = [...square.querySelectorAll('[aria-hidden]')].find((n) => n.textContent === 'R');
    expect(key?.textContent).toBe('R');
    expect(key?.className).toMatch(/\bpointer-coarse:hidden\b/);
  });

  // The tray (Work Tracker 2072): the theme's own ramp, a step lighter than an armed pick, in light and dark.
  it('sets the picks on one soft tray in the brand ramp, in place of a divider', () => {
    show();
    const tray = quickPick()!.className.split(/\s+/);
    expect(tray).toEqual(
      expect.arrayContaining([
        'bg-brand-50/60',
        'ring-brand-100',
        'dark:bg-brand-500/[0.08]',
        'dark:ring-brand-500/20',
      ]),
    );
    // Nothing between the tray and the first category.
    expect(quickPick()!.nextElementSibling?.hasAttribute('data-category-bar-button')).toBe(true);
  });

  it('keeps an armed pick and a hovered one apart from the tray', () => {
    show({ pendingDraw: { type: 'shape', kind: 'circle' } });
    const armed = pick('Add Circle');
    expect(armed.getAttribute('aria-pressed')).toBe('true');
    expect(armed.className).toMatch(/(^|\s)bg-brand-100(\s|$)/);
    expect(armed.className).toMatch(/(^|\s)ring-brand-300(\s|$)/);
    // The strip's grey hover disappears on the tint: a pick hovers in the ramp.
    const rest = pick('Add Square');
    expect(rest.className).toContain('enabled:hover:bg-brand-100/60');
    expect(rest.className).not.toContain('hover:bg-slate-100');
  });

  it('wraps however many picks there are, and is not drawn with none', () => {
    const props = {
      actions: {} as PaletteTileActions,
      pendingDraw: null,
      onRemove: vi.fn(),
    };
    const tile = (id: string): PaletteTileDef => ({
      id,
      label: `Add ${id}`,
      description: id,
      section: 'shapes',
      icon: null,
      action: { type: 'text' },
    });
    const view = render(<QuickPick picks={[tile('One'), tile('Two')]} {...props} />);
    expect(picks()).toEqual(['One', 'Two']);
    view.rerender(<QuickPick picks={[]} {...props} />);
    expect(view.container.childElementCount).toBe(0);
  });

  it('starts Workshop with a Sticky Note in the Shape Pen’s slot', () => {
    show({ mode: 'workshop' });
    expect(picks()).toEqual([
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'tools:arrow',
      'tools:sticky',
    ]);
  });

  it('is not on an event-storming board or in a mode with no category bar', () => {
    show({ esBoard: true });
    expect(quickPick()).toBeNull();
    cleanup();
    show({ mode: 'draw' });
    expect(quickPick()).toBeNull();
  });

  it('places as its tile does: a press arms it, a drag carries it', () => {
    const { h } = show();
    fireEvent.click(pick('Add Circle'));
    expect(h.onAddShape).toHaveBeenCalledWith(
      'circle',
      expect.objectContaining({ name: 'Circle' }),
    );
    fireEvent.click(pick('Shape Pen'));
    expect(h.onBeginShapePen).toHaveBeenCalled();
    expect(pick('Add Square').getAttribute('draggable')).toBe('true');
  });

  it('puts an element first once it lands, from any category, not on the press', () => {
    const { update } = show();
    // Cylinder, pressed in the Shapes gallery: armed, nothing landed yet.
    fireEvent.click(screen.getByRole('button', { name: 'Shapes' }), { detail: 1 });
    const rail = screen.getByRole('navigation', { name: 'shapes groups' });
    fireEvent.click(within(rail).getByRole('button', { name: /^Flowchart/ }));
    // Fake timers: the switch renders in the click's own act, so the tile is there at once.
    fireEvent.click(screen.getByRole('button', { name: 'Add Cylinder' }));
    update({ pendingDraw: { type: 'shape', kind: 'cylinder', name: 'Cylinder' } });
    expect(picks()[0]).toBe('shapes:square');
    // It lands.
    update({ pendingDraw: null, count: 1 });
    expect(picks()).toEqual([
      'shapes:cylinder',
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'tools:arrow',
    ]);
    expect(JSON.parse(localStorage.getItem(quickPickKey('diagram'))!)).toEqual(['shapes:cylinder']);
  });

  it('counts nothing for a press put down again', () => {
    const { update } = show();
    fireEvent.click(pick('Add Diamond'));
    update({ pendingDraw: { type: 'shape', kind: 'diamond', name: 'Diamond' } });
    update({ pendingDraw: null });
    // Something else lands later (a paste): not the diamond.
    update({ count: 1 });
    expect(localStorage.getItem(quickPickKey('diagram'))).toBeNull();
  });

  it('counts a tile armed by its key, as it lands', () => {
    const { update } = show();
    update({ pendingDraw: { type: 'text' } });
    update({ pendingDraw: null, count: 1 });
    expect(picks()[0]).toBe('tools:text');
  });

  it('moves one already there to the front, never twice, and nothing drops off', () => {
    const { update } = show();
    fireEvent.click(pick('Add Arrow'));
    update({ pendingDraw: { type: 'arrow' } });
    update({ pendingDraw: null, count: 1 });
    expect(picks()).toEqual([
      'tools:arrow',
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'tools:shape-pen',
    ]);
  });

  it('keeps up to five, newest first, the one used longest ago dropping off', () => {
    const { update } = show();
    const used: [PendingDraw, string][] = [
      [{ type: 'text' }, 'tools:text'],
      [{ type: 'table' }, 'tools:table'],
      [{ type: 'shape', kind: 'cylinder' }, 'shapes:cylinder'],
      [{ type: 'shape', kind: 'star' }, 'shapes:star'],
      [{ type: 'shape', kind: 'hexagon' }, 'shapes:hexagon'],
      [{ type: 'shape', kind: 'cloud' }, 'shapes:cloud'],
    ];
    let count = 0;
    for (const [pendingDraw] of used) {
      update({ pendingDraw });
      update({ pendingDraw: null, count: ++count });
    }
    expect(picks()).toEqual([
      'shapes:cloud',
      'shapes:hexagon',
      'shapes:star',
      'shapes:cylinder',
      'tools:table',
    ]);
  });

  it('counts a tile dragged out of the palette once it lands, and not a drag let go elsewhere', () => {
    const { update } = show();
    const data = new Map([[PALETTE_DND_MIME, 'star']]);
    const dataTransfer = {
      getData: (t: string) => data.get(t) ?? '',
      setData: (t: string, v: string) => data.set(t, v),
    };
    const root = document.querySelector('[data-toolbar-palette]')!;
    fireEvent.dragStart(root, { dataTransfer });
    fireEvent.drop(document.body, { dataTransfer });
    update({ count: 1 });
    fireEvent.dragEnd(root);
    settle();
    expect(picks()[0]).toBe('shapes:star');
    // A drag let go off the canvas: nothing lands, and a later element is not it.
    data.set(PALETTE_DND_MIME, 'cloud');
    fireEvent.dragStart(root, { dataTransfer });
    fireEvent.dragEnd(root);
    settle();
    update({ count: 2 });
    expect(picks()[0]).toBe('shapes:star');
  });

  it('counts nothing for an element that arrives another way while a tile is in hand', () => {
    const { update } = show({ count: 1 });
    const stored = () => localStorage.getItem(quickPickKey('diagram'));
    // Armed, and a collaborator's element comes in.
    update({ pendingDraw: { type: 'text' } });
    update({ count: 2 });
    expect(stored()).toBeNull();
    // An undo takes one away and brings it back as the tool is put down.
    update({ count: 1 });
    update({ pendingDraw: null, count: 2 });
    expect(stored()).toBeNull();
    // Another tab, with more on it, opened as the tool is put down.
    update({ pendingDraw: { type: 'text' } });
    update({ pendingDraw: null, count: 5, tabId: 'other' });
    expect(stored()).toBeNull();
    // Mid-drag, before the drop.
    const root = document.querySelector('[data-toolbar-palette]')!;
    fireEvent.dragStart(root, {
      dataTransfer: { getData: (t: string) => (t === PALETTE_DND_MIME ? 'star' : '') },
    });
    update({ count: 6 });
    fireEvent.dragEnd(root);
    settle();
    expect(stored()).toBeNull();
  });

  it('counts a pen’s stroke as the pointer is let go, the pen still in hand', () => {
    const { update } = show();
    update({ pendingDraw: { type: 'freehand', variant: 'highlighter' } });
    fireEvent.pointerUp(document.body);
    update({ count: 1 });
    expect(picks()[0]).toBe('tools:highlighter');
  });

  it('keeps each mode’s own picks, and only what that mode offers', () => {
    localStorage.setItem(quickPickKey('diagram'), JSON.stringify(['bpmn:task']));
    localStorage.setItem(quickPickKey('workshop'), JSON.stringify(['bpmn:task', 'tools:frame']));
    resetQuickPicks();
    show();
    expect(picks()[0]).toBe('bpmn:task');
    cleanup();
    // Workshop offers no BPMN: its own recent leads, the starters fill the rest.
    show({ mode: 'workshop' });
    expect(picks()).toEqual([
      'tools:frame',
      'shapes:square',
      'shapes:circle',
      'shapes:diamond',
      'tools:arrow',
    ]);
  });

  it('walks its picks with the arrow keys, Right from the last moving on to the first category', () => {
    show();
    pick('Add Square').focus();
    fireEvent.keyDown(pick('Add Square'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(pick('Add Circle'));
    fireEvent.keyDown(pick('Add Circle'), { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(pick('Add Square'));
    fireEvent.keyDown(pick('Add Square'), { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(pick('Shape Pen'));
    fireEvent.keyDown(pick('Shape Pen'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Shapes' }));
    // Any other key is the tile's own.
    fireEvent.keyDown(pick('Add Square'), { key: 'Enter' });
  });
});

// Remove From Quick Pick (docs/specs/007-editor/toolbar-layout.md "Quick Pick", Work Tracker 1986): a pick's menu takes
// it out of the history and the slots at once, the bar keeps five, and a use brings it back first.
describe('Remove From Quick Pick', () => {
  const slot = (id: string) =>
    quickPick()!.querySelector<HTMLElement>(`[data-quick-pick-tile="${id}"]`)!;
  const menu = () => screen.queryByRole('dialog', { name: 'Quick Pick menu' });
  const removeRow = () => within(menu()!).getByRole('button', { name: 'Remove From Quick Pick' });

  it('opens a menu named for the pick on a right-click, and removes it at once', () => {
    show();
    fireEvent.contextMenu(pick('Add Square'), { clientX: 40, clientY: 20 });
    expect(menu()).not.toBeNull();
    expect(within(menu()!).getByText('Square')).toBeTruthy();
    fireEvent.click(removeRow());
    expect(menu()).toBeNull();
    // Out of the slots at once; the bar keeps five, the next from the palette filling the last.
    expect(picks()).not.toContain('shapes:square');
    expect(picks()).toHaveLength(5);
    expect(picks().slice(0, 4)).toEqual([
      'shapes:circle',
      'shapes:diamond',
      'tools:arrow',
      'tools:shape-pen',
    ]);
    expect(
      JSON.parse(localStorage.getItem('palette:quick-pick:diagram:removed')!) as string[],
    ).toEqual(['shapes:square']);
  });

  it('takes a recent out of the history too, and keeps it out after a reload', () => {
    localStorage.setItem(quickPickKey('diagram'), JSON.stringify(['tools:text']));
    show();
    expect(picks()[0]).toBe('tools:text');
    fireEvent.contextMenu(slot('tools:text'));
    fireEvent.click(removeRow());
    expect(JSON.parse(localStorage.getItem(quickPickKey('diagram'))!)).toEqual([]);
    cleanup();
    resetQuickPicks();
    show();
    expect(picks()).not.toContain('tools:text');
  });

  it('brings a removed pick back, first, once it is used again', () => {
    const { update } = show();
    fireEvent.contextMenu(pick('Add Square'));
    fireEvent.click(removeRow());
    expect(picks()).not.toContain('shapes:square');
    update({ pendingDraw: { type: 'shape', kind: 'square', name: 'Square' } });
    update({ pendingDraw: null, count: 1 });
    expect(picks()[0]).toBe('shapes:square');
    expect(localStorage.getItem('palette:quick-pick:diagram:removed')).toBe('[]');
  });

  it('opens the same menu on a long press, whose lift presses nothing', () => {
    const { h } = show();
    fireEvent.pointerDown(slot('shapes:circle'), {
      isPrimary: true,
      pointerType: 'touch',
      clientX: 60,
      clientY: 20,
    });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(menu()).not.toBeNull();
    fireEvent.pointerUp(window);
    fireEvent.click(pick('Add Circle'));
    expect(h.onAddShape).not.toHaveBeenCalled();
    fireEvent.click(removeRow());
    expect(picks()).not.toContain('shapes:circle');
  });

  it('opens it from the keyboard with Shift+F10 or the Menu key', () => {
    show();
    fireEvent.keyDown(pick('Add Diamond'), { key: 'F10', shiftKey: true });
    expect(menu()).not.toBeNull();
    fireEvent.keyDown(menu()!, { key: 'Escape' });
    expect(menu()).toBeNull();
    fireEvent.keyDown(pick('Add Diamond'), { key: 'ContextMenu' });
    expect(menu()).not.toBeNull();
  });

  // The pick's hover card never hangs over its menu (coordinator review of #2896: on a phone the card stayed open above
  // the sheet).
  const card = () =>
    screen.queryAllByRole('tooltip').find((t) => t.textContent?.includes('Add Square'));

  it('shuts the hover card when the right-click menu opens', () => {
    // Clear of an earlier test's touch, which a mouse hover would read as its echo.
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
    show();
    fireEvent.pointerEnter(pick('Add Square'), { pointerType: 'mouse' });
    act(() => {
      vi.advanceTimersByTime(800);
    });
    expect(card()).toBeTruthy();
    fireEvent.contextMenu(pick('Add Square'), { clientX: 40, clientY: 20 });
    expect(menu()).not.toBeNull();
    expect(card()).toBeUndefined();
  });

  it('never shows the hover card from a touch long press, which opens the menu instead', () => {
    show();
    fireEvent.pointerDown(pick('Add Square'), {
      isPrimary: true,
      pointerType: 'touch',
      clientX: 40,
      clientY: 20,
    });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(menu()).not.toBeNull();
    expect(card()).toBeUndefined();
    fireEvent.pointerUp(pick('Add Square'), { isPrimary: true, pointerType: 'touch' });
    // The menu closes, and the card the hold armed does not come back over the pick.
    fireEvent.keyDown(menu()!, { key: 'Escape' });
    expect(menu()).toBeNull();
    settle();
    expect(card()).toBeUndefined();
  });

  it('opens nothing for a right-click elsewhere on the strip', () => {
    show();
    fireEvent.contextMenu(screen.getByRole('button', { name: 'Shapes' }));
    expect(menu()).toBeNull();
  });
});
