// @vitest-environment jsdom
// The strip where its room runs short (docs/specs/007-editor/toolbar-layout.md "The strip's room", Work Tracker 2181):
// the categories fold into More, and an article's docked formatting scrolls in the strip's rail.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createPortal } from 'react-dom';
import { useArticleDock } from '@liveworkspace/workbench/lib/article/article-dock';
import { layOutStrip } from '@liveworkspace/workbench/lib/testing/strip-layout';
import { EDITOR_VIEWPORT_EVENT } from '@liveworkspace/workbench/lib/editor-viewport';
import { PALETTE_ADD_HANDLER_KEYS, type PaletteAddHandlers } from './palette-add-handlers';
import { ToolbarPalette } from './ToolbarPalette';

const kind = vi.hoisted(() => ({ dock: false }));
vi.mock('@/lib/palette-kind', async (real) => ({
  ...(await real<object>()),
  docksPageToolbar: () => kind.dock,
}));

let restore = () => {};
beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(() => {
  cleanup();
  restore();
  kind.dock = false;
});

// The article's controls, portalled into the strip's dock as its toolbar does, so a card drawn afresh has them again.
function Controls() {
  const dock = useArticleDock();
  const buttons = Array.from({ length: 12 }, (_, i) => <button key={i}>Control {i}</button>);
  return dock ? createPortal(buttons, dock) : null;
}

const show = () =>
  render(
    <>
      <Controls />
      <ToolbarPalette
        canvasTool="select"
        onSetCanvasTool={vi.fn()}
        canvasEmpty={false}
        pendingDraw={null}
        {...(Object.fromEntries(
          PALETTE_ADD_HANDLER_KEYS.map((k) => [k, vi.fn()]),
        ) as unknown as PaletteAddHandlers)}
      />
    </>,
  );
const root = () => document.querySelector<HTMLElement>('[data-toolbar-palette]')!;
const card = () => document.querySelector<HTMLElement>('[data-tour-id="palette"]')!;

describe('the strip’s room', () => {
  it('ends at the gap’s right with every category folded, Search still on it', () => {
    restore = layOutStrip({ width: 640, menu: 420, corner: 100 });
    show();
    expect(screen.getByRole('button', { name: 'More' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Search elements' })).toBeTruthy();
    expect(root().style.alignItems).toBe('flex-end');
  });

  it('scrolls an article’s formatting, and goes on following the corner card as it does', () => {
    kind.dock = true;
    restore = layOutStrip({ width: 640, menu: 200, corner: 220 });
    show();
    act(() => void window.dispatchEvent(new Event(EDITOR_VIEWPORT_EVENT)));
    expect(root().style.alignItems).toBe('flex-end');
    // The selection mode, Search and one control at the least.
    expect(card().parentElement!.style.minWidth).toBe(`${40 + 40 + 44}px`);
    expect(parseFloat(root().style.paddingRight)).toBe(220 + 28);
    // The corner card drops its names: the strip, its card drawn afresh, takes the room.
    restore();
    restore = layOutStrip({ width: 640, menu: 200, corner: 100 });
    act(() => void window.dispatchEvent(new Event(EDITOR_VIEWPORT_EVENT)));
    expect(parseFloat(root().style.paddingRight)).toBe(100 + 28);
  });
});
