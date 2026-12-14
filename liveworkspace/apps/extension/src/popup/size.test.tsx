import { cleanup, fireEvent, render, renderHook, act, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clampSize, DEFAULT_SIZE, ResizeGrip, usePopupSize, type Size } from './size';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('popup size', () => {
  it('starts at the default, keeps a chosen size within the browser’s bounds, and remembers it', () => {
    const { result, unmount } = renderHook(() => usePopupSize());
    expect(result.current.size).toEqual(DEFAULT_SIZE);
    act(() => result.current.save({ w: 2000, h: 100 }));
    expect(result.current.size).toEqual({ w: 800, h: 400 });
    act(() => result.current.save({ w: 640.4, h: 520 }));
    unmount();
    expect(renderHook(() => usePopupSize()).result.current.size).toEqual({ w: 640, h: 520 });
    expect(clampSize({ w: 10, h: 10 })).toEqual({ w: 520, h: 400 });
  });

  it('a left corner widens as it is dragged left; double-click puts the default back; arrows step it', () => {
    let got: Size | null = null;
    render(<ResizeGrip side="left" size={{ w: 700, h: 500 }} onResize={(s) => (got = s)} />);
    const grip = screen.getByRole('separator', { name: 'Resize' });
    grip.setPointerCapture = () => undefined;
    fireEvent.pointerDown(grip, { screenX: 300, screenY: 300, pointerId: 1 });
    fireEvent.pointerMove(grip, { screenX: 250, screenY: 340, pointerId: 1 });
    expect(got).toEqual({ w: 750, h: 540 });
    fireEvent.pointerUp(grip);
    fireEvent.doubleClick(grip);
    expect(got).toEqual(DEFAULT_SIZE);
    fireEvent.keyDown(grip, { key: 'ArrowUp' });
    expect(got).toEqual({ w: 700, h: 490 });
  });
});
