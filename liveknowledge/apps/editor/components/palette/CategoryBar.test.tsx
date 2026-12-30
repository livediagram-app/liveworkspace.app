// @vitest-environment jsdom
// The category bar and its flyouts (docs/specs/007-editor/toolbar-layout.md "The category bar"): hover intent, the
// keyboard, a tile's side panel, and the guards that keep a flyout open mid-drag or mid-search.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { conceptPreviews } from '@/lib/editor-deferred-code';
import { PALETTE_ADD_HANDLER_KEYS, type PaletteAddHandlers } from './palette-add-handlers';
import { ToolbarPalette } from './ToolbarPalette';
import { HOVER_CLOSE_MS, HOVER_OPEN_MS } from './CategoryBar';

// The Library, off unless a test turns it on: an editor with one shows its button beside Search.
const libraryOn = vi.hoisted(() => ({ value: false }));
vi.mock('@liveworkspace/workbench/components/library/LibraryProvider', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@liveworkspace/workbench/components/library/LibraryProvider')
    >();
  const library = {
    state: { status: 'ready' as const, items: [], teams: [], hidden: 0, legacyWritable: false },
    notice: null,
    reload: () => {},
    ensureLoaded: () => {},
    requestSave: () => {},
    place: async () => null,
    rename: async () => false,
    renameFolder: async () => false,
    remove: async () => false,
  };
  return { ...actual, useLibrary: () => (libraryOn.value ? library : actual.useLibrary()) };
});

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

// Opening Concepts starts its pictures loading, which no test here waits for: let them land before jsdom goes.
afterAll(async () => {
  await conceptPreviews.load();
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

function show() {
  const h = Object.fromEntries(
    PALETTE_ADD_HANDLER_KEYS.map((k) => [k, vi.fn()]),
  ) as unknown as PaletteAddHandlers;
  render(<ToolbarPalette pendingDraw={null} {...h} />);
  return h;
}

const button = (name: string) => screen.getByRole('button', { name });
const flyout = () => document.querySelector<HTMLElement>('[data-category-flyout]');
const heading = () => flyout()?.querySelector('h3')?.textContent;
const mouse = { pointerType: 'mouse' };
const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe('the flyout a category opens', () => {
  it('is the dialog its button says it opens, named for the category', () => {
    show();
    expect(button('Shapes').getAttribute('aria-haspopup')).toBe('dialog');
    fireEvent.click(button('Shapes'));
    expect(screen.getByRole('dialog', { name: 'Shapes' })).toBe(flyout());
  });
});

describe('hover intent', () => {
  it('opens a category the pointer rests on, not one it sweeps across', () => {
    show();
    fireEvent.pointerEnter(button('Shapes'), mouse);
    fireEvent.pointerLeave(button('Shapes'), mouse);
    fireEvent.pointerEnter(button('Concepts'), mouse);
    wait(HOVER_OPEN_MS - 10);
    expect(flyout()).toBeNull();
    wait(20);
    expect(heading()).toBe('Concepts');
  });

  it('moves an open flyout to the next category at once, and ignores a touch', () => {
    show();
    fireEvent.pointerEnter(button('Shapes'), mouse);
    wait(HOVER_OPEN_MS);
    fireEvent.pointerEnter(button('Concepts'), mouse);
    expect(heading()).toBe('Concepts');
    fireEvent.pointerEnter(button('Concepts'), { pointerType: 'touch' });
    expect(heading()).toBe('Concepts');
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
    fireEvent.pointerEnter(button('Concepts'), mouse);
    expect(heading()).toBe('Concepts');
    fireEvent.pointerLeave(button('Concepts'), mouse);
    wait(HOVER_CLOSE_MS * 2);
    expect(heading()).toBe('Concepts');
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
    fireEvent.pointerDown(button('Concepts'), { pointerType: 'touch' });
    fireEvent.click(button('Concepts'), { detail: 1 });
    expect(heading()).toBe('Concepts');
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
    show();
    fireEvent.pointerEnter(button('Icons'), mouse);
    wait(HOVER_OPEN_MS);
    const field = within(flyout()!).getByRole<HTMLInputElement>('textbox');
    field.focus();
    fireEvent.change(field, { target: { value: 'star' } });
    fireEvent.pointerLeave(flyout()!.firstElementChild!, mouse);
    wait(HOVER_CLOSE_MS * 2);
    expect(flyout()).not.toBeNull();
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
    expect(document.activeElement).toBe(button('Write'));
    fireEvent.keyDown(button('Write'), { key: 'ArrowLeft' });
    fireEvent.keyDown(button('Shapes'), { key: 'ArrowLeft' });
    // Wraps round to the last.
    expect(document.activeElement).toBe(button('Icons'));
    fireEvent.keyDown(button('Icons'), { key: 'ArrowLeft' });
    fireEvent.keyDown(button('Concepts'), { key: 'ArrowDown' });
    expect(heading()).toBe('Concepts');
    // A gallery (Concepts, Work Tracker 1955) puts the focus on its search, as the Shapes and Icons galleries do.
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Search concept graphics');
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    fireEvent.keyDown(button('Concepts'), { key: 'ArrowLeft' });
    fireEvent.keyDown(button('Write'), { key: 'ArrowDown' });
    expect(heading()).toBe('Write');
    expect(document.activeElement?.hasAttribute('data-flyout-item')).toBe(true);
  });

  it('moves an open flyout along with the focus, and toggles from Enter', () => {
    show();
    fireEvent.click(button('Shapes'), { detail: 0 });
    expect(heading()).toBe('Shapes');
    fireEvent.keyDown(button('Shapes'), { key: 'ArrowRight' });
    expect(heading()).toBe('Write');
    fireEvent.click(button('Write'), { detail: 0 });
    expect(flyout()).toBeNull();
  });

  it('walks the tiles with the arrows', () => {
    show();
    fireEvent.click(button('Write'), { detail: 0 });
    const items = () => [...flyout()!.querySelectorAll<HTMLElement>('[data-flyout-item]')];
    expect(document.activeElement).toBe(items()[0]);
    fireEvent.keyDown(items()[0]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(items()[1]);
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement).toBe(items().at(-1));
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
