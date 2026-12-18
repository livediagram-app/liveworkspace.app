// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createShape, type BoxedElement, type Element } from '@livediagram/document';
import { EditorContextMenu } from './EditorContextMenu';
import { MultiPlacementSections } from './MultiPlacementSections';
import type { EditorContextMenuProps } from './EditorContextMenu.types';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/004-interface-design/iconography.md "Acts as a shape": an Icons glyph's menu has an Acts As category in
// the placement band whose Shape switch flips it, the multi-selection menu too; a Technology mark has none.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

const glyph = (over: Record<string, unknown> = {}): Element =>
  ({ ...createShape('icon', 0, 0), id: 'ic', iconId: 'folder', ...over }) as Element;

function openElementMenu(el: Element, given: Record<string, unknown> = {}) {
  const target: Record<string, unknown> = {
    menu: { mode: 'element', elementId: el.id, x: 10, y: 10 },
    elements: [el],
    layers: [],
    ...given,
  };
  const props = new Proxy(target, {
    get: (t, k: string) => (k in t ? t[k] : vi.fn()),
    has: () => true,
  }) as unknown as EditorContextMenuProps;
  const Host = () => EditorContextMenu(props);
  render(<Host />);
}

describe('the Acts As category', () => {
  it('sits in the placement band of a line-art icon and turns it into a Shape', async () => {
    const onSetIconMode = vi.fn();
    openElementMenu(glyph(), { onSetIconMode });
    fireEvent.click(await screen.findByText('Acts As'));
    const sw = await screen.findByRole('switch', { name: 'Shape' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('Edge to edge, takes fill')).toBeTruthy();
    fireEvent.click(sw);
    expect(onSetIconMode).toHaveBeenCalledWith('shape');
  });

  it('shows on when the icon acts as a Shape, and turns it back', async () => {
    const onSetIconMode = vi.fn();
    openElementMenu(glyph({ iconMode: 'shape' }), { onSetIconMode });
    fireEvent.click(await screen.findByText('Acts As'));
    const sw = await screen.findByRole('switch', { name: 'Shape' });
    expect(sw.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(sw);
    expect(onSetIconMode).toHaveBeenCalledWith('icon');
  });

  it('is not offered on a Technology mark or a plain shape', () => {
    openElementMenu(glyph({ iconId: 'aws-s3' }));
    expect(screen.queryByText('Acts As')).toBeNull();
    cleanup();
    openElementMenu({ ...createShape('square', 0, 0), id: 'sq' } as Element);
    expect(screen.queryByText('Acts As')).toBeNull();
  });

  it('flips a whole selection from the multi-selection menu, reading its first icon', async () => {
    const onSetIconMode = vi.fn();
    const sel = [
      { ...createShape('square', 0, 0), id: 'sq' } as Element,
      glyph({ iconMode: 'shape' }),
      glyph({ id: 'ic2' }),
    ];
    render(
      <MultiPlacementSections
        props={
          {
            onCommitRotation: vi.fn(),
            onPreviewRotation: vi.fn(),
            onPreviewStyleEnd: vi.fn(),
            onSetIconMode,
          } as unknown as EditorContextMenuProps
        }
        sel={sel}
        boxedSel={sel as BoxedElement[]}
        morphable={[]}
        sectionProps={() => ({ open: true, onToggle: () => {}, flush: true })}
        onClose={() => {}}
      />,
    );
    const sw = await screen.findByRole('switch', { name: 'Shape' });
    expect(sw.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(sw);
    expect(onSetIconMode).toHaveBeenCalledWith('icon');
  });
});
