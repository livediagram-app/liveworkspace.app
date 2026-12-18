// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createShape, type BoxedElement, type Element } from '@livedesign/design';
import { EditorContextMenu } from './EditorContextMenu';
import { MultiPlacementSections } from './MultiPlacementSections';
import type { EditorContextMenuProps } from './EditorContextMenu.types';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/008-canvas/canvas-and-palette.md "A closed shape can hold things too": Acts As > Container on every
// closed shape, single and multi; a frame or stack holds always and has no Acts As.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

function openElementMenu(el: Element, given: Record<string, unknown> = {}) {
  const target: Record<string, unknown> = {
    menu: { mode: 'element', elementId: el.id, x: 10, y: 10 },
    elements: [el],
    layers: [],
    theme: undefined,
    ...given,
  };
  const props = new Proxy(target, {
    get: (t, k: string) => (k in t ? t[k] : vi.fn()),
    has: () => true,
  }) as unknown as EditorContextMenuProps;
  const Host = () => EditorContextMenu(props);
  render(<Host />);
}

describe('the Container switch', () => {
  it('turns a rectangle into a container', async () => {
    const onSetContainer = vi.fn();
    openElementMenu({ ...createShape('square', 0, 0), id: 'sq' }, { onSetContainer });
    fireEvent.click(await screen.findByText('Acts As'));
    const sw = await screen.findByRole('switch', { name: 'Container' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('Holds what sits inside')).toBeTruthy();
    fireEvent.click(sw);
    expect(onSetContainer).toHaveBeenCalledWith(true);
  });

  it('shows on for a container shape and turns it off', async () => {
    const onSetContainer = vi.fn();
    openElementMenu(
      { ...createShape('circle', 0, 0), id: 'ci', container: true },
      { onSetContainer },
    );
    fireEvent.click(await screen.findByText('Acts As'));
    const sw = await screen.findByRole('switch', { name: 'Container' });
    expect(sw.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(sw);
    expect(onSetContainer).toHaveBeenCalledWith(false);
  });

  it('is not offered on a frame or a stack', () => {
    for (const kind of ['frame', 'stack'] as const) {
      cleanup();
      openElementMenu({ ...createShape(kind, 0, 0), id: kind });
      expect(screen.queryByText('Acts As')).toBeNull();
    }
  });

  it('flips a whole selection, reading its first closed shape', async () => {
    const onSetContainer = vi.fn();
    const sel = [
      { ...createShape('frame', 0, 0), id: 'fr' } as Element,
      { ...createShape('circle', 0, 0), id: 'ci', container: true } as Element,
      { ...createShape('square', 0, 0), id: 'sq' } as Element,
    ];
    render(
      <MultiPlacementSections
        props={
          {
            onCommitRotation: vi.fn(),
            onPreviewRotation: vi.fn(),
            onPreviewStyleEnd: vi.fn(),
            onSetContainer,
          } as unknown as EditorContextMenuProps
        }
        sel={sel}
        boxedSel={sel as BoxedElement[]}
        morphable={[]}
        sectionProps={() => ({ open: true, onToggle: () => {}, flush: true })}
        onClose={() => {}}
      />,
    );
    const sw = await screen.findByRole('switch', { name: 'Container' });
    expect(sw.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(sw);
    expect(onSetContainer).toHaveBeenCalledWith(false);
  });
});
