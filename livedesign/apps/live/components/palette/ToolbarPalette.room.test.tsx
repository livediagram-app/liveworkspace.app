// @vitest-environment jsdom
// The strip where its room runs short (docs/specs/007-editor/toolbar-layout.md "The strip's room", Work Tracker 2181):
// a photo page's tools scroll in the strip's rail, a model tab's keep to their own fold, and the categories fold.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { layOutStrip } from '@liveworkspace/workbench/lib/testing/strip-layout';
import { EditorModeProvider } from '@/components/chrome/editor-mode/editor-mode-context';
import { PALETTE_ADD_HANDLER_KEYS, type PaletteAddHandlers } from './palette-add-handlers';
import { ToolbarPalette } from './ToolbarPalette';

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
});

const tools = (id: string) => ({
  id,
  inPlaceOfCategories: true,
  node: (
    <div data-testid="tools">
      {Array.from({ length: 10 }, (_, i) => (
        <button key={i}>Tool {i}</button>
      ))}
    </div>
  ),
});

function show(photoTools?: ReturnType<typeof tools>) {
  const h = Object.fromEntries(
    PALETTE_ADD_HANDLER_KEYS.map((k) => [k, vi.fn()]),
  ) as unknown as PaletteAddHandlers;
  render(
    <EditorModeProvider value={{ mode: 'pages', canEdit: true }}>
      <ToolbarPalette
        canvasTool="select"
        onSetCanvasTool={vi.fn()}
        canvasEmpty={false}
        pendingDraw={null}
        photoTools={photoTools}
        {...h}
      />
    </EditorModeProvider>,
  );
}
const rail = () => screen.getByTestId('tools').closest<HTMLElement>('[data-strip-rail]');
const root = () => document.querySelector<HTMLElement>('[data-toolbar-palette]')!;

describe('a photo page’s tools', () => {
  it('stand whole with room for them', () => {
    restore = layOutStrip({ width: 2000, menu: 200, corner: 100 });
    show(tools('photo-tools'));
    expect(rail()!.className).not.toContain('overflow-x-auto');
    expect(root().style.alignItems).toBe('center');
  });

  it('scroll in the gap of the narrowest pane, never narrower than one of them beside the rest', () => {
    restore = layOutStrip({ width: 640, menu: 200, corner: 100 });
    show(tools('photo-tools'));
    expect(rail()!.className).toContain('overflow-x-auto');
    expect(root().style.alignItems).toBe('flex-end');
    // Every tool is there to scroll to; the selection mode and Search stand outside the rail.
    expect(rail()!.querySelectorAll('button')).toHaveLength(10);
    const card = document.querySelector<HTMLElement>('[data-tour-id="palette"]')!;
    expect(card.parentElement!.style.minWidth).toBe(`${40 + 40 + 44}px`);
    expect(
      screen.getByRole('button', { name: 'Search elements' }).closest('[data-strip-rail]'),
    ).toBeNull();
  });
});

describe('the other strips', () => {
  it('leave a model tab’s tools to their own fold', () => {
    restore = layOutStrip({ width: 640, menu: 200, corner: 100 });
    show(tools('model-tools'));
    expect(rail()).toBeNull();
  });

  it('end at the gap’s right with every category folded, never under the corner card', () => {
    restore = layOutStrip({ width: 640, menu: 420, corner: 100 });
    show();
    expect(screen.getByRole('button', { name: 'More' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Search elements' })).toBeTruthy();
    expect(root().style.alignItems).toBe('flex-end');
  });
});
