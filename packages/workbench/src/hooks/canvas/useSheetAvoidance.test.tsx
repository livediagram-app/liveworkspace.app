// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setSheetCover } from '../../lib/sheet-cover';
import { createViewportStore } from '../../lib/viewport-store';
import { useSheetAvoidance } from './useSheetAvoidance';

// Glides land at once here, as under reduced motion.
vi.mock('../../lib/viewport-glide', () => ({
  glideViewport: (
    _from: unknown,
    to: { zoom: number; offset: { x: number; y: number } },
    set: {
      zoom: (z: number) => void;
      offset: (o: { x: number; y: number }) => void;
      landed?: () => void;
    },
  ) => {
    set.zoom(to.zoom);
    set.offset(to.offset);
    set.landed?.();
    return () => {};
  },
}));

// A 390 x 800 canvas at the top of the screen; the element is 40 px tall, drawn where the view puts canvas y 600.
function setup() {
  const viewport = createViewportStore(1);
  const canvas = document.createElement('main');
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 390, 800);
  const canvasMainRef = { current: canvas };
  const subject = () => {
    const { zoom, offset } = viewport.get();
    const top = 400 + zoom * (600 + offset.y - 400);
    return { left: 100, right: 200, top, bottom: top + 40 * zoom };
  };
  renderHook(() => useSheetAvoidance({ canvasMainRef, viewport }));
  return { viewport, subject };
}

describe('useSheetAvoidance', () => {
  const sheet = {};
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    setSheetCover(sheet, null);
    vi.runAllTimers();
    vi.useRealTimers();
  });

  it('moves the element above the sheet, and back when it closes', () => {
    const { viewport, subject } = setup();
    act(() => setSheetCover(sheet, { top: 500, subject }));
    expect(subject().bottom).toBeCloseTo(500 - 16);
    act(() => {
      setSheetCover(sheet, null);
      vi.advanceTimersByTime(200);
    });
    expect(viewport.get().offset).toEqual({ x: 0, y: 0 });
  });

  it('moves again as the sheet grows', () => {
    const { subject } = setup();
    act(() => setSheetCover(sheet, { top: 600, subject }));
    act(() => setSheetCover(sheet, { top: 450, subject }));
    expect(subject().bottom).toBeCloseTo(450 - 16);
  });

  it('leaves a view the person moved meanwhile', () => {
    const { viewport, subject } = setup();
    act(() => setSheetCover(sheet, { top: 500, subject }));
    act(() => viewport.setOffset({ x: 30, y: -50 }));
    act(() => {
      setSheetCover(sheet, null);
      vi.advanceTimersByTime(200);
    });
    expect(viewport.get().offset).toEqual({ x: 30, y: -50 });
  });

  it('carries on through a sheet that closes and opens again at once (a remount)', () => {
    const { viewport, subject } = setup();
    act(() => setSheetCover(sheet, { top: 500, subject }));
    const moved = viewport.get().offset.y;
    act(() => {
      setSheetCover(sheet, null);
      setSheetCover(sheet, { top: 500, subject });
      vi.advanceTimersByTime(200);
    });
    expect(viewport.get().offset.y).toBe(moved);
  });
});
