// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TableElement } from '@liveworkspace/element-model/element';
import { useTableAxisResize } from './useTableAxisResize';

// Dragging a table's divider: the release keeps the size, a cancelled pointer puts it back, and another finger is
// neither.
function setup() {
  const grid = document.createElement('div');
  grid.style.gridTemplateColumns = '100px 100px';
  grid.getBoundingClientRect = () => ({ width: 200, height: 80 }) as DOMRect;
  const onCommitTable = vi.fn();
  const element = { id: 't', width: 200, height: 80 } as TableElement;
  const { result } = renderHook(() =>
    useTableAxisResize({
      element,
      rows: 2,
      cols: 2,
      gridRef: { current: grid },
      enabled: true,
      onCommitTable,
    }),
  );
  act(() =>
    result.current.startColResize(0)({
      clientX: 100,
      clientY: 0,
      pointerId: 1,
      preventDefault: () => {},
      stopPropagation: () => {},
    } as unknown as React.PointerEvent),
  );
  const pointer = (type: string, pointerId: number, clientX: number) =>
    act(() => {
      window.dispatchEvent(new PointerEvent(type, { pointerId, clientX }));
    });
  return { result, onCommitTable, pointer };
}

describe('useTableAxisResize', () => {
  it('sizes by the pointer that pressed and commits on its release', () => {
    const { result, onCommitTable, pointer } = setup();
    pointer('pointermove', 1, 140);
    pointer('pointermove', 2, 300);
    pointer('pointerup', 2, 300);
    expect(result.current.resizeWidths).toEqual([140, null]);
    expect(onCommitTable).not.toHaveBeenCalled();
    pointer('pointerup', 1, 140);
    expect(onCommitTable).toHaveBeenCalledWith('t', { colWidths: [140, null] });
    expect(result.current.resizeWidths).toBeNull();
  });

  it('puts the size back when the pointer is cancelled, and stops following', () => {
    const { result, onCommitTable, pointer } = setup();
    pointer('pointermove', 1, 140);
    pointer('pointercancel', 1, 140);
    expect(result.current.resizeWidths).toBeNull();
    pointer('pointermove', 1, 180);
    pointer('pointerup', 1, 180);
    expect(result.current.resizeWidths).toBeNull();
    expect(onCommitTable).not.toHaveBeenCalled();
  });
});
