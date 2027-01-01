import { describe, expect, it } from 'vitest';
import { drawnExtent } from './drawn-extent';
import type { Element } from './element';

const box = (id: string, x: number, y: number, more: object = {}) =>
  ({ id, type: 'shape', shape: 'square', x, y, width: 100, height: 40, ...more }) as Element;

describe('drawnExtent', () => {
  it('is null for no elements, and the box round several', () => {
    expect(drawnExtent([], [])).toBeNull();
    const els = [box('a', 0, 0), box('b', 500, 900)];
    expect(drawnExtent(els, els)).toEqual({ x: 0, y: 0, width: 600, height: 940 });
  });

  it('counts a turned element by its corners, an arrow by its line, a pointer note by its tip', () => {
    const turned = [box('a', 0, 0, { rotation: 90 })];
    const t = drawnExtent(turned, turned)!;
    expect([Math.round(t.width), Math.round(t.height)]).toEqual([40, 100]);
    const arrow = {
      id: 'l',
      type: 'arrow',
      arrowStyle: 'straight',
      from: { kind: 'free', x: 0, y: 10 },
      to: { kind: 'free', x: 700, y: 10 },
    } as Element;
    expect(drawnExtent([arrow], [arrow])!.width).toBe(700);
    const note = [box('n', 0, 0, { shape: 'pointer-note', pointerTip: { x: 50, y: 300 } })];
    expect(drawnExtent(note, note)!.height).toBe(300);
  });
});
