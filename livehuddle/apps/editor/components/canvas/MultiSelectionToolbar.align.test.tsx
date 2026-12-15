// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import { EditorContextMenu } from '@/components/palette/EditorContextMenu';
import type { EditorContextMenuProps } from '@/components/palette/EditorContextMenu.types';
import { MultiSelectionToolbar } from './MultiSelectionToolbar';

// docs/specs/008-canvas/canvas-and-palette.md "Align and Distribute" "Where it is": the bar's Align button and the
// selection menu's Align category, an Editor's.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

const pieces = (n: number): Element[] =>
  Array.from({ length: n }, (_, i) => ({ ...createShape('plant', i * 100, 0), id: `p${i}` }));

function bar(n: number, onAlign?: (a: unknown) => void, alignMembers?: number) {
  render(
    <MultiSelectionToolbar
      selectedElements={pieces(n)}
      alignMembers={alignMembers}
      onDuplicate={vi.fn()}
      onDelete={vi.fn()}
      onExport={vi.fn()}
      onAlign={onAlign}
    />,
  );
}

describe('the multi-selection bar’s Align', () => {
  it('opens the six aligns with two selected, and runs the one picked', async () => {
    const onAlign = vi.fn();
    bar(2, onAlign);
    fireEvent.click(screen.getByRole('button', { name: 'Align selected elements' }));
    expect(await screen.findByRole('menuitem', { name: /Align Left/ })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /Distribute/ })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: /Align Middle/ }));
    expect(onAlign).toHaveBeenCalledWith({ kind: 'align', edge: 'middle' });
  });

  it('adds Distribute with three selected', async () => {
    bar(3, vi.fn());
    fireEvent.click(screen.getByRole('button', { name: 'Align selected elements' }));
    expect(await screen.findByRole('menuitem', { name: /Distribute Horizontally/ })).toBeTruthy();
  });

  it('counts members, not selected pieces: three with a Door among them offer no Distribute', async () => {
    bar(3, vi.fn(), 2);
    fireEvent.click(screen.getByRole('button', { name: 'Align selected elements' }));
    expect(await screen.findByRole('menuitem', { name: /Align Left/ })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /Distribute/ })).toBeNull();
  });

  it('has no Align button with fewer than two members (a Room and its own Door)', () => {
    bar(2, vi.fn(), 1);
    expect(screen.queryByRole('button', { name: 'Align selected elements' })).toBeNull();
  });

  it('has no Align button without the handler (a read-only session)', () => {
    bar(3);
    expect(screen.queryByRole('button', { name: 'Align selected elements' })).toBeNull();
  });
});

describe('the selection menu’s Align', () => {
  function open(onAlign: EditorContextMenuProps['onAlign']) {
    const elements = pieces(3);
    const given: Record<string, unknown> = {
      menu: { mode: 'multi', x: 10, y: 10 },
      elements,
      selectionElements: elements,
      tabs: [],
      onAlign,
      alignDistribute: true,
    };
    const props = new Proxy(given, {
      get: (t, k: string) => (k in t ? t[k] : vi.fn()),
      has: () => true,
    }) as unknown as EditorContextMenuProps;
    const Host = () => EditorContextMenu(props);
    render(<Host />);
  }

  it('is the first category, with the Distribute rows, and closes as it runs one', async () => {
    const onAlign = vi.fn();
    open(onAlign);
    const sections = screen
      .getAllByRole('button')
      .map((b) => b.textContent?.trim())
      .filter((t) => t === 'Align' || t === 'Size');
    expect(sections).toEqual(['Align', 'Size']);
    fireEvent.click(screen.getAllByRole('button').find((b) => b.textContent?.trim() === 'Align')!);
    fireEvent.click((await screen.findByText('Distribute Vertically')).closest('button')!);
    expect(onAlign).toHaveBeenCalledWith({ kind: 'distribute', axis: 'vertical' });
  });

  it('is not there without the handler', () => {
    open(undefined);
    expect(screen.queryAllByRole('button').some((b) => b.textContent?.trim() === 'Align')).toBe(
      false,
    );
  });
});
