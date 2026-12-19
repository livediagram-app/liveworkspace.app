// @vitest-environment jsdom
// The category bar and its flyouts (docs/specs/007-editor/toolbar-layout.md "The category bar"): hover intent, the
// keyboard, a tile's side panel, the guards that keep a flyout open mid-drag or mid-search, and Facilitate's two-pane
// browse with its memory.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EditorMode } from '@livediagram/document';
import { EditorModeProvider } from '@/components/chrome/editor-mode/editor-mode-context';
import { PALETTE_ADD_HANDLER_KEYS, type PaletteAddHandlers } from './palette-add-handlers';
import { ToolbarPalette } from './ToolbarPalette';
import { HOVER_CLOSE_MS, HOVER_OPEN_MS } from './CategoryBar';

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanup();
  localStorage.clear();
  // The remembered-open store keeps this tab's writes in memory too; a clear from "another tab" drops them.
  window.dispatchEvent(new StorageEvent('storage', { key: null }));
});

function show(mode: EditorMode = 'diagram') {
  const h = Object.fromEntries(
    PALETTE_ADD_HANDLER_KEYS.map((k) => [k, vi.fn()]),
  ) as unknown as PaletteAddHandlers;
  render(
    <EditorModeProvider value={{ mode, setMode: vi.fn(), canSwitch: true, canEdit: true }}>
      <ToolbarPalette
        canvasTool="select"
        onSetCanvasTool={vi.fn()}
        canvasEmpty={false}
        pendingDraw={null}
        {...h}
      />
    </EditorModeProvider>,
  );
  return h;
}

const button = (name: string) => screen.getByRole('button', { name });
const flyout = () => document.querySelector<HTMLElement>('[data-category-flyout]');
const side = () => document.querySelector<HTMLElement>('[data-category-flyout-side]');
const heading = () => flyout()?.querySelector('h3')?.textContent;
const mouse = { pointerType: 'mouse' };
const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe('hover intent', () => {
  it('opens a category the pointer rests on, not one it sweeps across', () => {
    show();
    fireEvent.pointerEnter(button('Shapes'), mouse);
    fireEvent.pointerLeave(button('Shapes'), mouse);
    fireEvent.pointerEnter(button('Containers'), mouse);
    wait(HOVER_OPEN_MS - 10);
    expect(flyout()).toBeNull();
    wait(20);
    expect(heading()).toBe('Containers');
  });

  it('moves an open flyout to the next category at once, and ignores a touch', () => {
    show();
    fireEvent.pointerEnter(button('Shapes'), mouse);
    wait(HOVER_OPEN_MS);
    fireEvent.pointerEnter(button('Diagrams'), mouse);
    expect(heading()).toBe('Diagrams');
    fireEvent.pointerEnter(button('Containers'), { pointerType: 'touch' });
    expect(heading()).toBe('Diagrams');
  });

  it('closes once the pointer has left both the bar and the flyout, after a grace', () => {
    show();
    fireEvent.pointerEnter(button('Shapes'), mouse);
    wait(HOVER_OPEN_MS);
    fireEvent.pointerLeave(button('Shapes'), mouse);
    // Crossing the gap into the flyout keeps it.
    fireEvent.pointerEnter(flyout()!.firstElementChild!, mouse);
    wait(HOVER_CLOSE_MS * 2);
    expect(flyout()).not.toBeNull();
    fireEvent.pointerLeave(flyout()!.firstElementChild!, mouse);
    wait(HOVER_CLOSE_MS);
    expect(flyout()).toBeNull();
  });

  it('keeps a category opened by a click open when the pointer leaves, until a press outside', () => {
    show();
    fireEvent.click(button('Shapes'), { detail: 1 });
    fireEvent.pointerLeave(button('Shapes'), mouse);
    wait(HOVER_CLOSE_MS * 2);
    expect(heading()).toBe('Shapes');
    // Pointing at another category still moves it there, and it stays pinned.
    fireEvent.pointerEnter(button('Containers'), mouse);
    expect(heading()).toBe('Containers');
    fireEvent.pointerLeave(button('Containers'), mouse);
    wait(HOVER_CLOSE_MS * 2);
    expect(heading()).toBe('Containers');
    fireEvent.pointerDown(document.body);
    expect(flyout()).toBeNull();
  });

  it('pins a category the hover opened once it is clicked', () => {
    show();
    fireEvent.pointerEnter(button('Shapes'), mouse);
    wait(HOVER_OPEN_MS);
    fireEvent.click(button('Shapes'), { detail: 1 });
    fireEvent.pointerLeave(button('Shapes'), mouse);
    wait(HOVER_CLOSE_MS * 2);
    expect(heading()).toBe('Shapes');
  });

  it('keeps a click on a category the hover opened from closing it', () => {
    show();
    fireEvent.pointerEnter(button('Shapes'), mouse);
    wait(HOVER_OPEN_MS);
    fireEvent.click(button('Shapes'), { detail: 1 });
    expect(heading()).toBe('Shapes');
  });

  it('closes the open category on a second tap', () => {
    show();
    fireEvent.pointerDown(button('Shapes'), { pointerType: 'touch' });
    fireEvent.click(button('Shapes'), { detail: 1 });
    expect(heading()).toBe('Shapes');
    fireEvent.pointerDown(button('Shapes'), { pointerType: 'touch' });
    fireEvent.click(button('Shapes'), { detail: 1 });
    expect(flyout()).toBeNull();
    // And a third opens it again.
    fireEvent.pointerDown(button('Shapes'), { pointerType: 'touch' });
    fireEvent.click(button('Shapes'), { detail: 1 });
    expect(heading()).toBe('Shapes');
  });

  it('moves a tap on another category there rather than closing', () => {
    show();
    fireEvent.pointerDown(button('Shapes'), { pointerType: 'touch' });
    fireEvent.click(button('Shapes'), { detail: 1 });
    fireEvent.pointerDown(button('Containers'), { pointerType: 'touch' });
    fireEvent.click(button('Containers'), { detail: 1 });
    expect(heading()).toBe('Containers');
  });

  it('keeps a second mouse click on the open category from closing it', () => {
    show();
    fireEvent.pointerDown(button('Shapes'), mouse);
    fireEvent.click(button('Shapes'), { detail: 1 });
    fireEvent.pointerDown(button('Shapes'), mouse);
    fireEvent.click(button('Shapes'), { detail: 1 });
    expect(heading()).toBe('Shapes');
  });

  it('stays open while a tile is dragged out, and closes on the drop', () => {
    show();
    fireEvent.pointerEnter(button('Shapes'), mouse);
    wait(HOVER_OPEN_MS);
    const body = flyout()!.firstElementChild!;
    // The Shapes gallery's tiles are the Palette panel's own, named for what a press does.
    fireEvent.dragStart(within(flyout()!).getByRole('button', { name: 'Add Square' }), {
      dataTransfer: { setData: vi.fn(), setDragImage: vi.fn(), effectAllowed: '' },
    });
    fireEvent.pointerLeave(body, mouse);
    wait(HOVER_CLOSE_MS * 2);
    expect(flyout()).not.toBeNull();
    fireEvent.dragEnd(within(flyout()!).getByRole('button', { name: 'Add Square' }));
    expect(flyout()).toBeNull();
  });

  it('stays open while its search holds a query', () => {
    show('workshop');
    fireEvent.pointerEnter(button('Facilitate'), mouse);
    wait(HOVER_OPEN_MS);
    const field = within(flyout()!).getByRole<HTMLInputElement>('textbox');
    field.focus();
    fireEvent.change(field, { target: { value: 'timer' } });
    fireEvent.pointerLeave(flyout()!.firstElementChild!, mouse);
    wait(HOVER_CLOSE_MS * 2);
    expect(flyout()).not.toBeNull();
  });
});

describe('tile captions (docs/specs/007-editor/toolbar-layout.md)', () => {
  it('shows a picture tile’s caption under its icon, and a card its name', () => {
    show('diagram');
    fireEvent.click(button('Shapes'), { detail: 1 });
    const square = within(flyout()!).getByRole('button', { name: 'Add Square' });
    expect(square.textContent).toContain('Square');
    fireEvent.click(button('Diagrams'), { detail: 1 });
    expect(
      within(flyout()!).getAllByRole('button', { name: /Mind Node/ })[0]!.textContent,
    ).toContain('Mind Node');
  });
});

// docs/specs/008-canvas/canvas-and-palette.md "Shapes category": the gallery's tiles are the flyout's picture tiles, each
// key in a cap in its corner.
describe('the Shapes gallery’s tiles', () => {
  it('draw as picture tiles with their keys in caps, and no cap where a tile has no key', () => {
    show();
    fireEvent.click(button('Shapes'), { detail: 1 });
    const key = (name: string) =>
      within(flyout()!)
        .getByRole('button', { name: `Add ${name}` })
        .querySelector('[data-tile-key]')?.textContent ?? null;
    expect([key('Square'), key('Circle'), key('Diamond'), key('Triangle')]).toEqual([
      'R',
      'O',
      'D',
      null,
    ]);
    expect(within(flyout()!).getByRole('button', { name: 'Add Square' }).className).toContain(
      'h-[72px]',
    );
    // A long name wraps to two lines rather than ending in an ellipsis (coordinator review of PR 2837).
    const name = within(within(flyout()!).getByRole('button', { name: 'Add Square' })).getByText(
      'Square',
    );
    expect(name?.className).toMatch(/\bline-clamp-2\b/);
    expect(name?.className).not.toMatch(/\btruncate\b/);
  });
});

describe('the keyboard', () => {
  it('walks the bar with the arrows, and Down opens a category with its first tile focused', () => {
    show();
    button('Shapes').focus();
    fireEvent.keyDown(button('Shapes'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(button('Text'));
    fireEvent.keyDown(button('Text'), { key: 'ArrowLeft' });
    fireEvent.keyDown(button('Shapes'), { key: 'ArrowLeft' });
    // Wraps round to the last.
    expect(document.activeElement).toBe(button('Icons'));
    button('Containers').focus();
    fireEvent.keyDown(button('Containers'), { key: 'ArrowDown' });
    expect(heading()).toBe('Containers');
    expect(document.activeElement?.hasAttribute('data-flyout-item')).toBe(true);
  });

  it('moves an open flyout along with the focus, and toggles from Enter', () => {
    show();
    fireEvent.click(button('Shapes'), { detail: 0 });
    expect(heading()).toBe('Shapes');
    fireEvent.keyDown(button('Shapes'), { key: 'ArrowRight' });
    expect(heading()).toBe('Text');
    // The bar's own button: the open Text flyout holds a Text tile of the same name.
    fireEvent.click(document.querySelector('[data-category-bar-button][aria-label="Text"]')!, {
      detail: 0,
    });
    expect(flyout()).toBeNull();
  });

  it('walks the tiles with the arrows', () => {
    show();
    fireEvent.click(button('Draw'), { detail: 0 });
    const items = () => [...flyout()!.querySelectorAll<HTMLElement>('[data-flyout-item]')];
    expect(document.activeElement).toBe(items()[0]);
    fireEvent.keyDown(items()[0]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(items()[1]);
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement).toBe(items().at(-1));
  });

  // docs/specs/008-canvas/canvas-and-palette.md "Shapes category" (Work Trackers 1918, 1956): its sides down a rail.
  it('opens Shapes as its gallery on Basic, turns to BPMN, and reopens there after a remount', () => {
    const rail = () => within(flyout()!).getByRole('navigation', { name: 'shapes groups' });
    const sides = () =>
      [...rail().querySelectorAll('button')].map(
        (b) =>
          `${(b.textContent ?? '').replace(/\d+$/, '')}${b.getAttribute('aria-current') === 'true' ? '*' : ''}`,
      );
    show();
    fireEvent.click(button('Shapes'), { detail: 1 });
    // Every notation in Diagram (Work Tracker 1965).
    expect(sides()).toEqual([
      'Basic*',
      'Flowchart',
      'BPMN',
      'UML',
      'Entities',
      'Architecture',
      'Wireframe',
      'Other',
    ]);
    // No switch across the top.
    expect(within(flyout()!).queryByRole('group', { name: 'Browse' })).toBeNull();
    expect(within(flyout()!).getByRole('button', { name: 'Add Square' })).toBeTruthy();
    expect(within(flyout()!).queryByRole('button', { name: /Task$/ })).toBeNull();
    fireEvent.click(within(rail()).getByRole('button', { name: /^BPMN/ }));
    expect(sides()).toEqual([
      'Basic',
      'Flowchart',
      'BPMN*',
      'UML',
      'Entities',
      'Architecture',
      'Wireframe',
      'Other',
    ]);
    expect(within(flyout()!).queryByRole('button', { name: 'Add Square' })).toBeNull();
    expect(flyout()!.querySelector('[aria-label*="Task"]')).not.toBeNull();

    cleanup();
    show();
    fireEvent.click(button('Shapes'), { detail: 1 });
    expect(sides()).toEqual([
      'Basic',
      'Flowchart',
      'BPMN*',
      'UML',
      'Entities',
      'Architecture',
      'Wireframe',
      'Other',
    ]);
    // Workshop has no BPMN tiles: its Shapes offers three sides, and opens on Basic.
    cleanup();
    show('workshop');
    fireEvent.click(button('Shapes'), { detail: 1 });
    expect(sides()).toEqual(['Basic*', 'Flowchart', 'Other']);
  });

  it('searches every Shapes side at once, in labelled groups', () => {
    show();
    fireEvent.click(button('Shapes'), { detail: 1 });
    fireEvent.change(within(flyout()!).getByRole('textbox', { name: 'Search shapes' }), {
      target: { value: 'start' },
    });
    const groups = [...flyout()!.querySelectorAll<HTMLElement>('[data-result-group]')];
    // The UML Initial node is where an activity starts, too.
    expect(groups.map((g) => g.dataset.resultGroup)).toEqual(['flowchart', 'bpmn', 'uml']);
  });

  it('still turns the Shapes side when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    show();
    fireEvent.click(button('Shapes'), { detail: 1 });
    const rail = () => within(flyout()!).getByRole('navigation', { name: 'shapes groups' });
    fireEvent.click(within(rail()).getByRole('button', { name: /^Other/ }));
    expect(
      within(rail())
        .getByRole('button', { name: /^Other/ })
        .getAttribute('aria-current'),
    ).toBe('true');
    expect(within(flyout()!).getByRole('button', { name: 'Add Star' })).toBeTruthy();
  });

  it('hands the focus back to the category on Escape', () => {
    show();
    fireEvent.click(button('Shapes'), { detail: 0 });
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(flyout()).toBeNull();
    expect(document.activeElement).toBe(button('Shapes'));
  });
});

describe('a tile’s side panel', () => {
  it('opens Card’s presets beside the flyout, keeping the flyout open', () => {
    const h = show();
    fireEvent.click(button('Containers'), { detail: 1 });
    const card = within(flyout()!).getByRole('button', { name: 'Card' });
    expect(card.getAttribute('draggable')).toBeNull();
    fireEvent.click(card);
    expect(side()).not.toBeNull();
    expect(flyout()).not.toBeNull();
    expect(card.getAttribute('aria-expanded')).toBe('true');
    expect(side()!.querySelector('h3')?.textContent).toBe('Card');
    // A preset places as any tile does, and closes both.
    fireEvent.click(within(side()!).getAllByRole('button')[0]!);
    // The first preset, Service, is the card's own default.
    expect(h.onAddShape).toHaveBeenCalledWith('card', expect.anything());
    expect(flyout()).toBeNull();
    expect(side()).toBeNull();
  });

  it('opens on a rest, closes on a rest on another tile, and a second press closes it', () => {
    show();
    fireEvent.click(button('Containers'), { detail: 1 });
    const card = within(flyout()!).getByRole('button', { name: 'Card' });
    fireEvent.pointerEnter(card);
    wait(200);
    expect(side()).not.toBeNull();
    fireEvent.pointerEnter(within(flyout()!).getByRole('button', { name: 'Frame' }));
    wait(HOVER_CLOSE_MS);
    expect(side()).toBeNull();
    fireEvent.click(card);
    expect(side()).not.toBeNull();
    fireEvent.click(card);
    expect(side()).toBeNull();
  });

  it('drops the side panel when the flyout moves to another category', () => {
    show();
    fireEvent.click(button('Containers'), { detail: 1 });
    fireEvent.click(within(flyout()!).getByRole('button', { name: 'Badge' }));
    expect(side()).not.toBeNull();
    fireEvent.pointerEnter(button('Shapes'), mouse);
    expect(side()).toBeNull();
  });
});

describe('Facilitate’s browse', () => {
  it('lists its groups down a rail with their counts as badges, and opens on the first, Polls & Votes', () => {
    show('workshop');
    fireEvent.click(button('Facilitate'), { detail: 1 });
    const rail = within(flyout()!).getByRole('navigation');
    const groups = within(rail).getAllByRole('button');
    expect(groups.map((g) => g.textContent?.replace(/\d+$/, ''))).toEqual([
      'Polls & Votes',
      'Tools',
      'Record',
      'React',
      'Selection Mode',
      'Navigate',
    ]);
    expect(groups[0]!.getAttribute('aria-current')).toBe('true');
    expect(within(flyout()!).getAllByRole('button', { name: /Dot Vote/ })[0]).toBeTruthy();
  });

  it('switches group from the rail, finds across every group, and remembers the group it was left on', () => {
    show('workshop');
    fireEvent.click(button('Facilitate'), { detail: 1 });
    const rail = () => within(flyout()!).getByRole('navigation');
    fireEvent.click(within(rail()).getByRole('button', { name: /^React/ }));
    expect(within(flyout()!).getAllByRole('button', { name: /Confetti/ })[0]).toBeTruthy();
    fireEvent.change(within(flyout()!).getByRole('textbox'), { target: { value: 'focus' } });
    expect(within(flyout()!).getByText(/Results for/)).toBeTruthy();
    expect(within(flyout()!).getAllByRole('button', { name: /Bring Focus/ })[0]).toBeTruthy();
    // Its search finds the Polls & Votes tiles as well as the other groups'.
    fireEvent.change(within(flyout()!).getByRole('textbox'), { target: { value: 'poll' } });
    expect(within(flyout()!).getAllByRole('button', { name: /Poll/ })[0]).toBeTruthy();
    fireEvent.change(within(flyout()!).getByRole('textbox'), { target: { value: '' } });
    // Back to the canvas and in again: React, not Polls & Votes.
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    fireEvent.click(button('Facilitate'), { detail: 1 });
    expect(
      within(rail())
        .getByRole('button', { name: /^React/ })
        .getAttribute('aria-current'),
    ).toBe('true');
  });
});

// docs/specs/010-palette/palette-top-level-categories.md "Diagrams" (Work Tracker 1922): Diagrams as a gallery of
// previews, its four groups down the rail, each card a picture of what it places, remembered per device.
describe('the Diagrams gallery', () => {
  const rail = () =>
    [...flyout()!.querySelectorAll<HTMLElement>('[data-category-rail] button')].map(
      (b) => `${b.textContent}${b.getAttribute('aria-current') === 'true' ? '*' : ''}`,
    );
  // The cards shown, not the unseen ones the pane stacks to size itself to its tallest group.
  const shownCards = () =>
    [...flyout()!.querySelectorAll<HTMLElement>('[data-preview-card]')].filter(
      (c) => !c.closest('[data-gallery-sizer]'),
    );
  const cards = () => shownCards().map((c) => c.getAttribute('aria-label'));

  it('opens on Structures, every card a preview of what it places', () => {
    show();
    fireEvent.click(button('Diagrams'), { detail: 1 });
    expect(heading()).toBe('Diagrams');
    expect(rail()).toEqual(['Structures4*', 'Layers3', 'Process4', 'Relationships2']);
    expect(cards()).toEqual(['Mind Node', 'Org Chart', 'Flowchart', 'Sequence']);
    for (const card of shownCards())
      expect(card.querySelector('img')?.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
    // At the preview gallery's width, wider than a catalogue's, so its pictures read.
    expect(flyout()!.className).toContain('w-[45rem]');
    const org = within(flyout()!).getByRole('button', { name: 'Org Chart' });
    expect(org.getAttribute('aria-description')).toBe('Click, then click to drop or drag to draw.');
  });

  it('arms a card’s diagram on a press, and carries it out on a drag', () => {
    const h = show();
    fireEvent.click(button('Diagrams'), { detail: 1 });
    fireEvent.click(within(flyout()!).getByRole('button', { name: /^Layers/ }));
    fireEvent.click(within(flyout()!).getByRole('button', { name: 'Pyramid' }));
    expect(h.onAddShape).toHaveBeenCalledWith(
      'pyramid',
      expect.objectContaining({ name: 'Pyramid' }),
    );
    fireEvent.click(button('Diagrams'), { detail: 1 });
    fireEvent.click(within(flyout()!).getByRole('button', { name: /^Process/ }));
    const data = new Map<string, string>();
    const dataTransfer = {
      setData: (k: string, v: string) => data.set(k, v),
      setDragImage: vi.fn(),
      effectAllowed: '',
    };
    fireEvent.dragStart(within(flyout()!).getByRole('button', { name: 'Funnel' }), {
      dataTransfer,
    });
    expect([...data.values()]).toContain('pyramid|funnel');
  });

  it('reopens on the group last opened, after a remount', () => {
    show();
    fireEvent.click(button('Diagrams'), { detail: 1 });
    fireEvent.click(within(flyout()!).getByRole('button', { name: /^Relationships/ }));
    expect(cards()).toEqual(['Cycle', 'Hub and Spoke']);
    cleanup();
    show();
    fireEvent.click(button('Diagrams'), { detail: 1 });
    expect(rail()).toEqual(['Structures4', 'Layers3', 'Process4', 'Relationships2*']);
  });

  it('searches every group, and names a pointed-at card in its footer', () => {
    show();
    fireEvent.click(button('Diagrams'), { detail: 1 });
    fireEvent.pointerEnter(within(flyout()!).getByRole('button', { name: 'Sequence' }));
    expect(flyout()!.querySelector('[data-flyout-footer]')!.textContent).toContain(
      'Who calls whom, in order.',
    );
    fireEvent.change(within(flyout()!).getByRole('textbox', { name: 'Search diagrams' }), {
      target: { value: 'flow' },
    });
    const groups = [...flyout()!.querySelectorAll<HTMLElement>('[data-result-group]')];
    expect(groups.map((g) => g.dataset.resultGroup)).toEqual(['structures', 'process']);
    expect(cards()).toContain('Sankey');
  });

  it('gives a strip of a diagram a row of its own, and dims the rail at none when a search finds nothing', () => {
    show();
    fireEvent.click(button('Diagrams'), { detail: 1 });
    fireEvent.click(within(flyout()!).getByRole('button', { name: /^Process/ }));
    const wide = shownCards()
      .filter((c) => c.closest('li')?.dataset.wide !== undefined)
      .map((c) => c.getAttribute('aria-label'));
    expect(wide).toEqual(['Chevrons', 'Timeline']);
    fireEvent.change(within(flyout()!).getByRole('textbox', { name: 'Search diagrams' }), {
      target: { value: 'zzqx' },
    });
    expect(rail()).toEqual(['Structures0', 'Layers0', 'Process0', 'Relationships0']);
    expect(cards()).toEqual([]);
  });

  it('takes the keyboard to its search, as the Icons and Shapes galleries do, the arrows walking the cards', () => {
    show();
    button('Diagrams').focus();
    fireEvent.keyDown(button('Diagrams'), { key: 'ArrowDown' });
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Search diagrams');
    within(flyout()!).getByRole('button', { name: 'Mind Node' }).focus();
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Sequence');
  });
});
