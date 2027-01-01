// @vitest-environment jsdom
// Quick Pick in a strip too narrow for it (docs/specs/007-editor/toolbar-layout.md "The strip's room", Work Tracker
// 2181): the picks fold into More from the last, More and Search stay, and the tool in use is never hidden.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { layOutStrip } from '@liveworkspace/workbench/lib/testing/strip-layout';
import { EDITOR_VIEWPORT_EVENT } from '@liveworkspace/workbench/lib/editor-viewport';
import { EditorModeProvider } from '@/components/chrome/editor-mode/editor-mode-context';
import type { PendingDraw } from '@/lib/draw-mode';
import { resetQuickPicks } from '@/lib/quick-pick';
import { PALETTE_ADD_HANDLER_KEYS, type PaletteAddHandlers } from './palette-add-handlers';
import type { PaletteTileActions } from './PaletteTileGrid';
import type { PaletteTileDef } from './palette-tile-defs';
import { quickMoreTools, splitPicks } from './quick-pick-fold';
import { ToolbarPalette } from './ToolbarPalette';

const tile = (id: string, action: PaletteTileDef['action'], shortcut?: string): PaletteTileDef => ({
  id,
  label: `Add ${id}`,
  description: id,
  section: 'shapes',
  icon: null,
  action,
  shortcut,
});
const PICKS = [
  tile('Square', { type: 'shape', kind: 'square' }, 'R'),
  tile('Circle', { type: 'shape', kind: 'circle' }, 'O'),
  tile('Diamond', { type: 'shape', kind: 'diamond' }, 'D'),
  tile('Text', { type: 'text' }),
];
const [square, circle, diamond, text] = PICKS as [
  PaletteTileDef,
  PaletteTileDef,
  PaletteTileDef,
  PaletteTileDef,
];
const armed: PendingDraw = { type: 'shape', kind: 'diamond' };

describe('splitPicks', () => {
  it('shows them all with room', () => {
    expect(splitPicks(PICKS, null, null)).toEqual({ onStrip: PICKS, folded: [] });
    expect(splitPicks(PICKS, 4, armed)).toEqual({ onStrip: PICKS, folded: [] });
  });

  it('folds from the last', () => {
    expect(splitPicks(PICKS, 3, null)).toEqual({
      onStrip: [square, circle, diamond],
      folded: [text],
    });
    expect(splitPicks(PICKS, 0, null)).toEqual({ onStrip: [], folded: PICKS });
  });

  it('shows the armed one in place of the last that stays, the rest in their order', () => {
    expect(splitPicks(PICKS, 2, armed)).toEqual({
      onStrip: [square, diamond],
      folded: [circle, text],
    });
    // Already on the strip, it keeps its own place.
    expect(splitPicks(PICKS, 3, armed).onStrip).toEqual([square, circle, diamond]);
    // With none left on the strip there is no place to take (More is lit instead).
    expect(splitPicks(PICKS, 0, armed).folded).toEqual(PICKS);
  });
});

describe('quickMoreTools', () => {
  it('names each for its element with its key, and does what its tile does', () => {
    const addText = vi.fn();
    const noteTile = vi.fn();
    const actions = { addText, noteTile } as unknown as PaletteTileActions;
    const rows = quickMoreTools([diamond, text], actions, armed);
    expect(rows.map((r) => [r.label, r.shortcut, r.active])).toEqual([
      ['Diamond', 'D', true],
      ['Text', undefined, false],
    ]);
    rows[1]!.onChoose();
    expect(addText).toHaveBeenCalledTimes(1);
    // Counted as a use once it lands, as a press on the strip is.
    expect(noteTile).toHaveBeenCalledWith(text);
  });
});

describe('the strip at the narrowest pane', () => {
  let restore = () => {};
  beforeAll(() => {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  beforeEach(() => {
    localStorage.clear();
    resetQuickPicks();
  });
  afterEach(() => {
    cleanup();
    restore();
    resetQuickPicks();
  });

  const show = (pendingDraw: PendingDraw | null = null) => {
    const h = Object.fromEntries(
      PALETTE_ADD_HANDLER_KEYS.map((k) => [k, vi.fn()]),
    ) as unknown as PaletteAddHandlers;
    render(
      <EditorModeProvider
        value={{ mode: 'diagram', setMode: vi.fn(), canSwitch: true, canEdit: true }}
      >
        <ToolbarPalette
          canvasTool="select"
          onSetCanvasTool={vi.fn()}
          canvasEmpty={false}
          pendingDraw={pendingDraw}
          tabElements={[]}
          tabId="t"
          {...h}
        />
      </EditorModeProvider>,
    );
    return h;
  };
  const onStrip = () =>
    [...document.querySelectorAll<HTMLElement>('[data-tour-id="palette"] button')].map((b) =>
      b.getAttribute('aria-label'),
    );
  const openMore = () => {
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    return within(screen.getByRole('menu')).getAllByRole('menuitem');
  };

  it('folds the last picks into More, and keeps the selection mode, More and Search', () => {
    // The gap is 640 less 228 for the menu box and 148 for the corner card: six 40px buttons and a bit.
    restore = layOutStrip({ width: 640, menu: 200, corner: 120 });
    const h = show();
    expect(onStrip()).toEqual([
      'Selection mode',
      'Add Square',
      'Add Circle',
      'Add Diamond',
      'More',
      'Search elements',
    ]);
    const rows = openMore();
    expect(rows.slice(0, 2).map((r) => r.getAttribute('aria-keyshortcuts'))).toEqual(['A', '6']);
    expect(rows[2]!.textContent).toBe('Shapes');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Arrow' }));
    expect(h.onAddArrow).toHaveBeenCalledTimes(1);
  });

  it('brings them back as the room returns', () => {
    restore = layOutStrip({ width: 640, menu: 200, corner: 120 });
    show();
    window.innerWidth = 2400;
    act(() => void window.dispatchEvent(new Event(EDITOR_VIEWPORT_EVENT)));
    expect(onStrip()).toEqual(
      expect.arrayContaining(['Add Arrow', 'Shape Pen', 'Shapes', 'Icons']),
    );
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  });

  it('shows the armed tool in place of the last one that stays', () => {
    restore = layOutStrip({ width: 640, menu: 200, corner: 120 });
    show({ type: 'freehand', variant: 'shape-pen' });
    expect(onStrip()).toEqual([
      'Selection mode',
      'Add Square',
      'Add Circle',
      'Shape Pen',
      'More',
      'Search elements',
    ]);
  });

  it('ends at the gap’s right when even the last buttons are too wide, never under the corner card', () => {
    restore = layOutStrip({ width: 640, menu: 340, corner: 120 });
    show();
    expect(onStrip()).toEqual(['Selection mode', 'More', 'Search elements']);
    const root = document.querySelector<HTMLElement>('[data-toolbar-palette]')!;
    expect(root.style.alignItems).toBe('flex-end');
    expect(parseFloat(root.style.paddingRight)).toBeGreaterThan(0);
    // The menu box gives way to it: held at the box's whole width, a wide corner card left no width and pushed the
    // strip under the card.
    expect(root.style.paddingLeft).toBe('12px');
  });
});
