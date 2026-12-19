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

const glyph = (over: Record<string, unknown> = {}): Element => ({
  ...createShape('icon', 0, 0),
  id: 'ic',
  iconId: 'folder',
  ...over,
});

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

  it('is not offered on a Technology mark, a frame, a lane, a boundary or a stack', () => {
    openElementMenu(glyph({ iconId: 'aws-s3' }));
    expect(screen.queryByText('Acts As')).toBeNull();
    for (const kind of ['frame', 'lane', 'boundary', 'stack'] as const) {
      cleanup();
      openElementMenu({ ...createShape(kind, 0, 0), id: kind });
      expect(screen.queryByText('Acts As')).toBeNull();
    }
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

// docs/specs/009-elements/container-shapes.md "Choosing it": a Container switch under Shape, on every closed shape.
describe('the Container switch', () => {
  it('is all a rectangle has in Acts As, and turns it on', async () => {
    const onSetContainer = vi.fn();
    openElementMenu({ ...createShape('square', 0, 0), id: 'sq' }, { onSetContainer });
    fireEvent.click(await screen.findByText('Acts As'));
    const sw = await screen.findByRole('switch', { name: 'Container' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('Holds what sits inside')).toBeTruthy();
    expect(screen.queryByRole('switch', { name: 'Shape' })).toBeNull();
    fireEvent.click(sw);
    expect(onSetContainer).toHaveBeenCalledWith(true);
  });

  it('sits under Shape for a folder in Shape mode, and is absent in Icon mode', async () => {
    const onSetContainer = vi.fn();
    openElementMenu(glyph({ iconMode: 'shape', container: true }), { onSetContainer });
    fireEvent.click(await screen.findByText('Acts As'));
    const switches = await screen.findAllByRole('switch');
    expect(switches.map((s) => s.getAttribute('aria-label'))).toEqual(['Shape', 'Container']);
    expect(switches[1]!.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(switches[1]!);
    expect(onSetContainer).toHaveBeenCalledWith(false);
    cleanup();
    openElementMenu(glyph());
    fireEvent.click(await screen.findByText('Acts As'));
    await screen.findByRole('switch', { name: 'Shape' });
    expect(screen.queryByRole('switch', { name: 'Container' })).toBeNull();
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
    expect(screen.queryByRole('switch', { name: 'Shape' })).toBeNull();
    fireEvent.click(sw);
    expect(onSetContainer).toHaveBeenCalledWith(false);
  });
});
